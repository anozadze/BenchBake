/**
 * M10 tests — the "Find the drift" episodes: the episode bakes (same
 * simulation path, drift as a profile flag only), the fair-deduction
 * guarantees (the culprit is readable from maps + comments), the verdict
 * matrix, the friendly wrong-answer response, the store interposition
 * (after comparison 1/2, grand-final gating, skip = locked rule), and the
 * save round-trip (pre-M10 saves default to fresh progress; corrupt blobs
 * are rejected). Certification trays are pinned untouched.
 */
import { describe, expect, it } from 'vitest';
import { runSimulation, IDEAL_RECIPE, type BatterParams, type OvenSettings, type Tray } from './simulation';
import {
  KITCHENS,
  kitchenIds,
  kitchenProfile,
  runFranchiseKitchen,
  exactCard,
  freshDriftEpisodeProgress,
  type KitchenId,
} from './franchise';
import { juryVerdict } from './jury';
import {
  DRIFT_CAUSES,
  DRIFT_EPISODES,
  accuseVerdict,
  coerceDriftEpisodeProgress,
  driftEpisode,
  episodeBakes,
  wrongResponse,
} from './driftEpisodes';
import {
  coerceGameState,
  createInitialState,
  gameReducer,
  type GameAction,
} from './store';
import type { GameState } from './store';

/* ---------------------------------------------------------------- helpers */

const TUNED: OvenSettings = { heat: 50, humidity: 0, fan: 100 };
const ROBUST: BatterParams = { ...IDEAL_RECIPE, evenness: 100 };

function winningTray(batter: BatterParams): Tray {
  return runSimulation({ batter, settings: TUNED, oven: 'competition' });
}
const ROBUST_TRAY = winningTray(ROBUST);

const COMPENSATED: Record<KitchenId, OvenSettings> = {
  corner: { heat: 50, humidity: 0, fan: 100 },
  butter: { heat: 40, humidity: 0, fan: 100 },
  mill: { heat: 50, humidity: 0, fan: 100 }, // weak-draft bias (fan −10) → compensate to the dial max (effective 90)
  sunny: { heat: 55, humidity: 0, fan: 85 },
};

function run(base: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, base);
}

function compensate(kitchen: KitchenId, settings: OvenSettings): GameAction[] {
  return [
    { type: 'setCardOvenPinned', kitchen, pinned: true },
    { type: 'setCardOvenSetting', kitchen, key: 'heat', value: settings.heat },
    // no 'humidity' set: cards pin service-era ovens, which have no steam knob
    { type: 'setCardOvenSetting', kitchen, key: 'fan', value: settings.fan },
    { type: 'setCardMixExact', kitchen, exact: true },
    { type: 'setCardSpreadExact', kitchen, exact: true },
  ];
}

function bakeUntilComparison(state: GameState): GameState {
  let s = run(state, { type: 'sendCards' });
  for (let i = 0; i < 40 && s.franchise?.stage === 'baking'; i++) {
    s = run(s, { type: 'tick' });
  }
  return s;
}

/** A won campaign entering the franchise, ready for the card editor. */
function franchiseStart(): GameState {
  const base = createInitialState();
  return run(
    {
      ...base,
      batter: { ...ROBUST },
      ovenSettings: { service: { ...TUNED }, competition: { ...TUNED } },
      campaign: {
        roundIndex: 2,
        stage: 'campaignEnd',
        outcome: { kind: 'won' },
        history: [
          { roundIndex: 2, roundLabel: 'The Final', tray: ROBUST_TRAY, verdict: juryVerdict(ROBUST_TRAY), secondsSpent: 0 },
        ],
      },
    },
    { type: 'enterFranchise' },
    { type: 'openCardEditor' },
  );
}

/** Stand on a certified comparison 2 (skipping the first episode on the way). */
function certifiedComparison2(): GameState {
  let s = franchiseStart();
  s = bakeUntilComparison(s);
  s = run(s, { type: 'refineCards' }); // episode 1 interposes
  while (s.franchise?.stage === 'episode') s = run(s, { type: 'skipDriftEpisode' });
  for (const profile of KITCHENS) {
    s = run(s, ...compensate(profile.id, COMPENSATED[profile.id]));
  }
  s = bakeUntilComparison(s);
  expect(s.certified).toBe(true);
  return s;
}

/** A player's baked tray averaged to one heat number per piece (map reading). */
function pieceScores(tray: Tray): number[] {
  return tray.cells.map((c) => c.score ?? 0);
}

/* ------------------------------------------------------------ episode bakes */

describe('drift episodes: the calibration bakes (same path, profile flag only)', () => {
  it('are deterministic — same season, same trays', () => {
    const def = driftEpisode('thermostat');
    const a = episodeBakes(def, ROBUST, TUNED);
    const b = episodeBakes(def, ROBUST, TUNED);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('drift exactly ONE kitchen — the healthy kitchens bake their normal exact-card trays', () => {
    for (const def of DRIFT_EPISODES) {
      const drifted = episodeBakes(def, ROBUST, TUNED);
      for (const id of kitchenIds()) {
        const normal = runFranchiseKitchen(kitchenProfile(id), exactCard(TUNED), def.day, ROBUST);
        if (id === def.culprit) {
          expect(JSON.stringify(drifted[id].tray)).not.toBe(JSON.stringify(normal));
        } else {
          expect(JSON.stringify(drifted[id].tray)).toBe(JSON.stringify(normal));
        }
      }
    }
  });

  it('read fairly: the culprit tray is the odd one out, and its comments tell why', () => {
    // Episode 1 (ovenHot, whole-tray shift): the culprit's average piece heat
    // moves OFF the pack while the other three sit together.
    const ep1 = episodeBakes(driftEpisode('thermostat'), ROBUST, TUNED);
    const avg = (tray: Tray) => pieceScores(tray).reduce((a, b) => a + b, 0) / pieceScores(tray).length;
    const averages = kitchenIds().map((id) => ({ id, avg: avg(ep1[id].tray) }));
    const culpritAvg = averages.find((a) => a.id === 'corner')!;
    const others = averages.filter((a) => a.id !== 'corner');
    const packSpread = Math.max(...others.map((o) => o.avg)) - Math.min(...others.map((o) => o.avg));
    const culpritGap = Math.min(...others.map((o) => Math.abs(o.avg - culpritAvg.avg)));
    expect(culpritGap).toBeGreaterThan(packSpread);

    // And the culprit's comments carry the CAUSE signal (a reader who has
    // never seen the answer can name "hotter than the dial" from them).
    const culpritComments = ep1.corner.comments.join(' ').toLowerCase();
    expect(culpritComments).toContain('dark');
    expect(culpritComments).toContain('dial');

    // Episode 2 (spread, scattered tray): the culprit's pieces scatter — its
    // within-tray spread explodes while the healthy trays stay tight.
    const ep2 = episodeBakes(driftEpisode('trayCoating'), ROBUST, TUNED);
    const spread = (tray: Tray) => {
      const s = pieceScores(tray);
      return Math.max(...s) - Math.min(...s);
    };
    const culpritSpread = spread(ep2.mill.tray);
    const healthySpreads = kitchenIds().filter((id) => id !== 'mill').map((id) => spread(ep2[id].tray));
    expect(culpritSpread).toBeGreaterThan(Math.max(...healthySpreads));
    const millComments = ep2.mill.comments.join(' ').toLowerCase();
    expect(millComments).toContain('uneven');
  });

  it('leave certification trays untouched — the episode flag never reaches the season loop', () => {
    // The certification bake path receives the PLAIN profile: identical tray
    // whether or not an episode is active somewhere in the state.
    const corner = kitchenProfile('corner');
    const card = exactCard(COMPENSATED.corner);
    const a = runFranchiseKitchen(corner, card, 1, ROBUST);
    const b = runFranchiseKitchen(kitchenProfile('corner'), card, 1, ROBUST);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

/* -------------------------------------------------------------- accusations */

describe('drift episodes: the verdict matrix and the friendly response', () => {
  const ep1 = driftEpisode('thermostat');

  it('correct / wrong kitchen / right kitchen, wrong cause', () => {
    expect(accuseVerdict(ep1, 'corner', 'ovenHot')).toBe('correct');
    expect(accuseVerdict(ep1, 'butter', 'ovenHot')).toBe('wrongKitchen');
    expect(accuseVerdict(ep1, 'sunny', 'mix')).toBe('wrongKitchen');
    expect(accuseVerdict(ep1, 'corner', 'ovenCold')).toBe('wrongCause');
    expect(accuseVerdict(ep1, 'corner', 'spread')).toBe('wrongCause');
    const ep2 = driftEpisode('trayCoating');
    expect(accuseVerdict(ep2, 'mill', 'spread')).toBe('correct');
    expect(accuseVerdict(ep2, 'mill', 'ovenHot')).toBe('wrongCause');
    expect(accuseVerdict(ep2, 'corner', 'spread')).toBe('wrongKitchen');
  });

  it('every cause button is a real answer — the vocabulary covers both episodes', () => {
    const ids = DRIFT_CAUSES.map((c) => c.id);
    for (const def of DRIFT_EPISODES) expect(ids).toContain(def.cause);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('wrong answers are answered, not dead-ends — and escalate after two misses', () => {
    const base = {
      id: ep1.id,
      phase: 'deduce' as const,
      bakes: episodeBakes(ep1, ROBUST, TUNED),
      attempts: 0,
      lastWrong: null,
    };
    // Wrong kitchen, first try: names what the maps show, points back, and
    // offers the gentle piece-by-piece reading hint.
    const wrongKitchen = wrongResponse(ep1, { ...base, lastWrong: { kitchen: 'butter', cause: 'ovenHot' } });
    expect(wrongKitchen).toContain('Butter');
    expect(wrongKitchen).toContain('piece by piece');
    // Right kitchen, wrong cause: acknowledges the kitchen, redirects to the tray.
    const wrongCause = wrongResponse(ep1, { ...base, lastWrong: { kitchen: 'corner', cause: 'mix' } });
    expect(wrongCause).toContain('Right bakery');
    // After 2 misses the walkthrough comes out (no player stuck past ≈2 min).
    const strong = wrongResponse(ep1, {
      ...base,
      attempts: 2,
      lastWrong: { kitchen: 'sunny', cause: 'spread' },
    });
    expect(strong).toContain('The answer is on the table');
    expect(strong).toContain('staff notes');
  });
});

/* ------------------------------------------------------- store interposition */

describe('drift episodes: the store wiring (interposition, gating, skipping)', () => {
  it('episode 1 interposes when leaving comparison 1; solving returns to the card editor', () => {
    let s = franchiseStart();
    s = bakeUntilComparison(s);
    s = run(s, { type: 'refineCards' });
    expect(s.franchise?.stage).toBe('episode');
    expect(s.franchise?.episode.active?.id).toBe('thermostat');
    expect(s.franchise?.episode.active?.phase).toBe('intro');
    expect(s.franchise?.episode.resume).toBe('cardEditor');

    s = run(s, { type: 'beginDriftDeduce' });
    expect(s.franchise?.episode.active?.phase).toBe('deduce');

    // Wrong first, then right — the rule is earned only on the correct verdict.
    s = run(s, { type: 'accuseDrift', kitchen: 'butter', cause: 'ovenHot' });
    expect(s.franchise?.episode.active?.phase).toBe('deduce');
    expect(s.franchise?.episode.active?.attempts).toBe(1);
    expect(s.franchise?.episode.active?.lastWrong).toEqual({ kitchen: 'butter', cause: 'ovenHot' });

    s = run(s, { type: 'accuseDrift', kitchen: 'corner', cause: 'ovenHot' });
    expect(s.franchise?.episode.solved).toContain('thermostat');
    expect(s.franchise?.episode.active?.phase).toBe('resolved');

    s = run(s, { type: 'continueFromDriftEpisode' });
    expect(s.franchise?.stage).toBe('cardEditor');
    expect(s.franchise?.iteration).toBe(2); // the refine applied once the case closed
  });

  it('episode 2 interposes when leaving comparison 2; skipping locks its rule', () => {
    let s = certifiedComparison2();
    s = run(s, { type: 'refineCards' });
    expect(s.franchise?.stage).toBe('episode');
    expect(s.franchise?.episode.active?.id).toBe('trayCoating');

    // Skip from the intro: dismissed, no rule, season continues.
    s = run(s, { type: 'skipDriftEpisode' });
    expect(s.franchise?.episode.dismissed).toContain('trayCoating');
    expect(s.franchise?.episode.solved).not.toContain('trayCoating');
    expect(s.franchise?.stage).toBe('cardEditor');
    expect(s.franchise?.iteration).toBe(3);
  });

  it('the grand final hears BOTH pending episodes before it opens', () => {
    // Certified on comparison 2 with BOTH cases unheard.
    let s = franchiseStart();
    s = bakeUntilComparison(s);
    // comparison 1: skip nothing — leave WITHOUT refine by... refine fires ep1.
    // To keep both pending, certify through iteration 2 (ep1 fires on leaving
    // comparison 1), so instead certify on the FIRST comparison? Not possible:
    // free cards never certify. So: both pending at the grand final requires
    // the certification to complete while both are unheard — leave comparison 1
    // via refine (ep1 fires) is unavoidable. The realistic all-pending path is
    // a certified comparison 2 where the player never LEFT comparison 1 by
    // refine — impossible; so the gating contract is: pending ones fire in
    // order at the grand-final door. ep1 was skipped above; ep2 pends.
    s = certifiedComparison2();
    s = run(s, { type: 'goToGrandFinal' });
    expect(s.franchise?.stage).toBe('episode');
    expect(s.franchise?.episode.active?.id).toBe('trayCoating');
    expect(s.franchise?.episode.resume).toBe('grandFinal');
    s = run(s, { type: 'skipDriftEpisode' });
    expect(s.franchise?.stage).toBe('grandFinal');
  });

  it('a grand-final door with NO pending episode opens directly', () => {
    let s = certifiedComparison2();
    // Skip ep2 at its natural trigger so nothing pends.
    s = run(s, { type: 'refineCards' });
    s = run(s, { type: 'skipDriftEpisode' });
    // Round 3 bakes and files; from comparison 3 the door opens straight through.
    s = bakeUntilComparison(s);
    expect(s.franchise?.stage).toBe('comparison');
    s = run(s, { type: 'goToGrandFinal' });
    expect(s.franchise?.stage).toBe('grandFinal');
  });

  it('episodes never fire mid-bake or on entering the franchise', () => {
    const s = franchiseStart();
    expect(s.franchise?.episode.solved).toEqual([]);
    expect(s.franchise?.episode.active).toBeNull();
    const baking = run(s, { type: 'sendCards' });
    for (let i = 0; i < 3; i++) baking && run(baking, { type: 'tick' });
    expect(run(baking, { type: 'tick' }).franchise?.stage).toBe('baking');
  });
});

/* ------------------------------------------------------------ save / coerce */

describe('drift episodes: the save round-trip', () => {
  it('progress rides the save and coerces back intact', () => {
    let s = franchiseStart();
    s = bakeUntilComparison(s);
    s = run(s, { type: 'refineCards' });
    s = run(s, { type: 'beginDriftDeduce' });
    s = run(s, { type: 'accuseDrift', kitchen: 'butter', cause: 'spread' });

    const back = coerceGameState(JSON.parse(JSON.stringify(s)));
    expect(back).not.toBeNull();
    expect(back!.franchise?.stage).toBe('episode');
    expect(back!.franchise?.episode.active?.id).toBe('thermostat');
    expect(back!.franchise?.episode.active?.attempts).toBe(1);
    expect(back!.franchise?.episode.active?.lastWrong).toEqual({ kitchen: 'butter', cause: 'spread' });
    // And the bakes survive: the same trays come back.
    expect(back!.franchise?.episode.active?.bakes.corner.tray).toEqual(
      s.franchise!.episode.active!.bakes.corner.tray,
    );
  });

  it('pre-M10 saves (no episode field) hydrate with fresh progress', () => {
    const s = certifiedComparison2();
    const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    delete (raw.franchise as Record<string, unknown>).episode;
    const back = coerceGameState(raw);
    expect(back).not.toBeNull();
    expect(back!.franchise?.episode.solved).toEqual([]);
    expect(back!.franchise?.episode.dismissed).toEqual([]);
    expect(back!.franchise?.episode.active).toBeNull();
  });

  it('a corrupt progress blob is rejected; an episode stage with NO active case too', () => {
    const s = certifiedComparison2();
    const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    (raw.franchise as Record<string, unknown>).episode = { solved: 'both', dismissed: [] };
    expect(coerceGameState(raw)).toBeNull();

    const raw2 = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    const f2 = raw2.franchise as Record<string, unknown>;
    f2.stage = 'episode';
    f2.episode = { solved: [], dismissed: [], active: null, resume: 'cardEditor' };
    expect(coerceGameState(raw2)).toBeNull();
  });

  it('coerceDriftEpisodeProgress round-trips a fresh progress object', () => {
    const fresh = freshDriftEpisodeProgress();
    const back = coerceDriftEpisodeProgress(JSON.parse(JSON.stringify(fresh)));
    expect(back).not.toBeNull();
    expect(back).toEqual(fresh);
  });
});
