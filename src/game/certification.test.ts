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
  kitchenSeed,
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
      seed: kitchenSeed(profile, 1, cardsOf(kind)[profile.id], batter),
    }),
  );
  return { playerTray, ...evaluateCertification(playerTray, trays) };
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
    s = run(s, { type: 'refineCards' });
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

    s = run(s, { type: 'refineCards' });
    for (const profile of KITCHENS) {
      s = run(s, ...compensate(profile.id, COMPENSATED[profile.id]));
    }
    s = bakeUntilComparison(s);
    expect(s.certified).toBe(true);
    const final = run(s, { type: 'goToGrandFinal' });
    expect(final.franchise?.stage).toBe('grandFinal');
  });

  it('the certification state round-trips through a save (coerceGameState)', () => {
    let s = run(wonState(), { type: 'enterFranchise' }, { type: 'openCardEditor' });
    s = bakeUntilComparison(s);
    s = run(s, { type: 'refineCards' });
    for (const profile of KITCHENS) {
      s = run(s, ...compensate(profile.id, COMPENSATED[profile.id]));
    }
    s = bakeUntilComparison(s);
    s = run(s, { type: 'goToGrandFinal' });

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
