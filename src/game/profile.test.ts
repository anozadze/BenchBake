/**
 * M18 deeper progression — unit tests: persistent baker profile (rank/title,
 * coercion) + replay tiers (tier-aware round defs, startNextTier guards,
 * profile bookkeeping through campaign end and the certified grand final).
 */

import { describe, expect, it } from 'vitest';

import {
  DEFAULT_PROFILE,
  MAX_TIER,
  TIER_STRESS_STEP,
  bakerTitle,
  coerceBakerProfile,
  tierLabel,
  tierRoundDef,
  tierRoundForIndex,
  type BakerProfile,
} from './profile';

import { ROUNDS } from './rounds';

import {
  OVEN_RUN_SECONDS,
  coerceGameState,
  createInitialState,
  currentRound,
  gameReducer,
  type GameAction,
  type GameState,
} from './store';

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

function completeRun(state: GameState, oven: 'test' | 'service' | 'competition'): GameState {
  const ticks = Array.from({ length: OVEN_RUN_SECONDS[oven] }, () => ({ type: 'tick' }) as GameAction);
  return run(state, { type: 'startRun', oven }, ...ticks);
}

/** Play a full 3-round campaign by serving each round immediately (empty trays). */
function playEmptyCampaign(state: GameState): GameState {
  let s = state;
  for (let i = 0; i < 3; i++) {
    s = run(s, { type: 'endRound' }, { type: 'continueFromJury' });
  }
  return s;
}

describe('baker profile: titles + coercion', () => {
  const p = (over: Partial<BakerProfile>): BakerProfile => ({ ...DEFAULT_PROFILE, ...over });

  it('bakerTitle ranks per certification + best scores', () => {
    expect(bakerTitle(p({}))).toBe('New Baker');
    expect(bakerTitle(p({ campaignsPlayed: 2 }))).toBe('Home Baker');
    expect(bakerTitle(p({ campaignsPlayed: 1, campaignsWon: 1 }))).toBe('Finals Winner');
    expect(bakerTitle(p({ campaignsWon: 1, certifiedCount: 1, bestFinalScore: 72 }))).toBe(
      'Certified Franchise Baker',
    );
    expect(bakerTitle(p({ certifiedCount: 2, bestFinalScore: 85 }))).toBe('Master Baker');
    expect(bakerTitle(p({ certifiedCount: 1, bestFinalScore: 84 }))).toBe('Certified Franchise Baker');
  });

  it('tierLabel renders the tier name', () => {
    expect(tierLabel(1)).toBe('Tier 1 · Corner Bakery');
    expect(tierLabel(2)).toBe('Tier 2 · City Finals');
    expect(tierLabel(3)).toBe('Tier 3 · National Stage');
    expect(tierLabel(99)).toBe('Tier 99 · Masters');
    expect(tierLabel(0)).toBe('Tier 1 · Corner Bakery');
  });

  it('coerceBakerProfile clamps garbage into honest ranges, defaults when absent', () => {
    expect(coerceBakerProfile(undefined)).toEqual(DEFAULT_PROFILE);
    expect(coerceBakerProfile({ tier: 99, campaignsPlayed: -3, bestFinalScore: 900, certifiedCount: 1.7 }))
      .toEqual({ tier: MAX_TIER, campaignsPlayed: 0, campaignsWon: 0, bestFinalScore: 100, certifiedCount: 1 });
    expect(coerceBakerProfile({ tier: 2, campaignsWon: 3 })).toEqual({
      tier: 2,
      campaignsPlayed: 0,
      campaignsWon: 3,
      bestFinalScore: 0,
      certifiedCount: 0,
    });
  });
});

describe('replay tiers: tier-aware round defs', () => {
  it('tier 1 returns the shipped ROUNDS entries byte-identical', () => {
    for (const r of ROUNDS) {
      expect(tierRoundDef(r, 1)).toBe(r);
    }
  });

  it('qualifiers gain +TIER_STRESS_STEP per tier step (capped 100) + new event copy', () => {
    const q1 = ROUNDS[0];
    const q2 = ROUNDS[1];
    const t2q1 = tierRoundDef(q1, 2);
    expect(t2q1.serviceStress).toBe(q1.serviceStress + TIER_STRESS_STEP);
    expect(t2q1.event).not.toBe(q1.event);
    expect(t2q1.stressWord).toBe('On edge');
    expect(t2q1.label).toContain('Tier 2');
    const t3q2 = tierRoundDef(q2, 3);
    expect(t3q2.serviceStress).toBe(Math.min(100, q2.serviceStress + 2 * TIER_STRESS_STEP));
    expect(t3q2.stressWord).toBe('Chaos!');
    expect(tierRoundForIndex(0, 3).stressWord).toBe('Hurried');
  });

  it('the FINAL is unchanged at every tier except the label (win landscape protected)', () => {
    const final = ROUNDS[2];
    for (const t of [2, 3]) {
      const tf = tierRoundDef(final, t);
      expect(tf.serviceStress).toBe(final.serviceStress);
      expect(tf.event).toBe(final.event);
      expect(tf.stressWord).toBe(final.stressWord);
      expect(tf.kind).toBe('final');
      expect(tf.label).toContain(`Tier ${t}`);
    }
  });
});

describe('store wiring: profile + tiers', () => {
  it('initial state starts at tier 1 with a zeroed profile', () => {
    const s = createInitialState();
    expect(s.profile).toEqual(DEFAULT_PROFILE);
  });

  it('a finished campaign records played/won/best on the profile', () => {
    const s = playEmptyCampaign(createInitialState()); // empty final → lost
    expect(s.campaign.stage).toBe('campaignEnd');
    expect(s.profile.campaignsPlayed).toBe(1);
    expect(s.profile.campaignsWon).toBe(0);
    expect(s.profile.bestFinalScore).toBe(0); // empty table scores 0
  });

  it('restartCampaign keeps the profile (rank survives a replay)', () => {
    const played = playEmptyCampaign(createInitialState());
    const s = run(played, { type: 'restartCampaign' });
    expect(s.campaign.stage).toBe('kitchen');
    expect(s.profile).toEqual(played.profile);
    expect(s.saveCode).toBeNull(); // M07 restart semantics unchanged
  });

  it('startNextTier: only from a finished campaign, bumps tier, fresh kitchen, profile kept', () => {
    // not from a kitchen round → no-op
    const s0 = createInitialState();
    expect(run(s0, { type: 'startNextTier' })).toBe(s0);

    const played = playEmptyCampaign(createInitialState());
    const s1 = run(played, { type: 'startNextTier' });
    expect(s1.profile.tier).toBe(2);
    expect(s1.profile.campaignsPlayed).toBe(1); // carried over
    expect(s1.campaign.stage).toBe('kitchen');
    expect(s1.campaign.roundIndex).toBe(0);
    expect(s1.saveCode).toBeNull(); // fresh code per M07 restart semantics

    // tier 2 round 1 carries the tier label + raised stress + new event
    const round = currentRound(s1);
    expect(round.label).toContain('Tier 2');
    expect(round.serviceStress).toBe(0 + TIER_STRESS_STEP);
    expect(round.stressWord).toBe('On edge');
  });

  it('startNextTier caps at MAX_TIER', () => {
    let s = playEmptyCampaign(createInitialState());
    s = run(s, { type: 'startNextTier' }); // → 2
    s = playEmptyCampaign(s);
    s = run(s, { type: 'startNextTier' }); // → 3
    s = playEmptyCampaign(s);
    const capped = run(s, { type: 'startNextTier' });
    expect(capped.profile.tier).toBe(MAX_TIER); // no tier 4
    expect(capped.campaign.stage).toBe('campaignEnd'); // unchanged (no-op)
  });

  it('startNextTier also works from the insight (failure) stage', () => {
    // gambler path: two competition runs then serve → insight, then next tier
    let s = createInitialState();
    s = completeRun(s, 'competition');
    s = completeRun(s, 'competition');
    s = run(s, { type: 'endRound' });
    expect(s.campaign.stage).toBe('insight');
    const s2 = run(s, { type: 'startNextTier' });
    expect(s2.profile.tier).toBe(2);
    expect(s2.campaign.stage).toBe('kitchen');
  });

  it('coerceGameState: pre-M18 saves get DEFAULT_PROFILE; tier clamps into range', () => {
    const legacy = JSON.parse(JSON.stringify(createInitialState()));
    delete legacy.profile;
    expect(coerceGameState(legacy)!.profile).toEqual(DEFAULT_PROFILE);
    const wild = JSON.parse(JSON.stringify(createInitialState()));
    wild.profile = { tier: 42, campaignsPlayed: 'x' };
    const c = coerceGameState(wild)!;
    expect(c.profile.tier).toBe(MAX_TIER);
    expect(c.profile.campaignsPlayed).toBe(0);
  });
});
