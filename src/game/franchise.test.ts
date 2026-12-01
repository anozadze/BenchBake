/**
 * M08 tests — The Franchise: kitchen profiles, instruction cards, the
 * profile→simulation transform, staff comments, and the store's Phase 2
 * actions. The core tension is asserted directly:
 *   - identical cards still give DISTINCT maps per kitchen (equipment+seed),
 *   - under-constrained cards DIVERGE more than exact cards (habits matter),
 *   - over-constrained cards cost time (exact steps lengthen the bake),
 *   - everything is deterministic (same situation → byte-identical trays).
 */
import { describe, expect, it } from 'vitest';
import {
  IDEAL_RECIPE,
  runSimulation,
  type BatterParams,
  type Tray,
} from './simulation';
import { juryVerdict } from './jury';
import {
  EXACT_STEP_COST_UNITS,
  KITCHEN_BASE_BAKE_UNITS,
  KITCHENS,
  MAX_CARD_ITERATIONS,
  effectiveBatter,
  effectiveSettings,
  exactCard,
  exactStepCount,
  freeCard,
  iterationWallSeconds,
  kitchenBakeUnits,
  kitchenIds,
  kitchenProfile,
  kitchenSeed,
  planRuns,
  runFranchiseKitchen,
  staffComments,
} from './franchise';
import {
  ROUND_UNIT_SECONDS,
  createInitialState,
  gameReducer,
  type GameAction,
  type GameState,
} from './store';

/* ---------------------------------------------------------------- helpers */

const WINNING_BATTER: BatterParams = {
  chocolate: IDEAL_RECIPE.chocolate,
  flour: IDEAL_RECIPE.flour,
  eggs: IDEAL_RECIPE.eggs,
  butter: IDEAL_RECIPE.butter,
  evenness: 100,
};
const WINNING_SETTINGS = { heat: 50, humidity: 0, fan: 100 };

/** The Phase 1 winning tray (Competition Kitchen, tuned — as M05's win path bakes it). */
const WINNING_TRAY: Tray = runSimulation({
  batter: WINNING_BATTER,
  settings: WINNING_SETTINGS,
  oven: 'competition',
});

/** A GameState standing at the won campaign end, ready to enter Phase 2. */
function wonState(): GameState {
  const base = createInitialState();
  return {
    ...base,
    batter: { ...WINNING_BATTER },
    ovenSettings: { service: { ...WINNING_SETTINGS }, competition: { ...WINNING_SETTINGS } },
    campaign: {
      roundIndex: 2,
      stage: 'campaignEnd',
      outcome: { kind: 'won' },
      history: [
        {
          roundIndex: 2,
          roundLabel: 'The Final',
          tray: WINNING_TRAY,
          verdict: juryVerdict(WINNING_TRAY),
          secondsSpent: 0,
        },
      ],
    },
  };
}

function run(base: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, base);
}

/** Mean score of a tray's baked cells (kitchen ovens are Service-era: 3×3 = 9 baked cells). */
function meanOf(tray: Tray): number {
  return tray.diagnostics.meanScore ?? 0;
}

/** Mean score each kitchen produces for one card (all four kitchens). */
function kitchenMeans(card: (id: string) => ReturnType<typeof freeCard>): number[] {
  return KITCHENS.map((profile) =>
    meanOf(runFranchiseKitchen(profile, card(profile.id), 1, WINNING_BATTER)),
  );
}

function spread(values: number[]): number {
  return Math.max(...values) - Math.min(...values);
}

/* ------------------------------------------------------- kitchen profiles */

describe('franchise: kitchen profiles', () => {
  it('exposes exactly four kitchens with stable ids and distinct equipment', () => {
    expect(kitchenIds()).toHaveLength(4);
    expect(new Set(kitchenIds()).size).toBe(4);
    // Distinct equipment: no two kitchens share a full bias+habit profile.
    const signatures = KITCHENS.map(
      (k) => JSON.stringify([k.equipmentBias, k.habitSettings, k.habitEvenness]),
    );
    expect(new Set(signatures).size).toBe(4);
  });

  it('kitchenProfile throws on an unknown id (wiring bug, not silent)', () => {
    expect(() => kitchenProfile('nope' as never)).toThrow();
  });
});

/* ------------------------------------------------- profile × card → tray */

describe('franchise: profile × card × recipe card → tray', () => {
  it('is deterministic: the same kitchen, card and iteration → identical tray', () => {
    const card = exactCard(WINNING_SETTINGS);
    const a = runFranchiseKitchen(kitchenProfile('butter'), card, 1, WINNING_BATTER);
    const b = runFranchiseKitchen(kitchenProfile('butter'), card, 1, WINNING_BATTER);
    expect(a).toEqual(b);
  });

  it('the seed depends on kitchen identity and the recipe, NOT on the card (M17 review r3: a dial nudge cannot re-roll the oven personality)', () => {
    const sA = kitchenSeed(kitchenProfile('mill'), 1, WINNING_BATTER);
    const sA2 = kitchenSeed(kitchenProfile('mill'), 1, WINNING_BATTER);
    const sMill = kitchenSeed(kitchenProfile('mill'), 1, WINNING_BATTER);
    const sSun = kitchenSeed(kitchenProfile('sunny'), 1, WINNING_BATTER);
    expect(sA).toBe(sA2); // stable
    expect(kitchenSeed(kitchenProfile('mill'), 1, WINNING_BATTER)).toBe(sA); // card-independent: hot spots do not move with the dials
    expect(kitchenSeed(kitchenProfile('mill'), 2, WINNING_BATTER)).not.toBe(sA); // a new day → a new pattern
    expect(sSun).not.toBe(sMill); // kitchen identity → different tray seed
  });

  it('identical exact cards still produce DISTINCT maps per kitchen (equipment + quirks matter)', () => {
    const card = exactCard(WINNING_SETTINGS);
    const means = KITCHENS.map((p) => meanOf(runFranchiseKitchen(p, card, 1, WINNING_BATTER)));
    expect(new Set(means).size).toBeGreaterThanOrEqual(3);
    expect(spread(means)).toBeGreaterThan(5);
  });

  it('kitchens report every comment they saw (visibility is the kitchen\'s data, not the oven\'s)', () => {
    const tray = runFranchiseKitchen(kitchenProfile('mill'), freeCard(), 1, WINNING_BATTER);
    const baked = tray.cells.filter((c) => c.score !== null);
    expect(baked.length).toBe(9); // service-era kitchen oven → 3×3 tray
    expect(baked.every((c) => c.commentRevealed)).toBe(true);
  });
});

/* -------------------------------------------------- the core tension */

describe('franchise: the card tension (freedom vs. exactness)', () => {
  it('effective settings follow the card when pinned (plus the unavoidable equipment bias)', () => {
    const card = exactCard(WINNING_SETTINGS);
    for (const profile of KITCHENS) {
      const settings = effectiveSettings(profile, card);
      expect(settings.heat).toBe(
        Math.min(100, Math.max(0, WINNING_SETTINGS.heat + profile.equipmentBias.heat)),
      );
      // Humidity passes through the transform but is inert in the sim for
      // service-era ovens (competition-only knob since the rebalance); all
      // kitchen biases now carry humidity 0, and the Mill's damp-air identity
      // moved to a weak-draft fan bias (−10).
      expect(settings.humidity).toBe(
        Math.min(100, Math.max(0, WINNING_SETTINGS.humidity + profile.equipmentBias.humidity)),
      );
      expect(profile.equipmentBias.humidity).toBe(0);
      expect(settings.fan).toBe(
        Math.min(100, Math.max(0, WINNING_SETTINGS.fan + profile.equipmentBias.fan)),
      );
    }
  });

  it('effective settings fall back to silent habits when the freedom is allowed', () => {
    const card = freeCard();
    for (const profile of KITCHENS) {
      const settings = effectiveSettings(profile, card);
      expect(settings.heat).toBe(
        Math.min(100, Math.max(0, profile.habitSettings.heat + profile.equipmentBias.heat)),
      );
    }
  });

  it('effective batter follows the recipe card when pinned, drifts when free', () => {
    const pinned = effectiveBatter(kitchenProfile('mill'), exactCard(WINNING_SETTINGS), WINNING_BATTER);
    expect(pinned.chocolate).toBe(WINNING_BATTER.chocolate);
    expect(pinned.flour).toBe(WINNING_BATTER.flour);
    expect(pinned.eggs).toBe(WINNING_BATTER.eggs);
    expect(pinned.butter).toBe(WINNING_BATTER.butter);
    expect(pinned.evenness).toBe(WINNING_BATTER.evenness); // spread pinned → card's evenness

    const free = effectiveBatter(kitchenProfile('mill'), freeCard(), WINNING_BATTER);
    expect(free.flour).toBe(Math.min(100, WINNING_BATTER.flour + 10)); // the mill's flour habit
    expect(free.evenness).toBe(kitchenProfile('mill').habitEvenness); // wobbly old mixer
  });

  it('under-constrained cards DIVERGE more than exact cards (habits matter)', () => {
    const freeSpread = spread(kitchenMeans(() => freeCard()));
    const exactSpread = spread(kitchenMeans(() => exactCard(WINNING_SETTINGS)));
    expect(freeSpread).toBeGreaterThan(exactSpread);
  });

  it('over-constrained cards cost time: every exact step lengthens the bake', () => {
    expect(exactStepCount(freeCard())).toBe(0);
    expect(exactStepCount(exactCard(WINNING_SETTINGS))).toBe(3);
    expect(kitchenBakeUnits(freeCard())).toBe(KITCHEN_BASE_BAKE_UNITS);
    expect(kitchenBakeUnits(exactCard(WINNING_SETTINGS))).toBe(
      KITCHEN_BASE_BAKE_UNITS + 3 * EXACT_STEP_COST_UNITS,
    );
    // One step at a time: monotonic.
    const base = { ovenSettings: null, mixExact: false, spreadExact: false };
    expect(kitchenBakeUnits({ ...base, mixExact: true })).toBeGreaterThan(
      kitchenBakeUnits(base),
    );
    expect(
      kitchenBakeUnits({ ...base, mixExact: true, spreadExact: true }),
    ).toBeGreaterThan(kitchenBakeUnits({ ...base, mixExact: true }));
  });

  it('kitchens bake in parallel: the iteration costs the slowest kitchen, not the sum', () => {
    const runs = planRuns(
      {
        corner: freeCard(),
        butter: exactCard(WINNING_SETTINGS),
        mill: freeCard(),
        sunny: freeCard(),
      },
      10,
    );
    expect(iterationWallSeconds(runs)).toBe(runs.butter.durationSeconds);
    expect(iterationWallSeconds(runs)).toBeLessThan(
      kitchenIds().reduce((sum, id) => sum + runs[id].durationSeconds, 0),
    );
  });
});

/* -------------------------------------------------------- staff comments */

describe('franchise: staff comments', () => {
  it('always include the house line and stay plain-English', () => {
    for (const profile of KITCHENS) {
      const tray = runFranchiseKitchen(profile, freeCard(), 1, WINNING_BATTER);
      const comments = staffComments(profile, tray);
      expect(comments[0]).toBe(profile.houseLine);
      expect(comments.length).toBeLessThanOrEqual(2);
      for (const comment of comments) {
        expect(comment).not.toMatch(/\bcatalyst\b|\bsupport\b|\bionomer\b|\bMEA\b|\bRDE\b|\bGDE\b/i);
      }
    }
  });

  it('pick the dominant outcome line deterministically', () => {
    const profile = kitchenProfile('butter');
    const tray = runFranchiseKitchen(profile, freeCard(), 1, WINNING_BATTER);
    expect(staffComments(profile, tray)).toEqual(staffComments(profile, tray));
  });
});

/* ------------------------------------------------------------ store wiring */

describe('store: Phase 2 actions', () => {
  it('enterFranchise is a no-op unless the campaign was WON', () => {
    const fresh = createInitialState();
    expect(run(fresh, { type: 'enterFranchise' }).phase).toBe('campaign');
  });

  it('enterFranchise carries over the ACTUAL Phase 1 artifacts (recipe card + winning tray)', () => {
    const s = run(wonState(), { type: 'enterFranchise' });
    expect(s.phase).toBe('franchise');
    expect(s.franchise).not.toBeNull();
    expect(s.franchise!.playerTray).toEqual(WINNING_TRAY);
    expect(s.franchise!.playerBatter).toEqual(WINNING_BATTER);
    expect(s.franchise!.playerSettings).toEqual(WINNING_SETTINGS);
    expect(s.franchise!.stage).toBe('handover');
    expect(s.franchise!.iteration).toBe(1);
    // First draft: every freedom allowed (the player chooses what to pin).
    for (const id of kitchenIds()) {
      expect(s.franchise!.cards[id]).toEqual(freeCard());
    }
  });

  it('the card editor only edits drafts, and pinning the oven seeds it with the recipe card', () => {
    let s = run(wonState(), { type: 'enterFranchise' }, { type: 'openCardEditor' });
    expect(s.franchise!.stage).toBe('cardEditor');

    s = run(s, { type: 'setCardOvenPinned', kitchen: 'butter', pinned: true });
    expect(s.franchise!.cards.butter.ovenSettings).toEqual(WINNING_SETTINGS);

    s = run(s, { type: 'setCardOvenSetting', kitchen: 'butter', key: 'heat', value: 42 });
    expect(s.franchise!.cards.butter.ovenSettings!.heat).toBe(42);

    // Freed kitchen: setting a knob is a no-op.
    s = run(s, { type: 'setCardOvenPinned', kitchen: 'butter', pinned: false });
    expect(s.franchise!.cards.butter.ovenSettings).toBeNull();
    s = run(s, { type: 'setCardOvenSetting', kitchen: 'butter', key: 'heat', value: 42 });
    expect(s.franchise!.cards.butter.ovenSettings).toBeNull();

    s = run(s, { type: 'setCardMixExact', kitchen: 'mill', exact: true });
    s = run(s, { type: 'setCardSpreadExact', kitchen: 'sunny', exact: true });
    expect(s.franchise!.cards.mill.mixExact).toBe(true);
    expect(s.franchise!.cards.sunny.spreadExact).toBe(true);
  });

  it('sendCards → baking: parallel runs planned, wall time booked up front', () => {
    const s0 = run(wonState(), { type: 'enterFranchise' }, { type: 'openCardEditor' });
    const s1 = run(s0, { type: 'sendCards' });
    expect(s1.franchise!.stage).toBe('baking');
    for (const id of kitchenIds()) {
      const r = s1.franchise!.runs[id]!;
      expect(r.tray).toBeNull();
      expect(r.secondsLeft).toBe(r.durationSeconds);
      expect(r.durationSeconds).toBe(
        Math.round(kitchenBakeUnits(s1.franchise!.cards[id]) * ROUND_UNIT_SECONDS),
      );
    }
    expect(s1.franchise!.timeSpentSeconds).toBe(
      Math.max(...kitchenIds().map((id) => s1.franchise!.runs[id]!.durationSeconds)),
    );
  });

  it('tick lands each kitchen tray, files the iteration, and opens the comparison', () => {
    let s = run(wonState(), { type: 'enterFranchise' }, { type: 'openCardEditor' }, { type: 'sendCards' });
    const bake = Math.max(
      ...kitchenIds().map((id) => s.franchise!.runs[id]!.durationSeconds),
    );
    for (let i = 0; i < bake; i++) s = run(s, { type: 'tick' });

    expect(s.franchise!.stage).toBe('comparison');
    expect(s.franchise!.results).toHaveLength(1);
    const filed = s.franchise!.results[0];
    expect(filed.index).toBe(1);
    for (const id of kitchenIds()) {
      const r = filed.runs[id];
      expect(r.tray).not.toBeNull();
      expect(r.tray!.diagnostics.bakedCells).toBe(9);
      expect(r.comments.length).toBeGreaterThanOrEqual(1);
      expect(r.comments[0]).toBe(kitchenProfile(id).houseLine);
    }
    // Extra ticks in the comparison stage change nothing.
    const steady = run(s, { type: 'tick' });
    expect(steady).toBe(s);
  });

  it('refine → resend builds on the last cards and respects the 3-iteration season', () => {
    const open = run(wonState(), { type: 'enterFranchise' }, { type: 'openCardEditor' });
    const play = (s: GameState): GameState => {
      s = run(s, { type: 'sendCards' });
      const bake = Math.max(
        ...kitchenIds().map((id) => s.franchise!.runs[id]!.durationSeconds),
      );
      for (let i = 0; i < bake; i++) s = run(s, { type: 'tick' });
      return s;
    };
    // M10: a pending drift episode interposes when leaving a comparison;
    // these tests are about the refine loop, so they skip the case.
    const skipEpisodes = (s: GameState): GameState => {
      while (s.franchise?.stage === 'episode') s = run(s, { type: 'skipDriftEpisode' });
      return s;
    };

    // Pin one knob on Butter & Bell before round 2: round 2's draft keeps it.
    let s = play(open);
    s = skipEpisodes(run(s, { type: 'refineCards' }));
    expect(s.franchise!.stage).toBe('cardEditor');
    expect(s.franchise!.iteration).toBe(2);
    expect(s.franchise!.cards.butter).toEqual(open.franchise!.cards.butter);

    s = play(s);
    s = skipEpisodes(run(s, { type: 'refineCards' }));
    expect(s.franchise!.iteration).toBe(3);
    s = play(s);

    // Season over: refine is a no-op, the comparison is the endpoint.
    const end = run(s, { type: 'refineCards' });
    expect(end).toBe(s);
    expect(s.franchise!.results).toHaveLength(MAX_CARD_ITERATIONS);
    expect(s.franchise!.timeSpentSeconds).toBeGreaterThan(0);
  });

  it('franchise actions are no-ops from Phase 1 (the phases never leak into each other)', () => {
    const fresh = createInitialState();
    expect(
      run(fresh, { type: 'openCardEditor' }, { type: 'sendCards' }, { type: 'refineCards' }),
    ).toBe(fresh);
  });
});
