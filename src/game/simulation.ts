/**
 * BenchBake — deterministic simulation core (M02).
 *
 * ONE pure module holding all game "physics". No React, Zustand, DOM or I/O
 * imports; no Math.random(); no Date.now(). Pure data in → pure data out, so
 * M03 (tasting map), M04/M05 (pacing, rounds) and Phase 2 (franchise kitchens)
 * can consume it unchanged.
 *
 * Science mapping (DESIGN.md — source of truth, instructor-only):
 *   chocolate      = catalyst (active)        | butter      = ionomer (wets, flows)
 *   eggs           = binder (holds, adheres)  | batter      = catalyst ink
 *   flour          = catalyst support (carbon)| spreading   = coating / printing
 *   heat + moisture through structure = mass transport
 *   dense wet batter sealing its own center = flooding
 *   edge vs center on the tray     = layer inhomogeneity
 *   Test / Service / Competition   = RDE / GDE / MEA
 * The GAME never shows chemistry words — comments come from CELL_COMMENTS only.
 * (M17 butter/eggs split: the paper's GDE ink literally has BOTH an ionomer
 * AND a binder, so the game has both knobs — eggs glue the crumb together,
 * butter wets it and lets it flow.)
 *
 * Design intent (DESIGN.md):
 *   - Fudgy-to-cakey spectrum: chocolate : flour : eggs : butter balance is the main knob.
 *   - Edge pieces bake faster than center pieces (position-dependent baking).
 *   - Dense batter + high heat → raw center / burnt surface; open batter → even doneness.
 *   - Low heat + wet batter + humid oven → soggy base (flooding analogy).
 *   - Spreading evenness scales cell-level noise (inhomogeneous spreading = noisy tray).
 *   - Test Oven: one idealized piece, full insight. Service Oven: realistic 3×3
 *     tray, peek (partial comments). Competition Kitchen: realistic 5×5 tray,
 *     no gauges (no comments). Humidity is a Competition-only knob.
 *
 * Everything tunable is a named, commented constant in the TUNABLES section.
 * Scores are 0–100 everywhere (OWNER DECISION, no 1–5 scale in the sim).
 */

/* ============================================================================
 * TYPES (public API)
 * ========================================================================== */

/** The three setups of a round (DESIGN.md "The three setups"). */
export type OvenKind = 'test' | 'service' | 'competition';

/** Batter parameters, each 0–100. */
export interface BatterParams {
  /** Chocolate — the active ingredient (catalyst). Flavor-carrying heart. */
  chocolate: number;
  /** Flour — structure builder (support). */
  flour: number;
  /**
   * Eggs — the binder (adhesion/structure). Holds the crumb together; too
   * few and the tray falls apart (M17 split: the paper's binder component).
   */
  eggs: number;
  /**
   * Butter — the ionomer / moisture (M17 split: the paper's ionomer
   * component). Wets the mix, carries richness, lets the batter flow; too
   * much feeds the soggy-base defect family.
   */
  butter: number;
  /** Spreading evenness — how uniformly the batter was spread (coating step). */
  evenness: number;
}

/** Oven settings, each 0–100. Meaningful for Service and Competition. */
export interface OvenSettings {
  heat: number;
  humidity: number;
  fan: number;
}

/** One full simulation request: pure data, serializable (save/resume friendly). */
export interface RunRequest {
  batter: BatterParams;
  settings: OvenSettings;
  oven: OvenKind;
  /**
   * Service-stress ("rush") level 0–100, Service Oven only. Crowding the oven
   * during a rush is the "Crowded Tray" setup (DESIGN.md failure states).
   */
  serviceStress?: number;
  /**
   * Explicit PRNG seed. If omitted, a seed is derived deterministically from
   * the other inputs (same inputs → same seed → same tray).
   */
  seed?: number;
}

/** One tray cell (grid size depends on the oven, row-major — see TRAY_SIZE_BY_OVEN). */
export interface TrayCell {
  row: number;
  col: number;
  /** 0–100, or null for cells that were not baked (Test Oven bakes one piece). */
  score: number | null;
  /** Diagnostic comment from the fixed vocabulary, or null if not baked. */
  comment: string | null;
  /**
   * Whether the player may READ this comment right now — comment visibility is
   * DATA returned by the oven model, never UI behavior:
   *   Test = fully revealed (glass door), Service = partially revealed (peek
   *   through the window), Competition = nothing revealed (no gauges, no window).
   */
  commentRevealed: boolean;
}

/** Per-tray summary data — enough for failure detection and M03 aggregation. */
export interface TrayDiagnostics {
  bakedCells: number;
  /** Mean over baked cells, or null if nothing was baked. */
  meanScore: number | null;
  /** Population standard deviation over baked cells (spread/unevenness), or null. */
  scoreSpread: number | null;
  lowestScore: number | null;
  highestScore: number | null;
  /** How many baked cells got each diagnostic comment. */
  commentCounts: Record<string, number>;
  /** Convenience counters used by the failure-state detectors. */
  rawCenterCount: number;
  burntEdgeCount: number;
  soggyBaseCount: number;
}

/** The result of one oven run: a tray plus summary data. Pure data. */
export interface Tray {
  oven: OvenKind;
  /** The seed actually used (derived or caller-supplied) — reproducibility handle. */
  seed: number;
  /** size² cells, row-major (row 0 col 0 first); size = TRAY_SIZE_BY_OVEN[oven]. */
  cells: TrayCell[];
  diagnostics: TrayDiagnostics;
}

/* ============================================================================
 * TUNABLES — every magic number lives here, commented. Tune in one place.
 * ========================================================================== */

/**
 * Tray edge length PER OVEN (owner order, "Service oven 3×3 + humidity
 * rebalance" session): the Service Kitchen bakes a 3×3 tray (9 tasting
 * positions), the Competition Kitchen keeps the large 5×5 tray (25), and the
 * Test Oven keeps its 5×5 display grid with the single idealized center piece
 * baked. With 9 positions each piece carries ~25/9 ≈ 2.8× the per-position
 * weight of a 25-position map — the Service-oven scoring was re-measured and
 * re-derived under this configuration (DECISIONS.md, same session).
 */
export const TRAY_SIZE_BY_OVEN: Record<OvenKind, number> = {
  test: 5,
  service: 3,
  competition: 5,
};

/** Tray edge length for one oven. */
export function traySize(oven: OvenKind): number {
  return TRAY_SIZE_BY_OVEN[oven];
}

/** Index of the middle ring for an oven's tray (center cell ring distance). */
export function centerRingOf(oven: OvenKind): number {
  return Math.floor(traySize(oven) / 2);
}

/** Edge length of a tray's grid, derived from its cell count (rendering/alignment). */
export function gridSizeOfTray(tray: Tray): number {
  return Math.round(Math.sqrt(tray.cells.length));
}

/**
 * The knobs each oven actually has (owner order: humidity is a feature of the
 * LARGE oven only). The Test Oven self-regulates (no dials), the Service Oven
 * has heat + fan, the Competition Kitchen keeps heat + humidity + fan.
 */
export const OVEN_KNOBS: Record<OvenKind, readonly (keyof OvenSettings)[]> = {
  test: [],
  service: ['heat', 'fan'],
  competition: ['heat', 'humidity', 'fan'],
} as const;

/**
 * Re-grid a tray onto a smaller square grid by CENTER-OUT SAMPLING: target
 * cell (r, c) reads the source cell at (floor((r+0.5)·n/m), floor((c+0.5)·n/m)).
 * For 5×5 → 3×3 that samples source rows/cols {0, 2, 4} — corner↔corner,
 * edge↔edge, center↔center — so a big-oven tray and a Service-era 3×3 tray
 * compare PIECE BY POSITION on the shared grid (Phase 2 compares the 5×5
 * official tray with the 3×3 kitchen trays this way). Sampling (not
 * averaging) keeps the source tray's full noise — the fragile-recipe floor
 * must not be smoothed away by the alignment. Returns row-major scores
 * (null when the sampled cell was not baked).
 */
export function trayScoresOnGrid(tray: Tray, size: number): (number | null)[] {
  const n = gridSizeOfTray(tray);
  if (n === size || size > n || size <= 0) return tray.cells.map((c) => c.score); // never upsample
  const out: (number | null)[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const sr = Math.floor(((r + 0.5) * n) / size);
      const sc = Math.floor(((c + 0.5) * n) / size);
      out.push(tray.cells[sr * n + sc]?.score ?? null);
    }
  }
  return out;
}

/**
 * The ideal brownie recipe on the 0–100 scales: a balanced fudgy-cakey mix
 * (DESIGN.md "fudgy-to-cakey spectrum"). Deviation from this blend costs score.
 *
 * M17 split: the ideal eggs/butter pair IS the old ideal binder 25 split by
 * the save-migration rule (butter = round(25/2) = 13, eggs = 25 − 13 = 12),
 * so the old optimum neighborhood stays exactly reachable (M17 tuning gate 1;
 * verified by the certification sweep — see DECISIONS.md).
 */
export const IDEAL_RECIPE = { chocolate: 40, flour: 35, eggs: 12, butter: 13 } as const;
/**
 * Recipe deviation (mean absolute deviation of the FOUR mix ratios from
 * IDEAL_RECIPE) that maps the recipe-quality part of the score to 0.
 * Retuned 60 → 45 at the M17 split: a fourth knob divides the same absolute
 * deviation by 4 instead of 3, which inflated every mix's score; 45 keeps
 * the M05 difficulty landscape (untuned mixes stay below the win bar even
 * with grid-best oven dials — verified by the M17 tuning sweep). A terrible
 * recipe still clamps at 0 from the recipe term alone; the other score
 * pieces keep a worst tray above a flat zero.
 */
export const RECIPE_TOLERANCE = 45;

/** Doneness level (0–100) at which a cell is perfectly baked. */
export const DONENESS_IDEAL = 58;

/**
 * Heat → doneness gain: heat 100 alone drives doneness to 100.
 * Fan and humidity nudge it: fan helps even baking, humidity delays it.
 */
export const HEAT_TO_DONENESS = 1.0;
export const FAN_TO_DONENESS = 0.15;
export const HUMIDITY_TO_DONENESS = 0.25;

/**
 * Edge cells bake faster (DESIGN.md: crisp edges, gooey centers). The edge →
 * center doneness GAP is a fixed maximum (18 points) on EVERY tray size, so
 * the position effect is identical per ring depth: a 5×5 tray steps 9 per
 * ring (18 / 2 rings), the 3×3 Service tray puts the whole 18 on its single
 * edge ring. Size-invariant by construction — that is what lets a 5×5 tray
 * and a 3×3 tray speak the same per-piece language in Phase 2 comparisons
 * ("Service oven 3×3" rebalance). 5×5/Competition behavior is unchanged.
 */
export const EDGE_HEAT_BONUS_MAX = 18;

/**
 * Dense batter (lots of chocolate + flour) blocks heat: the interior lags the
 * surface. FAN relieves part of the lag (air movement pushes heat inside —
 * the "open structure breathes" lesson); the surface runs slightly ahead.
 */
export const DENSITY_LAG_BASE = 26; // max interior lag for a fully dense batter
export const FAN_LAG_RELIEF = 14; // how much fan (0–100) subtracts from the lag
export const DENSITY_SURFACE_LEAD = 10; // surface bakes this much ahead on a dense batter
/** Chocolate vs flour weight inside "density" (both are heavy; flour slightly more). */
export const FLOUR_DENSITY_WEIGHT = 0.55;
export const CHOCOLATE_DENSITY_WEIGHT = 0.45;

/** Penalty scaling for doneness defects (per point of deviation, capped). */
export const RAW_PENALTY_SCALE = 1.5; // under-baked interior (raw center)
export const RAW_PENALTY_CAP = 55;
export const BURN_PENALTY_SCALE = 1.1; // over-baked surface
export const BURN_PENALTY_CAP = 60;
export const SOGGY_PENALTY_SCALE = 0.8; // wet + humid + under-baked (flooding)
/** Wet-butter share and humidity that feed the soggy-base defect (M17: the
 *  wet share is BUTTER alone — eggs glue, they do not wet; the old combined
 *  binder knob split its soggy pressure onto butter, so the ideal mix's wet
 *  share drops from 0.25 to 0.13 and only butter-heavy mixes flood). The
 *  humidity term only ever sees the Competition Kitchen's steam knob — for
 *  every other oven the effective humidity is 0 (see runSimulation). */
export const SOGGY_HUMIDITY_FLOOR = 0.4;
export const SOGGY_SHORT_CAP = 25; // soggy risk stops growing once clearly raw

/**
 * M17 split — the eggs/butter response shapes (the milestone's tuning job):
 *
 *   Eggs = the BINDer (adhesion/structure). The glue a crumb needs is its
 *   dry structure; the glue supplied is the egg share. Below the ideal egg
 *   share the tray progressively falls apart — a penalty that does NOT care
 *   about doneness (a perfectly baked, egg-starved tray still collapses when
 *   cut), unlike soggy which needs an under-baked, humid oven. Butter cannot
 *   substitute: it wets and flows but does not glue (the paper's point —
 *   the GDE ink needs BOTH an ionomer and a binder).
 */
export const CRUMBLE_PENALTY_MAX = 25; // penalty at eggs = 0 (scaled by the glue deficit)

/**
 * Butter = the ionomer / moisture (flow): a buttery batter flows and lets
 * heat move, easing the dense-batter interior lag (per point of butter).
 * Small on purpose — flow is a secondary benefit; the soggy risk above is
 * butter's real cost.
 */
export const BUTTER_FLOW_RELIEF = 0.2;

/**
 * Cell noise: uneven spreading produces tray-level randomness. Noise amplitude
 * scales with (1 − evenness), then with the oven's noise multiplier and
 * service stress. Evenness 100 → no noise at all (fully reproducible tray).
 */
export const NOISE_AMPLITUDE = 30;
/** Oven noise multipliers: Test is idealized (none), Competition has hot spots. */
export const NOISE_MULTIPLIER: Record<OvenKind, number> = {
  test: 0,
  service: 1.0,
  competition: 1.3,
};

/**
 * Humidity is a LARGE-oven-only feature (owner order, "Service oven 3×3 +
 * humidity rebalance" session): only the Competition Kitchen has a steam
 * knob (OVEN_KNOBS), and runSimulation zeroes the effective humidity for every
 * other oven, so Service/Test trays — and their seeds — never depend on it.
 */

/** Service-stress ("Crowded Tray") effects: a rush cranks heat and unevenness. */
export const STRESS_HEAT_BOOST = 12; // rushed bakers run the oven hotter
export const STRESS_NOISE_FACTOR = 1.0; // rushed spreading doubles worst-case noise

/** Comment-reveal rates (data only): how much of the tray the player may read. */
export const TEST_COMMENT_REVEAL_RATE = 1.0; // glass door: full insight
export const SERVICE_COMMENT_REVEAL_RATE = 0.6; // peek through the window: partial
export const COMPETITION_COMMENT_REVEAL_RATE = 0.0; // no gauges, no window

/**
 * Comment thresholds (in doneness-deviation points) for the fixed vocabulary.
 * Checked top-to-bottom per cell; first match wins.
 */
export const RAW_CENTER_COMMENT_MIN = 15; // clearly raw interior
export const GOOEY_COMMENT_MIN = 6; // slightly under
export const BURNT_COMMENT_MIN = 12; // clearly over
export const CRISP_COMMENT_MIN = 6; // slightly over
export const SOGGY_COMMENT_MIN = 5; // soggy penalty noticeable
export const FALLS_APART_COMMENT_MIN = 8; // crumble penalty noticeable (egg-starved tray)
export const OFF_BALANCE_COMMENT_MAX = 50; // recipe itself is poor (Test Oven case)

/**
 * Fixed comment vocabulary — short, characterful, diagnostic, plain English,
 * NO chemistry terms (AGENT.md language rules). Comments are chosen from this
 * object only, so the tasting map stays a stable shared language for Phase 2.
 */
export const CELL_COMMENTS = {
  rawCenter: 'raw center',
  burntEdge: 'burnt edge',
  dryCrumb: 'dry crumb',
  soggyBase: 'soggy base',
  fallsApart: 'falls apart',
  gooeyMiddle: 'gooey middle',
  crispEdge: 'crisp edge',
  fudgyJustRight: 'fudgy just right',
  cakeyJustRight: 'cakey just right',
  evenCrumb: 'even crumb',
  perfectBite: 'perfect bite',
  offBalance: 'off-balance crumb',
} as const;

/**
 * PACING BUDGET (one named constant): oven time costs as RATIOS within one
 * round — Test : Service : Competition = 1 : 3 : 10 (owner decision,
 * 2026-11-29 feedback pass: one round must fit 30× Test, 10× Service and 3×
 * Competition; overrides the old ≈1:3:7). No absolute minutes here; the
 * store multiplies by ROUND_UNIT_SECONDS. ROUND_BUDGET is the round in
 * ratio units: 30 = exactly 30/10/3 runs.
 */
export const ROUND_TIME_RATIO = { test: 1, service: 3, competition: 10 } as const;
export const ROUND_BUDGET = 30; // 30× test = 10× service = 3× competition

/**
 * Failure-state thresholds (DESIGN.md "Deliberate failure states"). The
 * detectors below turn tray diagnostics + oven usage into the three named
 * failure states; round logic (M05) decides what to do with them.
 */
export const FAILURE_THRESHOLDS = {
  /** "Test Oven Champion": miniature is near-perfect... */
  TEST_CHAMPION_TEST_MEAN: 85,
  /** ...but the same recipe collapses in the Competition Kitchen. */
  TEST_CHAMPION_COMPETITION_MEAN: 55,
  TEST_CHAMPION_COMPETITION_RAW_CELLS: 6,
  /** "Crowded Tray": rushed, untuned Service Oven run → raw, uneven tray. */
  CROWDED_TRAY_STRESS: 60,
  CROWDED_TRAY_RAW_CELLS: 5,
  CROWDED_TRAY_MEAN_MAX: 60,
  /** "Competition Gambler": big-oven runs eat ≥ this share of the round budget... */
  COMPETITION_GAMBLER_TIME_SHARE: 0.6,
  /**
   * ...and the round ended with ≥ this share of the budget actually spent.
   * 0.6, not 1.0: under the M04 up-front-cost economy a diagnostic-free round
   * tops out at 7 of 11 units (one Competition run), so demanding a fully
   * spent budget would make the failure unreachable. The caller only
   * evaluates the detector once the round HAS ended (M05 round logic).
   */
  COMPETITION_GAMBLER_SPENT_SHARE: 0.6,
  /** ...and nothing diagnosable (Test/Service) was learned. */
  COMPETITION_GAMBLER_MIN_DIAGNOSTIC_RUNS: 1,
} as const;

/* ============================================================================
 * SEEDED PRNG + SEED DERIVATION
 * ========================================================================== */

/**
 * mulberry32 — tiny, fast, well-known seeded PRNG. Returns a function that
 * yields floats in [0, 1). The ONLY randomness source in this module.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministic seed from run inputs (FNV-1a over a canonical string).
 * Same inputs → same seed, even when the caller passes no explicit seed, so
 * "just run it again" always reproduces the tray.
 */
export function deriveSeed(
  batter: BatterParams,
  settings: OvenSettings,
  oven: OvenKind,
  serviceStress: number,
): number {
  const canonical = [
    oven,
    batter.chocolate,
    batter.flour,
    batter.eggs,
    batter.butter,
    batter.evenness,
    settings.heat,
    settings.humidity,
    settings.fan,
    serviceStress,
  ].join('|');
  let hash = 0x811c9dc5; // FNV-1a 32-bit offset basis
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193); // FNV-1a 32-bit prime
  }
  return hash >>> 0;
}

/* ============================================================================
 * SMALL HELPERS
 * ========================================================================== */

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalize0to100(value: number, name: string): number {
  if (!Number.isFinite(value)) {
    throw new Error(`simulation: ${name} must be a finite number`);
  }
  return clamp(value, 0, 100);
}

/** Ring distance from the tray edge: 0 = outer edge ring, max = center. */
function ringDistance(row: number, col: number, size: number): number {
  return Math.min(row, col, size - 1 - row, size - 1 - col);
}

function isEdgeCell(row: number, col: number, size: number): boolean {
  return ringDistance(row, col, size) === 0;
}

/** Population standard deviation of an array of numbers. */
function stddev(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const variance =
    values.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) / values.length;
  return Math.sqrt(variance);
}

/* ============================================================================
 * SCORING PIECES
 * ========================================================================== */

/**
 * Recipe quality 0–100: how close the batter is to the ideal fudgy-cakey
 * blend (IDEAL_RECIPE). Same ingredients, different balance — the main knob.
 * M17: the mean runs over the FOUR mix knobs (chocolate, flour, eggs, butter).
 */
export function recipeScore(batter: BatterParams): number {
  const deviation =
    (Math.abs(batter.chocolate - IDEAL_RECIPE.chocolate) +
      Math.abs(batter.flour - IDEAL_RECIPE.flour) +
      Math.abs(batter.eggs - IDEAL_RECIPE.eggs) +
      Math.abs(batter.butter - IDEAL_RECIPE.butter)) /
    4;
  return clamp(100 * (1 - deviation / RECIPE_TOLERANCE), 0, 100);
}

/**
 * Crumble penalty 0–CRUMBLE_PENALTY_MAX (M17): how much of the tray's
 * structure is missing its glue. Scales with the egg deficit below the ideal
 * share — the "falls apart" defect family (eggs = the binder). Butter is
 * deliberately absent here: it wets, it does not glue.
 */
export function crumblePenalty(batter: BatterParams): number {
  const deficit = Math.max(0, IDEAL_RECIPE.eggs - batter.eggs) / IDEAL_RECIPE.eggs;
  return deficit * CRUMBLE_PENALTY_MAX;
}

/**
 * How dense/heavy the batter is, 0–1 (chocolate + flour are the heavy parts;
 * butter's flow eases the load a little — M17, "the ionomer wets and lets
 * the ink flow").
 */
function batterDensity(batter: BatterParams): number {
  const solidLoad =
    batter.flour * FLOUR_DENSITY_WEIGHT +
    batter.chocolate * CHOCOLATE_DENSITY_WEIGHT -
    batter.butter * BUTTER_FLOW_RELIEF;
  return clamp(solidLoad / 100, 0, 1);
}

/**
 * Surface doneness at one cell before density effects: oven heat/fan/humidity,
 * the edge bonus (edges bake faster) and service-stress heat.
 * `settings.humidity` is the EFFECTIVE humidity: the humidity knob exists only
 * on the Competition Kitchen (owner order) — every other oven bakes with dry
 * air (humidity 0), so a stray humidity value can never change a Service tray.
 */
function baseDoneness(
  settings: OvenSettings,
  row: number,
  col: number,
  stress: number,
  size: number,
  centerRing: number,
): number {
  const edgeBonus =
    centerRing > 0
      ? ((centerRing - ringDistance(row, col, size)) / centerRing) * EDGE_HEAT_BONUS_MAX
      : 0;
  const stressHeat = (stress / 100) * STRESS_HEAT_BOOST;
  return (
    settings.heat * HEAT_TO_DONENESS +
    settings.fan * FAN_TO_DONENESS -
    settings.humidity * HUMIDITY_TO_DONENESS +
    edgeBonus +
    stressHeat
  );
}

/** One deviation sample from the PRNG, symmetric around 0, in [-1, 1). */
function noiseSample(next: () => number): number {
  return next() * 2 - 1;
}

/* ============================================================================
 * CORE: one oven run → one tray
 * ========================================================================== */

/**
 * The settings an oven actually bakes with: humidity applies to the
 * Competition Kitchen only (owner order — the steam knob exists nowhere else),
 * so every other oven's effective humidity is 0. Used for the doneness model
 * AND the derived seed, so an inert humidity value can never move a Service
 * tray or its seed.
 */
export function effectiveOvenSettings(oven: OvenKind, settings: OvenSettings): OvenSettings {
  return {
    heat: settings.heat,
    humidity: oven === 'competition' ? settings.humidity : 0,
    fan: settings.fan,
  };
}

/**
 * Run one oven. Pure: same request (+seed) → byte-identical tray, always.
 * Returns the oven-sized tray (TRAY_SIZE_BY_OVEN) with scores, comments and
 * comment visibility, plus diagnostics for the failure-state detectors.
 *
 * Owner order ("Service oven 3×3 + humidity rebalance"):
 *   - the Service Oven's tray is 3×3 (9 positions); Competition stays 5×5;
 *   - humidity is a Competition-Kitchen-only feature: for every other oven
 *     the effective humidity is 0 (the Service dial set has no steam knob),
 *     so no stray humidity value can move a Service/Test tray or its seed.
 */
export function runSimulation(request: RunRequest): Tray {
  const oven = request.oven;
  const size = traySize(oven);
  const centerRing = centerRingOf(oven);
  const batter: BatterParams = {
    chocolate: normalize0to100(request.batter.chocolate, 'batter.chocolate'),
    flour: normalize0to100(request.batter.flour, 'batter.flour'),
    eggs: normalize0to100(request.batter.eggs, 'batter.eggs'),
    butter: normalize0to100(request.batter.butter, 'batter.butter'),
    evenness: normalize0to100(request.batter.evenness, 'batter.evenness'),
  };
  // Effective settings: humidity applies to the Competition Kitchen only.
  const settings: OvenSettings = effectiveOvenSettings(oven, {
    heat: normalize0to100(request.settings.heat, 'settings.heat'),
    humidity: normalize0to100(request.settings.humidity, 'settings.humidity'),
    fan: normalize0to100(request.settings.fan, 'settings.fan'),
  });
  const stress =
    oven === 'service'
      ? normalize0to100(request.serviceStress ?? 0, 'serviceStress')
      : 0; // stress is a Service-Oven concept ("rush"); other ovens ignore it

  const seed =
    request.seed !== undefined
      ? Math.floor(request.seed) >>> 0
      : deriveSeed(batter, settings, oven, stress);
  const next = mulberry32(seed);

  const recipe = recipeScore(batter);
  const density = batterDensity(batter);
  // Interior heat lag for a dense batter; fan pushes heat inside (relief).
  const lag = density * (DENSITY_LAG_BASE - (settings.fan / 100) * FAN_LAG_RELIEF);
  const surfaceLead = density * DENSITY_SURFACE_LEAD;
  // Noise amplitude for this run: uneven spreading × oven character × stress.
  const noiseAmp =
    (1 - batter.evenness / 100) *
    NOISE_AMPLITUDE *
    NOISE_MULTIPLIER[oven] *
    (1 + (stress / 100) * STRESS_NOISE_FACTOR);

  const cells: TrayCell[] = [];
  const scores: number[] = [];
  const commentCounts: Record<string, number> = {};
  let rawCenterCount = 0;
  let burntEdgeCount = 0;
  let soggyBaseCount = 0;

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      // --- Test Oven idealization: ONE piece, the center cell, baked ideally.
      // (DESIGN.md: "One idealized piece, near-instant, full insight". The
      // precision oven self-regulates — settings are ignored, no edge effects,
      // no noise. Other ramekin slots stay empty: score/comment = null.)
      if (oven === 'test' && !(row === centerRing && col === centerRing)) {
        cells.push({ row, col, score: null, comment: null, commentRevealed: false });
        continue;
      }

      let score: number;
      let comment: string;

      if (oven === 'test') {
        // Idealized center piece: pure recipe quality, perfect doneness.
        score = clamp(recipe, 0, 100);
        comment =
          recipe < OFF_BALANCE_COMMENT_MAX
            ? CELL_COMMENTS.offBalance
            : goodComment(batter, row, col);
      } else {
        // --- Realistic ovens (Service 3×3, Competition 5×5) ----------------
        const doneness = baseDoneness(settings, row, col, stress, size, centerRing);
        const interiorShort = Math.max(0, DONENESS_IDEAL - (doneness - lag)); // under-baked interior
        const surfaceOver = Math.max(0, doneness + surfaceLead - DONENESS_IDEAL); // over-baked surface
        // Soggy base: BUTTER (the ionomer/moisture) + humid oven + under-baked
        // (flooding analogy — M17: the wet share is butter alone).
        const soggy =
          interiorShort > 0
            ? (batter.butter / 100) *
              (SOGGY_HUMIDITY_FLOOR + settings.humidity / 100) *
              Math.min(interiorShort, SOGGY_SHORT_CAP) *
              SOGGY_PENALTY_SCALE
            : 0;
        // Falls apart: egg-starved glue (M17) — doneness-independent.
        const crumble = crumblePenalty(batter);

        const noise = noiseSample(next) * noiseAmp;

        score = clamp(
          recipe -
            Math.min(interiorShort * RAW_PENALTY_SCALE, RAW_PENALTY_CAP) -
            Math.min(surfaceOver * BURN_PENALTY_SCALE, BURN_PENALTY_CAP) -
            soggy -
            crumble -
            noise,
          0,
          100,
        );
        comment = realisticComment(
          batter,
          row,
          col,
          size,
          interiorShort,
          surfaceOver,
          soggy,
          crumble,
        );
        if (comment === CELL_COMMENTS.rawCenter) rawCenterCount++;
        if (comment === CELL_COMMENTS.burntEdge) burntEdgeCount++;
        if (comment === CELL_COMMENTS.soggyBase) soggyBaseCount++;
      }

      scores.push(score);
      commentCounts[comment] = (commentCounts[comment] ?? 0) + 1;

      // Comment visibility is pure data, decided by the oven model:
      const revealRate =
        oven === 'test'
          ? TEST_COMMENT_REVEAL_RATE
          : oven === 'service'
            ? SERVICE_COMMENT_REVEAL_RATE
            : COMPETITION_COMMENT_REVEAL_RATE;
      cells.push({
        row,
        col,
        score,
        comment,
        commentRevealed: next() < revealRate,
      });
    }
  }

  const baked = scores.length;
  const diagnostics: TrayDiagnostics = {
    bakedCells: baked,
    meanScore: baked > 0 ? scores.reduce((s, v) => s + v, 0) / baked : null,
    scoreSpread: baked > 0 ? stddev(scores) : null,
    lowestScore: baked > 0 ? Math.min(...scores) : null,
    highestScore: baked > 0 ? Math.max(...scores) : null,
    commentCounts,
    rawCenterCount,
    burntEdgeCount,
    soggyBaseCount,
  };

  return { oven, seed, cells, diagnostics };
}

/** Comment for a well-baked cell — reflects the fudgy-vs-cakey lean. */
function goodComment(batter: BatterParams, row: number, col: number): string {
  const lean = batter.chocolate - batter.flour; // >0 fudgy, <0 cakey
  if (lean > 8) return CELL_COMMENTS.fudgyJustRight;
  if (lean < -8) return CELL_COMMENTS.cakeyJustRight;
  // Balanced recipe: alternate two lines deterministically by cell position.
  return (row + col) % 2 === 0 ? CELL_COMMENTS.evenCrumb : CELL_COMMENTS.perfectBite;
}

/**
 * Comment for a realistic oven cell. Thresholds checked in order of severity —
 * first match wins, so the most diagnostic problem is always the one reported.
 * M17: "falls apart" (egg-starved glue) slots in after the soggy base so the
 * existing soggy reporting keeps its priority on a wet AND crumbly tray.
 */
function realisticComment(
  batter: BatterParams,
  row: number,
  col: number,
  size: number,
  interiorShort: number,
  surfaceOver: number,
  soggy: number,
  crumble: number,
): string {
  if (interiorShort >= RAW_CENTER_COMMENT_MIN) return CELL_COMMENTS.rawCenter;
  if (surfaceOver >= BURNT_COMMENT_MIN) {
    return isEdgeCell(row, col, size) ? CELL_COMMENTS.burntEdge : CELL_COMMENTS.dryCrumb;
  }
  if (soggy >= SOGGY_COMMENT_MIN) return CELL_COMMENTS.soggyBase;
  if (crumble >= FALLS_APART_COMMENT_MIN) return CELL_COMMENTS.fallsApart;
  if (interiorShort >= GOOEY_COMMENT_MIN) return CELL_COMMENTS.gooeyMiddle;
  if (surfaceOver >= CRISP_COMMENT_MIN) return CELL_COMMENTS.crispEdge;
  return goodComment(batter, row, col);
}

/* ============================================================================
 * TIME COSTS (pacing budget — ratios only, no absolute minutes)
 * ========================================================================== */

/** Time cost of one oven run, in round-budget ratio units (1 / 3 / 7). */
export function ovenTimeCost(oven: OvenKind): number {
  return ROUND_TIME_RATIO[oven];
}

/** Time left in the round after `spentUnits`, clamped at 0 (ratio units). */
export function timeLeft(spentUnits: number): number {
  return Math.max(0, ROUND_BUDGET - spentUnits);
}

/** Whether one more run of `oven` still fits into the remaining round budget. */
export function canAfford(oven: OvenKind, spentUnits: number): boolean {
  return spentUnits + ovenTimeCost(oven) <= ROUND_BUDGET;
}

/* ============================================================================
 * FAILURE-STATE DETECTORS (pure data in → boolean out; round logic decides)
 * ========================================================================== */

/**
 * "Test Oven Champion" — perfect miniature pieces, skipped to the Competition
 * Kitchen, tray collapsed (DESIGN.md). True when the Test Oven piece is
 * near-perfect AND the same recipe's Competition tray is a disaster.
 */
export function detectTestOvenChampion(testTray: Tray, competitionTray: Tray): boolean {
  const t = testTray.diagnostics;
  const c = competitionTray.diagnostics;
  if (t.meanScore === null || c.meanScore === null) return false;
  if (t.meanScore < FAILURE_THRESHOLDS.TEST_CHAMPION_TEST_MEAN) return false;
  return (
    c.meanScore <= FAILURE_THRESHOLDS.TEST_CHAMPION_COMPETITION_MEAN ||
    c.rawCenterCount >= FAILURE_THRESHOLDS.TEST_CHAMPION_COMPETITION_RAW_CELLS
  );
}

/**
 * "Crowded Tray" — crammed the Service Oven during a rush without tuning:
 * stressed run, many raw centers, uneven and weak tray.
 */
export function detectCrowdedTray(request: RunRequest, serviceTray: Tray): boolean {
  const th = FAILURE_THRESHOLDS;
  const d = serviceTray.diagnostics;
  if (serviceTray.oven !== 'service') return false;
  if ((request.serviceStress ?? 0) < th.CROWDED_TRAY_STRESS) return false;
  if (d.rawCenterCount < th.CROWDED_TRAY_RAW_CELLS) return false;
  if (d.meanScore === null || d.meanScore > th.CROWDED_TRAY_MEAN_MAX) return false;
  return true;
}

/**
 * "Competition Gambler" — burned the round's time on big-oven runs without a
 * single diagnosable Test/Service run (no window, no gauges, no learning).
 * `ovenRunCounts` = runs per oven within the round; time math uses the ratio
 * budget only (absolute minutes are M04/M05 territory). Call this at ROUND
 * END only: "spent share" presumes the round is over (M05 round logic).
 */
export function detectCompetitionGambler(
  ovenRunCounts: Partial<Record<OvenKind, number>>,
): boolean {
  const th = FAILURE_THRESHOLDS;
  const competitionUnits = (ovenRunCounts.competition ?? 0) * ovenTimeCost('competition');
  const totalUnits = Object.entries(ovenRunCounts).reduce(
    (sum, [oven, count]) => sum + (count ?? 0) * ovenTimeCost(oven as OvenKind),
    0,
  );
  const diagnosticRuns =
    (ovenRunCounts.test ?? 0) + (ovenRunCounts.service ?? 0);
  const spentOut = totalUnits >= ROUND_BUDGET * th.COMPETITION_GAMBLER_SPENT_SHARE;
  const competitionDominated =
    competitionUnits >= ROUND_BUDGET * th.COMPETITION_GAMBLER_TIME_SHARE;
  const learnedNothing = diagnosticRuns < th.COMPETITION_GAMBLER_MIN_DIAGNOSTIC_RUNS;
  return spentOut && competitionDominated && learnedNothing;
}
