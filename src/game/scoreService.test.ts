/**
 * Unit tests for the M07 scoreboard glue: the campaign's ScoreEntry assembly
 * (buildScoreEntry), the board-name decision in the reducer, name moderation,
 * and coerceGameState's handling of pre-M07 saves (defaults, malformed names).
 */

import { describe, expect, it } from 'vitest';
import { isValidName, NAME_MAX } from './scoreService';
import {
  buildScoreEntry,
  coerceGameState,
  createInitialState,
  gameReducer,
  type GameState,
  type RoundRecord,
} from './store';
import type { JuryVerdict } from './jury';

/* ------------------------------------------------------------ helpers */

function verdict(score: number, passed = score >= 70): JuryVerdict {
  return { score, headline: 'A tray.', comments: [], passed };
}

function record(roundIndex: number, score: number, secondsSpent: number): RoundRecord {
  return {
    roundIndex,
    roundLabel: `Round ${roundIndex + 1}`,
    tray: null,
    verdict: verdict(score),
    secondsSpent,
  };
}

function campaignWith(history: RoundRecord[]): GameState {
  const base = createInitialState();
  return {
    ...base,
    saveCode: '7F3K',
    playerName: 'Flora',
    nameDecided: true,
    campaign: {
      roundIndex: 2,
      stage: 'campaignEnd',
      outcome: { kind: 'won' },
      history,
    },
  };
}

/* ------------------------------------------------------ name moderation */

describe('board name moderation (client-side)', () => {
  it('accepts 2–20 chars of letters, digits, spaces and . \' _ -', () => {
    expect(isValidName('Flora')).toBe(true);
    expect(isValidName("O'Neill_Baker.X-2")).toBe(true);
    expect(isValidName('  K2 ')).toBe(true); // trimmed to 2 chars
    expect(isValidName('a'.repeat(NAME_MAX))).toBe(true);
  });

  it('rejects wrong lengths and foreign characters', () => {
    expect(isValidName('')).toBe(false);
    expect(isValidName('  a  ')).toBe(false); // 1 char after trim
    expect(isValidName('a'.repeat(NAME_MAX + 1))).toBe(false);
    expect(isValidName('bad<script>')).toBe(false);
    expect(isValidName('emoji 🍪')).toBe(false);
  });
});

/* ------------------------------------------------------- buildScoreEntry */

describe('buildScoreEntry (one board row per finished campaign)', () => {
  it('assembles the final jury score, the 70-bar round split and oven-budget seconds', () => {
    const state = campaignWith([
      record(0, 80, 120), // qualifier above the bar
      record(1, 55, 150), // qualifier below the bar
      record(2, 90, 110), // final
    ]);
    expect(buildScoreEntry(state)).toEqual({
      code: '7F3K',
      name: 'Flora',
      finalScore: 90, // the FINAL's jury score, not the best round
      roundsWon: 2,
      roundsLost: 1,
      durationSeconds: 380, // deterministic oven budget, not wall clock
      certification: false, // Phase 2 hasn't run at campaignEnd
    });
  });

  it('carries the certification stamp on the grand-final repost (M09)', () => {
    const state = campaignWith([record(2, 90, 110)]);
    const certified = { ...state, certified: true } as typeof state;
    expect(buildScoreEntry(certified)?.certification).toBe(true);
    // The uncertified campaignEnd row and the certified repost share the score
    // context — only the flag differs (the view prefers certified on ties).
    expect(buildScoreEntry(state)).toMatchObject({
      finalScore: buildScoreEntry(certified)?.finalScore,
      certification: false,
    });
  });

  it('returns null without a continue code (no identity — crypto-less env)', () => {
    const state = { ...campaignWith([record(2, 90, 50)]), saveCode: null };
    expect(buildScoreEntry(state)).toBeNull();
  });

  it('returns null for a campaign with no finished round', () => {
    const state = createInitialState();
    expect(buildScoreEntry({ ...state, saveCode: '7F3K' })).toBeNull();
  });

  it('an anonymous decision posts name: null', () => {
    const state = { ...campaignWith([record(2, 40, 60)]), playerName: null };
    expect(buildScoreEntry(state)?.name).toBeNull();
  });
});

/* ------------------------------------------------- setPlayerName reducer */

describe('setPlayerName (the one-time board-name decision)', () => {
  it('stores a name and marks the decision made', () => {
    const state = gameReducer(createInitialState(), { type: 'setPlayerName', name: 'Flora' });
    expect(state.playerName).toBe('Flora');
    expect(state.nameDecided).toBe(true);
  });

  it('"Stay anonymous" also marks the decision made (with a null name)', () => {
    const state = gameReducer(createInitialState(), { type: 'setPlayerName', name: null });
    expect(state.playerName).toBeNull();
    expect(state.nameDecided).toBe(true);
  });

  it('trims whitespace around a chosen name', () => {
    const state = gameReducer(createInitialState(), { type: 'setPlayerName', name: '  Flora  ' });
    expect(state.playerName).toBe('Flora');
  });

  it('restartCampaign clears the name and the decision (fresh campaign)', () => {
    let state = gameReducer(createInitialState(), { type: 'setPlayerName', name: 'Flora' });
    state = gameReducer(state, { type: 'restartCampaign' });
    expect(state.playerName).toBeNull();
    expect(state.nameDecided).toBe(false);
  });
});

/* -------------------------------------------- pre-M07 saves via coercion */

describe('coerceGameState: M07 field defaults for older saves', () => {
  it('defaults playerName/nameDecided/secondsSpent on a pre-M07 save', () => {
    // A minimal hand-built pre-M07 campaign state at the campaign end.
    const old = {
      saveCode: '7F3K',
      batter: { chocolate: 40, flour: 35, binder: 25, evenness: 100 },
      ovenSettings: {
        service: { heat: 0, humidity: 0, fan: 0 },
        competition: { heat: 0, humidity: 0, fan: 0 },
      },
      trays: {},
      lastOven: null,
      runs: {},
      runCounts: {},
      clock: { secondsLeft: 0, durationSeconds: 150 },
      campaign: {
        roundIndex: 2,
        stage: 'campaignEnd',
        outcome: { kind: 'won' },
        history: [
          {
            roundIndex: 2,
            roundLabel: 'The Final',
            tray: null,
            verdict: verdict(90),
            // no secondsSpent: a pre-M07 record
          },
        ],
      },
      phase: 'campaign',
      franchise: null,
    };
    const state = coerceGameState(old);
    expect(state).not.toBeNull();
    expect(state?.playerName).toBeNull();
    expect(state?.nameDecided).toBe(false);
    expect(state?.campaign.history[0].secondsSpent).toBe(0);
    // The resumed old campaign still assembles a postable entry.
    const entry = buildScoreEntry(state!);
    expect(entry?.durationSeconds).toBe(0); // honest under-report, never overclaim
    expect(entry?.name).toBeNull();
  });

  it('a malformed stored name coerces to null instead of poisoning the board', () => {
    const state = coerceGameState({
      saveCode: '7F3K',
      playerName: '<script>alert(1)</script>',
      nameDecided: true,
      batter: { chocolate: 40, flour: 35, binder: 25, evenness: 100 },
      ovenSettings: {
        service: { heat: 0, humidity: 0, fan: 0 },
        competition: { heat: 0, humidity: 0, fan: 0 },
      },
      trays: {},
      lastOven: null,
      runs: {},
      runCounts: {},
      clock: { secondsLeft: 0, durationSeconds: 150 },
      campaign: {
        roundIndex: 2,
        stage: 'campaignEnd',
        outcome: { kind: 'won' },
        history: [],
      },
      phase: 'campaign',
      franchise: null,
    });
    expect(state?.playerName).toBeNull();
  });
});
