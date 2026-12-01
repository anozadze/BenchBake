/**
 * M09 tests — certification scoring: the two maps-only scores, the gate, and
 * THE PAYOFF, verified deliberately (ROADMAP M09 verification gate):
 *
 *   - a ROBUST Phase 1 winner certifies with a fully pinned, per-kitchen
 *     compensated card set (reproducibility + fidelity both over the gate),
 *   - the SAME recipe never certifies with free or naively pinned cards,
 *   - a FRAGILE Phase 1 winner (a recipe that just squeaks past the 70 bar
 *     on a barely-tuned mix with mediocre spreading) fails certification
 *     EVEN with the best possible cards — the payoff EMERGES from the
 *     simulation (kitchens converge, but on trays that are not the
 *     player's; the franchise never reproduces a lucky recipe).
 *
 * No forcing: these tests pin the emergent boundary so a later tuning pass
 * cannot silently break the pedagogical core.
 */
import { describe, expect, it } from 'vitest';
import { runSimulation, IDEAL_RECIPE, type BatterParams, type OvenSettings, type Tray } from './simulation';
import {
  KITCHENS,
  effectiveBatter,
  effectiveSettings,
  exactCard,
  freeCard,
  kitchenIds,
  kitchenSeed,
  runFranchiseKitchen,
  type InstructionCard,
  type KitchenId,
} from './franchise';
import {
  CERTIFICATION_THRESHOLDS,
  evaluateCertification,
} from './certification';
import { FINAL_WIN_MEAN } from './rounds';
import {
  coerceGameState,
  createInitialState,
  gameReducer,
  type GameAction,
  type GameState,
} from './store';
import { juryVerdict } from './jury';

/* ---------------------------------------------------------------- helpers */

const TUNED: OvenSettings = { heat: 50, humidity: 0, fan: 100 };

/** The winning competition tray for a batter, as Phase 1 bakes it. */
function winningTray(batter: BatterParams): Tray {
  return runSimulation({ batter, settings: TUNED, oven: 'competition' });
}

/** Per-kitchen compensated oven settings: the card's settings minus each kitchen's
 * equipment bias (Butter & Bell's hot old oven, the Mill's damp air, Sunny's fan). */
const COMPENSATED: Record<KitchenId, OvenSettings> = {
  corner: { heat: 50, humidity: 0, fan: 100 },
  butter: { heat: 40, humidity: 0, fan: 100 },
  // the Mill's damp-air identity moved to a weak-draft fan bias (−10) in the
  // rebalance → compensate to the dial max (effective fan 90)
  mill: { heat: 50, humidity: 0, fan: 100 },
  sunny: { heat: 55, humidity: 0, fan: 85 },
};

function cardsOf(kind: 'free' | 'pinned' | 'compensated'): Record<KitchenId, InstructionCard> {
  const out = {} as Record<KitchenId, InstructionCard>;
  for (const profile of KITCHENS) {
    if (kind === 'free') out[profile.id] = freeCard();
    else if (kind === 'pinned') out[profile.id] = exactCard(TUNED);
    else out[profile.id] = exactCard(COMPENSATED[profile.id]);
  }
  return out;
}

function scoresFor(batter: BatterParams, kind: 'free' | 'pinned' | 'compensated') {
  const playerTray = winningTray(batter);
  const trays = KITCHENS.map((profile) =>
    runSimulation({
      batter: effectiveBatter(profile, cardsOf(kind)[profile.id], batter),
      settings: effectiveSettings(profile, cardsOf(kind)[profile.id]),
      oven: 'service',
      seed: kitchenSeed(profile, 1, batter),
    }),
  );
  return { playerTray, ...evaluateCertification(playerTray, trays) };
}

/**
 * The STRONGEST certification attempt for one batter at one iteration:
 * a deterministic hill-climb over the real card space (the reviewer's M17
 * method — one fixed play is not evidence). Starts from several openings,
 * including the review's own counter-play; moves are per-kitchen dial
 * nudges, exact-flag toggles and pin/unpin; the objective is the weaker of
 * the two scores (both must clear the gate). Runs the REAL franchise path
 * (runFranchiseKitchen — kitchen identity, seeds and biases included).
 * `playerDials` varies the PLAYER's Phase-1 oven dials (a free UI choice
 * that moves the deviation floor — review round 2): the player tray is baked
 * at those dials, so the climb proves the payoff holds no matter what the
 * player dialed in Phase 1.
 */
function bestCertificationAttempt(
  batter: BatterParams,
  iteration: number,
  playerDials: OvenSettings = TUNED,
): { certified: boolean; reproducibility: number; fidelity: number; cards: Record<KitchenId, InstructionCard> } {
  const playerTray = runSimulation({ batter, settings: playerDials, oven: 'competition' });
  const score = (cards: Record<KitchenId, InstructionCard>) => {
    const trays = KITCHENS.map((profile) => runFranchiseKitchen(profile, cards[profile.id], iteration, batter));
    return evaluateCertification(playerTray, trays);
  };
  const clone = (c: Record<KitchenId, InstructionCard>): Record<KitchenId, InstructionCard> => {
    const out = {} as Record<KitchenId, InstructionCard>;
    for (const id of kitchenIds()) {
      const card = c[id];
      out[id] = {
        ovenSettings: card.ovenSettings ? { ...card.ovenSettings } : null,
        mixExact: card.mixExact,
        spreadExact: card.spreadExact,
      };
    }
    return out;
  };
  const reviewCounterPlay: Record<KitchenId, InstructionCard> = {
    corner: { ovenSettings: { heat: 55, humidity: 10, fan: 85 }, mixExact: true, spreadExact: true },
    butter: { ovenSettings: { heat: 45, humidity: 25, fan: 100 }, mixExact: true, spreadExact: false },
    mill: { ovenSettings: { heat: 50, humidity: 10, fan: 90 }, mixExact: false, spreadExact: false },
    sunny: { ovenSettings: { heat: 45, humidity: 10, fan: 90 }, mixExact: false, spreadExact: false },
  };
  // Starts that adapt to the player's own dials: pin what you dialed, and
  // pin each kitchen at (player dials − equipment bias) — the proper
  // per-kitchen compensation for ANY Phase-1 dial set (the static
  // COMPENSATED table only fits TUNED and leaves the Mill's +12 humidity
  // bias uncorrected). Review round 2: without these the climb missed
  // certifying plays the real UI reaches.
  const pinnedAtDials = {} as Record<KitchenId, InstructionCard>;
  const compensatedAtDials = {} as Record<KitchenId, InstructionCard>;
  for (const profile of KITCHENS) {
    const b = profile.equipmentBias;
    pinnedAtDials[profile.id] = exactCard(playerDials);
    compensatedAtDials[profile.id] = exactCard({
      heat: Math.max(0, Math.min(100, playerDials.heat - b.heat)),
      humidity: 0, // no steam knob on the kitchens' ovens
      fan: Math.max(0, Math.min(100, playerDials.fan - b.fan)),
    });
  }
  const starts: Record<KitchenId, InstructionCard>[] = [
    cardsOf('free'),
    cardsOf('pinned'),
    cardsOf('compensated'),
    pinnedAtDials,
    compensatedAtDials,
    reviewCounterPlay,
  ];
  const DELTAS = [10, 5, 3, 2, 1, -1, -2, -3, -5, -10];
  let best = { s: score(starts[0]), cards: clone(starts[0]) };
  for (const start of starts.slice(1)) {
    const s = score(start);
    if (Math.min(s.reproducibility, s.fidelity) > Math.min(best.s.reproducibility, best.s.fidelity)) {
      best = { s, cards: clone(start) };
    }
  }
  for (let sweep = 0; sweep < 60; sweep++) {
    let improved = false;
    for (const id of kitchenIds()) {
      for (const key of ['mixExact', 'spreadExact'] as const) {
        const trial = clone(best.cards);
        trial[id] = { ...trial[id], [key]: !trial[id][key] };
        const s = score(trial);
        if (Math.min(s.reproducibility, s.fidelity) > Math.min(best.s.reproducibility, best.s.fidelity)) {
          best = { s, cards: trial };
          improved = true;
        }
      }
      {
        const trial = clone(best.cards);
        trial[id] = { ...trial[id], ovenSettings: trial[id].ovenSettings === null ? { ...TUNED } : null };
        const s = score(trial);
        if (Math.min(s.reproducibility, s.fidelity) > Math.min(best.s.reproducibility, best.s.fidelity)) {
          best = { s, cards: trial };
          improved = true;
        }
      }
      if (best.cards[id].ovenSettings !== null) {
        for (const dial of ['heat', 'fan'] as const) { // humidity is a no-op on service-era kitchens
          for (const d of DELTAS) {
            const trial = clone(best.cards);
            const settings = { ...(trial[id].ovenSettings as OvenSettings) };
            settings[dial] = Math.max(0, Math.min(100, settings[dial] + d));
            trial[id] = { ...trial[id], ovenSettings: settings };
            const s = score(trial);
            if (Math.min(s.reproducibility, s.fidelity) > Math.min(best.s.reproducibility, best.s.fidelity)) {
              best = { s, cards: trial };
              improved = true;
            }
          }
        }
      }
    }
    if (!improved) break;
  }
  return {
    certified: best.s.certified,
    reproducibility: best.s.reproducibility,
    fidelity: best.s.fidelity,
    cards: best.cards,
  };
}

/* ------------------------------------------------- the scores from maps */

describe('certification: scores computed from maps only', () => {
  it('identical maps score 100 on both axes', () => {
    const tray = winningTray({ ...IDEAL_RECIPE, evenness: 100 });
    const s = evaluateCertification(tray, [tray, tray, tray, tray]);
    expect(s.reproducibility).toBe(100);
    expect(s.fidelity).toBe(100);
    expect(s.certified).toBe(true);
  });

  it('diverging kitchens lower reproducibility; a shifted franchise average lowers fidelity', () => {
    const tray = winningTray({ ...IDEAL_RECIPE, evenness: 100 });
    // One kitchen far off: reproducibility and fidelity both drop.
    const shifted = runSimulation({
      batter: { ...IDEAL_RECIPE, evenness: 100 },
      settings: { heat: 10, humidity: 60, fan: 0 },
      oven: 'service',
      seed: 1234,
    });
    const s = evaluateCertification(tray, [tray, tray, tray, shifted]);
    expect(s.reproducibility).toBeLessThan(100);
    expect(s.fidelity).toBeLessThan(100);
  });

  it('nothing baked → nothing certifies (an honest empty season)', () => {
    const tray = winningTray({ ...IDEAL_RECIPE, evenness: 100 });
    const empty = runSimulation({
      batter: { ...IDEAL_RECIPE, evenness: 100 },
      settings: TUNED,
      oven: 'service',
    });
    const emptyCells = {
      ...empty,
      cells: empty.cells.map((c) => ({ ...c, score: null, comment: null })),
      diagnostics: { ...empty.diagnostics, bakedCells: 0, meanScore: null },
    };
    const s = evaluateCertification(tray, [emptyCells, emptyCells, emptyCells, emptyCells]);
    expect(s.reproducibility).toBe(0);
    expect(s.fidelity).toBe(0);
    expect(s.certified).toBe(false);
  });

  it('scores are deterministic: same maps → same numbers', () => {
    const batter = { ...IDEAL_RECIPE, evenness: 100 };
    const a = scoresFor(batter, 'compensated');
    const b = scoresFor(batter, 'compensated');
    expect(a).toEqual(b);
  });
});

/* ------------------------------------------------------ the gate + payoff */

describe('certification: the gate and the fragile-recipe payoff (emergent, not forced)', () => {
  /** The game's own win bar, for reference in the fragile tests. */
  const WIN_BAR = FINAL_WIN_MEAN;

  it('a ROBUST winner (near-ideal mix, even spreading) certifies with pin + compensation', () => {
    const robust: BatterParams = { ...IDEAL_RECIPE, evenness: 100 };
    const tray = winningTray(robust);
    expect(tray.diagnostics.meanScore!).toBeGreaterThanOrEqual(WIN_BAR);
    const s = scoresFor(robust, 'compensated');
    expect(s.certified).toBe(true);
    // Comfortably over the gate — a real player has margin, not a knife edge.
    expect(s.reproducibility).toBeGreaterThanOrEqual(CERTIFICATION_THRESHOLDS.reproducibility + 5);
    expect(s.fidelity).toBeGreaterThanOrEqual(CERTIFICATION_THRESHOLDS.fidelity + 5);
  });

  it('the SAME robust recipe never certifies on free or naively pinned cards', () => {
    const robust: BatterParams = { ...IDEAL_RECIPE, evenness: 100 };
    for (const kind of ['free', 'pinned'] as const) {
      const s = scoresFor(robust, kind);
      expect(s.certified, `${kind} cards must not certify`).toBe(false);
      expect(s.reproducibility).toBeLessThan(CERTIFICATION_THRESHOLDS.reproducibility);
    }
  });

  it('a FRAGILE winner (just past the bar, mediocre spreading) fails even with the best cards', () => {
    // This mix WINS Phase 1 (competition mean ≥ 70) — a legal, lucky win.
    // M17: the ideal egg/butter split at wobbly spreading — fragile, not wrong.
    const fragile: BatterParams = { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 70 };
    const tray = winningTray(fragile);
    expect(tray.diagnostics.meanScore!).toBeGreaterThanOrEqual(WIN_BAR);
    // Best possible play (pin everything, compensate every oven) still fails:
    const s = scoresFor(fragile, 'compensated');
    expect(s.certified).toBe(false);
    expect(s.reproducibility).toBeLessThan(CERTIFICATION_THRESHOLDS.reproducibility);
  });

  it('another fragile winner fails too — the boundary is not a one-off seed artifact', () => {
    const fragile: BatterParams = { chocolate: 35, flour: 35, eggs: 12, butter: 13, evenness: 50 };
    const tray = winningTray(fragile);
    expect(tray.diagnostics.meanScore!).toBeGreaterThanOrEqual(WIN_BAR);
    const s = scoresFor(fragile, 'compensated');
    expect(s.certified).toBe(false);
  });

  it('THE PAYOFF IS STRUCTURAL (M17 review r3): no lucky winner certifies, under any card play', () => {
    // Review round 3 falsified the search-guard approach itself: kitchen
    // seeds hashed the card, so every dial nudge re-rolled that kitchen's
    // noise and a big-enough search (2.5M bakes, verified through the real
    // UI) always found a certifying well for any "never certifies" claim.
    // THE FIX IS STRUCTURAL (franchise.ts kitchenSeed): an oven's hot spots
    // do not move because you dialed 51 instead of 50 — the noise pattern is
    // now fixed per kitchen × day × recipe, every card choice moves only the
    // tray's MEAN, and the leftover noise mismatch is a FLOOR no card play
    // can beat (a hill-climb on that smooth landscape finds the true optimum,
    // so "never certifies" below is sound, not a search artifact).
    // RE-MEASURED under the "Service oven 3×3 + humidity rebalance"
    // configuration (franchise kitchens bake 3×3 service trays; the player's
    // 5×5 official tray aligns by center-out sampling; the edge→center doneness
    // gap is size-invariant, EDGE_HEAT_BONUS_MAX). The measured line is
    // M09/M17's original boundary, re-proven on the 3×3 grid: winners with
    // evenness ≤ 70 NEVER certify under any card play — converged searches
    // (this guard's climb × player-dial sets × iterations 1–3 × 12–30
    // restarts, PLUS the playtest-reviewer's independent wider attack: 6 dial
    // sets, up to 120 restarts + 3000 probes/iteration) put every legal ev ≤ 70
    // winner at a floor ≤ 68 (closest 67 vs the 70 gate: ideal split @ ev 70
    // at dials {55,10,85}; the reviewer's heavy sweep maxed at 65). At
    // evenness 75 the floor is a PER-RECIPE lottery: off-ideal ev-75 recipes
    // CAN certify — the reviewer's exact counter-play is pinned verbatim
    // below — so the claim stops at ≤ 70 (the reviewer falsified a first
    // "≤ 75" draft of this claim at ev 75; the narrowing follows the M17
    // round-4 precedent). Evenness ≥ 90 certifies.
    const fragileProbes: BatterParams[] = [
      { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 70 }, // the e2e's fragile recipe
      { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 65 },
      { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 60 },
      { chocolate: 38, flour: 35, eggs: 12, butter: 13, evenness: 70 },
      { chocolate: 35, flour: 35, eggs: 12, butter: 13, evenness: 50 },
      { chocolate: 40, flour: 35, eggs: 12, butter: 16, evenness: 60 },
      { chocolate: 45, flour: 35, eggs: 12, butter: 13, evenness: 70 },
      { chocolate: 40, flour: 40, eggs: 12, butter: 13, evenness: 70 },
      { chocolate: 40, flour: 35, eggs: 12, butter: 18, evenness: 70 },
      { chocolate: 40, flour: 35, eggs: 17, butter: 13, evenness: 70 },
    ];
    // Player dial sets: the harness/TUNED set, the review's set, and a
    // cooler, humidity-free set a careful newcomer might dial.
    const playerDialSets: OvenSettings[] = [
      TUNED,
      { heat: 55, humidity: 10, fan: 85 },
      { heat: 45, humidity: 0, fan: 90 },
    ];
    for (const batter of fragileProbes) {
      for (const playerDials of playerDialSets) {
        const tray = runSimulation({ batter, settings: playerDials, oven: 'competition' });
        // Only a legal Phase-1 WIN at these dials is a lucky winner; a
        // losing recipe at other dials is out of the payoff's scope.
        if ((tray.diagnostics.meanScore ?? 0) < WIN_BAR) continue;
        for (const iteration of [1, 2, 3]) {
          const attempt = bestCertificationAttempt(batter, iteration, playerDials);
          expect(
            attempt.certified,
            `fragile ${JSON.stringify(batter)} at player dials ${JSON.stringify(playerDials)} certified at iteration ${iteration} via ${JSON.stringify(attempt.cards)}`,
          ).toBe(false);
        }
      }
    }
  });

  it('the measured boundary under the 3×3 rebalance, pinned BOTH ways', () => {
    // Re-measured data points: evenness ≥ 90 certifies comfortably; evenness
    // ≤ 70 never does (the guard above); at 75 the floor is a per-recipe
    // lottery — pinned verbatim in the next test.
    const ev90: BatterParams = { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 90 };
    expect(bestCertificationAttempt(ev90, 1).certified).toBe(true); // 80/80 at TUNED
    const ev70: BatterParams = { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 70 };
    expect(bestCertificationAttempt(ev70, 1).certified).toBe(false);
    expect(bestCertificationAttempt(ev70, 1, { heat: 55, humidity: 10, fan: 85 }).certified).toBe(false); // closest floor 67
    // The ideal split at ev 75 also cannot certify in every searched play:
    const idealEv75: BatterParams = { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 75 };
    expect(bestCertificationAttempt(idealEv75, 1, { heat: 40, humidity: 20, fan: 85 }).certified).toBe(false);
  });

  it('the ev-75 lottery side is pinned VERBATIM (playtest-reviewer counter-play): choc 38 @ ev 75, dials {40,20,85}, iteration 1 → 70/74', () => {
    // The reviewer's independent wide search found three certifying plays
    // for legal ev-75 winners — this falsified the first "≤ 75" draft of the
    // claim; the boundary was re-narrowed to ≤ 70 (M17 round-4 precedent).
    // This play is pinned verbatim so the certifying side of the boundary
    // story can never be silently lost.
    const batter: BatterParams = { chocolate: 38, flour: 35, eggs: 12, butter: 13, evenness: 75 };
    const dials: OvenSettings = { heat: 40, humidity: 20, fan: 85 };
    const playerTray = runSimulation({ batter, settings: dials, oven: 'competition' });
    expect(playerTray.diagnostics.meanScore!).toBeGreaterThanOrEqual(WIN_BAR);
    const cards: Record<KitchenId, InstructionCard> = {
      corner: { ovenSettings: { heat: 34, humidity: 0, fan: 79 }, mixExact: true, spreadExact: false },
      butter: { ovenSettings: { heat: 26, humidity: 0, fan: 52 }, mixExact: true, spreadExact: false },
      mill: { ovenSettings: null, mixExact: true, spreadExact: true },
      sunny: { ovenSettings: { heat: 30, humidity: 0, fan: 80 }, mixExact: true, spreadExact: false },
    };
    const trays = KITCHENS.map((p) => runFranchiseKitchen(p, cards[p.id], 1, batter));
    const s = evaluateCertification(playerTray, trays);
    expect(s.certified).toBe(true);
    expect(s.reproducibility).toBe(70);
    expect(s.fidelity).toBe(74);
  });

  it('dial nudges cannot re-roll a kitchen\'s noise (the structural floor, regression-pinned)', () => {
    // The round-3 exploit in one assertion: with the card hashed into the
    // seed, heat 50 → 51 re-rolled the kitchen's whole noise pattern
    // (per-cell jumps up to ~±14 at ev 70) and a search could hunt a draw
    // that mimics the player's tray. Now the same nudge moves only the
    // smooth doneness mean (≤ 3 points per cell) — nothing to hunt.
    const fragile: BatterParams = { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 70 };
    const card = exactCard(TUNED);
    const a = runFranchiseKitchen(KITCHENS[0], card, 1, fragile);
    const b = runFranchiseKitchen(KITCHENS[0], { ...card, ovenSettings: { heat: 51, humidity: 0, fan: 100 } }, 1, fragile);
    let maxDiff = 0;
    for (let i = 0; i < a.cells.length; i++) {
      const x = a.cells[i].score;
      const y = b.cells[i].score;
      if (x !== null && y !== null) maxDiff = Math.max(maxDiff, Math.abs(x - y));
    }
    expect(maxDiff).toBeLessThanOrEqual(3);
  });

  it('the search is strong enough to be a guard: started from the all-free default it certifies the ROBUST recipe', () => {
    // Sanity for the guard above: the same climb, STARTED from the all-free
    // default a newcomer plays, must FIND a certifying card set for the
    // robust recipe — otherwise "never certifies" would be vacuous. (Free
    // cards ALONE score repro 0 — certification needs the pinned/compensated
    // play, which is the intended lesson.) Checked at two player dial sets.
    const robust: BatterParams = { ...IDEAL_RECIPE, evenness: 100 };
    expect(bestCertificationAttempt(robust, 1).certified).toBe(true);
    expect(bestCertificationAttempt(robust, 1, { heat: 55, humidity: 10, fan: 85 }).certified).toBe(true);
  });

  it('pinning VISIBLY improves reproducibility at the winning recipe (M08 reviewer finding)', () => {
    const robust: BatterParams = { ...IDEAL_RECIPE, evenness: 100 };
    const free = scoresFor(robust, 'free');
    const compensated = scoresFor(robust, 'compensated');
    // The margin must be unmistakable, not the M08-era 16.76 → 16.34 wash.
    expect(
      compensated.reproducibility - free.reproducibility,
    ).toBeGreaterThan(30);
  });
});

/* -------------------------------------------------------- store wiring */

describe('certification: store wiring (M09)', () => {
  const ROBUST: BatterParams = { ...IDEAL_RECIPE, evenness: 100 };
  const ROBUST_TRAY = winningTray(ROBUST);

  /** A won campaign standing at campaignEnd, ready to enter the franchise. */
  function wonState(): GameState {
    const base = createInitialState();
    return {
      ...base,
      batter: { ...ROBUST },
      ovenSettings: { service: { ...TUNED }, competition: { ...TUNED } },
      campaign: {
        roundIndex: 2,
        stage: 'campaignEnd',
        outcome: { kind: 'won' },
        history: [
          {
            roundIndex: 2,
            roundLabel: 'The Final',
            tray: ROBUST_TRAY,
            verdict: juryVerdict(ROBUST_TRAY),
            secondsSpent: 0,
          },
        ],
      },
    };
  }

  function run(base: GameState, ...actions: GameAction[]): GameState {
    return actions.reduce(gameReducer, base);
  }

  /** Pin + compensate one kitchen's card via real actions. */
  function compensate(kitchen: KitchenId, settings: OvenSettings): GameAction[] {
    return [
      { type: 'setCardOvenPinned', kitchen, pinned: true },
      { type: 'setCardOvenSetting', kitchen, key: 'heat', value: settings.heat },
      { type: 'setCardOvenSetting', kitchen, key: 'humidity', value: settings.humidity },
      { type: 'setCardOvenSetting', kitchen, key: 'fan', value: settings.fan },
      { type: 'setCardMixExact', kitchen, exact: true },
      { type: 'setCardSpreadExact', kitchen, exact: true },
    ];
  }

  /** Send cards and tick until the comparison opens (≤ 40 one-second ticks). */
  function bakeUntilComparison(state: GameState): GameState {
    let s = run(state, { type: 'sendCards' });
    for (let i = 0; i < 40 && s.franchise?.stage === 'baking'; i++) {
      s = run(s, { type: 'tick' });
    }
    return s;
  }

  /** M10: a pending drift episode interposes when leaving a comparison; these
   * tests are about the certification loop, so they skip the case. */
  function skipEpisodes(state: GameState): GameState {
    while (state.franchise?.stage === 'episode') state = run(state, { type: 'skipDriftEpisode' });
    return state;
  }

  it('a robust recipe certifies through the real action loop, and the stamp sticks', () => {
    let s = run(wonState(), { type: 'enterFranchise' }, { type: 'openCardEditor' });
    // Iteration 1: the default free cards — divergence, no stamp yet.
    s = bakeUntilComparison(s);
    expect(s.franchise?.stage).toBe('comparison');
    expect(s.certified).toBe(false);
    const freeIteration = s.franchise!.results[0];
    expect(freeIteration.reproducibility).toBeDefined();
    expect(freeIteration.reproducibility!).toBeLessThan(70);

    // Iteration 2: pin everything, compensate every kitchen's oven.
    s = skipEpisodes(run(s, { type: 'refineCards' }));
    for (const profile of KITCHENS) {
      s = run(s, ...compensate(profile.id, COMPENSATED[profile.id]));
    }
    s = bakeUntilComparison(s);
    expect(s.franchise?.stage).toBe('comparison');
    expect(s.certified).toBe(true);
    const scored = s.franchise!.results[1];
    expect(scored.reproducibility!).toBeGreaterThanOrEqual(70);
    expect(scored.fidelity!).toBeGreaterThanOrEqual(70);
  });

  it('goToGrandFinal is a no-op before the stamp and opens the grand final after it', () => {
    let s = run(wonState(), { type: 'enterFranchise' }, { type: 'openCardEditor' });
    s = bakeUntilComparison(s);
    expect(run(s, { type: 'goToGrandFinal' }).franchise?.stage).toBe('comparison');

    s = skipEpisodes(run(s, { type: 'refineCards' }));
    for (const profile of KITCHENS) {
      s = run(s, ...compensate(profile.id, COMPENSATED[profile.id]));
    }
    s = bakeUntilComparison(s);
    expect(s.certified).toBe(true);
    // M10: the grand final concludes a season that has heard both episodes;
    // pending ones interpose first, and skipping them lets the player through.
    const final = skipEpisodes(run(s, { type: 'goToGrandFinal' }));
    expect(final.franchise?.stage).toBe('grandFinal');
  });

  it('the certification state round-trips through a save (coerceGameState)', () => {
    let s = run(wonState(), { type: 'enterFranchise' }, { type: 'openCardEditor' });
    s = bakeUntilComparison(s);
    s = skipEpisodes(run(s, { type: 'refineCards' }));
    for (const profile of KITCHENS) {
      s = run(s, ...compensate(profile.id, COMPENSATED[profile.id]));
    }
    s = bakeUntilComparison(s);
    s = skipEpisodes(run(s, { type: 'goToGrandFinal' }));

    const back = coerceGameState(JSON.parse(JSON.stringify(s)));
    expect(back).not.toBeNull();
    expect(back!.certified).toBe(true);
    expect(back!.franchise?.stage).toBe('grandFinal');
    expect(back!.franchise?.results[1].reproducibility).toBeDefined();
  });

  it('pre-M09 saves (no certified field, unscored iterations) hydrate with certified=false', () => {
    let s = run(wonState(), { type: 'enterFranchise' }, { type: 'openCardEditor' });
    s = bakeUntilComparison(s);
    const legacy = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    delete legacy.certified;
    const results = (legacy.franchise as Record<string, unknown>).results as Record<string, unknown>[];
    for (const r of results) {
      delete r.reproducibility;
      delete r.fidelity;
    }
    const back = coerceGameState(legacy);
    expect(back).not.toBeNull();
    expect(back!.certified).toBe(false);
  });
});

describe('certification: corrupt-save hardening (reviewer M09 finding 1)', () => {
  const ROBUST: BatterParams = { ...IDEAL_RECIPE, evenness: 100 };
  const ROBUST_TRAY = winningTray(ROBUST);

  function run(base: GameState, ...actions: GameAction[]): GameState {
    return actions.reduce(gameReducer, base);
  }

  function compensate(kitchen: KitchenId, settings: OvenSettings): GameAction[] {
    return [
      { type: 'setCardOvenPinned', kitchen, pinned: true },
      { type: 'setCardOvenSetting', kitchen, key: 'heat', value: settings.heat },
      { type: 'setCardOvenSetting', kitchen, key: 'humidity', value: settings.humidity },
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

  /** A certified state standing on its scored comparison. */
  function certifiedComparison(): GameState {
    let s = run(
      {
        ...createInitialState(),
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
    s = bakeUntilComparison(s);
    s = run(s, { type: 'refineCards' });
    // M10: leaving comparison 1 interposes the first drift episode; skip it.
    while (s.franchise?.stage === 'episode') s = run(s, { type: 'skipDriftEpisode' });
    for (const profile of KITCHENS) {
      s = run(s, ...compensate(profile.id, COMPENSATED[profile.id]));
    }
    return bakeUntilComparison(s);
  }

  it('a results entry missing its runs/trays is rejected, not hydrated to a crash', () => {
    const s = certifiedComparison();
    const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    const franchise = raw.franchise as Record<string, unknown>;
    (franchise.results as unknown[]) = [{}];
    expect(coerceGameState(raw)).toBeNull();
  });

  it('a comparison stage with NO filed results is rejected (blank unstuck screen)', () => {
    const s = certifiedComparison();
    const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    const franchise = raw.franchise as Record<string, unknown>;
    franchise.results = [];
    expect(coerceGameState(raw)).toBeNull();
  });

  it('garbage scores on a filed result are rejected', () => {
    const s = certifiedComparison();
    const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    const franchise = raw.franchise as Record<string, unknown>;
    ((franchise.results as Record<string, unknown>[])[1] as Record<string, unknown>).reproducibility = 'high';
    expect(coerceGameState(raw)).toBeNull();
  });

  it('a hand-edited grand final WITHOUT the stamp falls back to the comparison (no conjured stamp)', () => {
    const s = certifiedComparison();
    const raw = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    raw.certified = false;
    const franchise = raw.franchise as Record<string, unknown>;
    franchise.stage = 'grandFinal';
    const back = coerceGameState(raw);
    expect(back).not.toBeNull();
    expect(back!.certified).toBe(false);
    expect(back!.franchise?.stage).toBe('comparison');
  });
});
