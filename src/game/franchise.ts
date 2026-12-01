/**
 * BenchBake — Phase 2: The Franchise (M08).
 *
 * Pure data + pure functions, no React/DOM imports (canvas-react rule): the
 * four franchise kitchen profiles, the instruction-card model, and the
 * transform that turns (profile × card × recipe card) into a RunRequest.
 *
 * DESIGN.md / PHASE2.md are the source of truth:
 *   - The player does NOT control the kitchens. The player writes
 *     instruction cards; each kitchen bakes with its own equipment and its
 *     silent habit quirks.
 *   - "Profiles extend the simulation; formulas unchanged" (M08 scope): a
 *     kitchen never changes how the simulation computes — it only transforms
 *     the INPUTS (effective oven settings, batter, spreading evenness, seed)
 *     and reads the returned tray. Same input → same tray still holds.
 *   - The tasting map is the shared comparison language: kitchens' trays are
 *     ordinary Tray values rendered by the one shared TastingMap.
 *
 * The core tension (PHASE2.md "What makes an instruction card good"):
 *   - Under-constrained cards leave freedoms open → kitchens fall back to
 *     their silent habits → divergent maps.
 *   - Over-constrained cards pin everything → slower kitchen bakes (a time
 *     cost, visible per kitchen).
 *   - Transferable wording: the card speaks in oven settings any oven can
 *     follow, never in "my oven's knob at 3" — the sliders are the card.
 *
 * Determinism: kitchen seeds are derived FNV-1a style from a canonical
 * string (kitchen identity + iteration + card + recipe card), then passed to
 * runSimulation as an explicit seed — same situation → byte-identical trays,
 * so save/resume and e2e replays stay honest.
 */

import {
  runSimulation,
  type BatterParams,
  type OvenSettings,
  type RunRequest,
  type Tray,
} from './simulation';
import type { DriftEpisodeProgress } from './driftEpisodes';

/* ============================================================================
 * TUNABLES
 * ========================================================================== */

/**
 * Franchise time economy, in ROUND_UNIT_SECONDS units (the same unit the
 * Phase 1 round clock uses, so the ?turbo=N flag scales these too and the
 * pacing measurement stays comparable):
 *   - Every kitchen's bake costs KITCHEN_BASE_BAKE_UNITS plus one unit per
 *     EXACT instruction on its card (over-constraining slows kitchens down).
 *   - Kitchens bake in PARALLEL: the iteration's wall time is the slowest
 *     kitchen, not the sum (a franchise sends all four cards at once).
 */
export const KITCHEN_BASE_BAKE_UNITS = 2; // 20s at normal speed
export const EXACT_STEP_COST_UNITS = 1; // per exact instruction, per kitchen

/** How many card/compare iterations the franchise season allows (hard owner
 * pacing constraint, ROADMAP.md: up to 3 instruction-card iterations inside
 * the ≈6–7 min certification loop). After the third comparison the kitchens
 * have no more season time.
 */
export const MAX_CARD_ITERATIONS = 3;

/* ============================================================================
 * TYPES
 * ========================================================================== */

/** The four franchise kitchens, by id (stable, serializable). */
export type KitchenId = 'corner' | 'butter' | 'mill' | 'sunny';

/**
 * One instruction card for one kitchen — the protocol (PHASE2.md core loop
 * step 2). Structured choices only, no free text: every ambiguity would
 * become a bug that produces different trays.
 */
export interface InstructionCard {
  /**
   * The oven settings to use, transferable ("fan on, mid heat"). null =
   * freedom allowed: "bake as you always bake" — the kitchen falls back to
   * its own silent oven habits.
   */
  ovenSettings: OvenSettings | null;
  /** true = "follow the recipe card's mix exactly"; false = their mixing habit. */
  mixExact: boolean;
  /** true = "spread as level as the card's tray"; false = their spreading habit. */
  spreadExact: boolean;
}

/**
 * One franchise kitchen's profile: pure data, distinct per PHASE2.md
 * "different equipment + different habits". Equipment biases apply ALWAYS
 * (equipment cannot be instructed away — only transferable settings can work
 * with them); habits apply ONLY where the card leaves a freedom.
 */
export interface KitchenProfile {
  id: KitchenId;
  /** Display name. */
  name: string;
  /** Characterful emoji for the panel heading. */
  emoji: string;
  /**
   * Equipment: permanent offsets this kitchen's oven adds to whatever the
   * card says (hot spots, tight doors, airy modern fans...).
   */
  equipmentBias: OvenSettings;
  /**
   * Silent habits — what they do when the card allows the freedom:
   * their own oven settings, their batter drift ("a bit more flour, as
   * always") and their spreading evenness.
   */
  habitSettings: OvenSettings;
  habitBatterDrift: Partial<BatterParams>;
  habitEvenness: number;
  /**
   * Staff voice: one always-there house line (hints at the habit without
   * numbers — silent drift), plus lines for the dominant tray outcomes.
   * No science terms, in their own voice (M08 acceptance).
   */
  houseLine: string;
  voice: KitchenVoice;
  /**
   * M10 drift episodes: a silent drift the EPISODES flip on for one bake.
   * Pure data; certification iterations never set it, so their trays are
   * byte-identical to a profile without the field (the fragile-recipe
   * guarantees ride on those trays and must not move). The drift is applied
   * AFTER the card logic in effectiveBatter/effectiveSettings — a kitchen
   * whose thermostat or trays have changed produces a drifted tray even when
   * the instruction card pins everything (that is the point: silent drift
   * defeats a pinned card, and the episodes teach how to catch it).
   */
  episodeDrift?: EpisodeDrift;
}

/**
 * M10: one episode's drift, as OFFSETS on the effective inputs (additive,
 * clamped). Settings drift = the oven's dial truth bending (thermostat);
 * batter drift = the mix/prep silently changing (evenness = prep/coating).
 */
export interface EpisodeDrift {
  settings?: Partial<OvenSettings>;
  batter?: Partial<BatterParams>;
}

/** Staff comment lines per dominant tray outcome (plain-English keys). */
export interface KitchenVoice {
  raw: string;
  burnt: string;
  soggy: string;
  /** M17: the tray fell apart — egg-starved glue (crumble defect family). */
  crumbly: string;
  gooey: string;
  crisp: string;
  good: string;
  offBalance: string;
}

/** One kitchen's result within an iteration. Pure serializable data. */
export interface FranchiseRun {
  kitchen: KitchenId;
  /** Cosmetic countdown while the kitchen bakes (seconds). */
  secondsLeft: number;
  /** Full cost in seconds, deducted when the cards were sent. */
  durationSeconds: number;
  /** The tray that came back (null while still baking). */
  tray: Tray | null;
  /** The kitchen's staff comments, ready for CommentCards. */
  comments: string[];
}

/** One completed card/compare iteration. */
export interface FranchiseIteration {
  /** 1-based. */
  index: number;
  cards: Record<KitchenId, InstructionCard>;
  runs: Record<KitchenId, FranchiseRun>;
  /** Wall time this iteration cost (slowest kitchen, in seconds). */
  wallSeconds: number;
  /**
   * The comparison's two scores (M09), computed from the maps only
   * (certification.ts). Optional for save compatibility: iterations filed
   * by M08 saves predate scoring and carry no scores.
   */
  reproducibility?: number;
  fidelity?: number;
}

/** The whole Phase 2 state — pure, serializable (save/resume friendly). */
export interface FranchiseState {
  /**
   * 'episode' (M10) interposes one of the two "Find the drift" episodes
   * where the player leaves a comparison (or before the grand final);
   * 'grandFinal' (M09) ends the season: reachable only once certified AND
   * both drift episodes heard, it concludes Phase 2 with the certification
   * stamp and the recipe's franchise story.
   */
  stage: 'handover' | 'cardEditor' | 'baking' | 'comparison' | 'episode' | 'grandFinal';
  /** 1-based iteration the player is on (1..MAX_CARD_ITERATIONS). */
  iteration: number;
  /** The draft cards being edited for the current iteration. */
  cards: Record<KitchenId, InstructionCard>;
  /** The current iteration's runs (empty until cards are sent). */
  runs: Partial<Record<KitchenId, FranchiseRun>>;
  /** Completed iterations, in order — the compare history. */
  results: FranchiseIteration[];
  /** Cumulative franchise time spent (seconds) across all iterations. */
  timeSpentSeconds: number;
  /**
   * The Phase 1 artifacts carried over (DESIGN.md transition): the winning
   * official tray, the winning batter (the recipe card's ratios + spreading)
   * and the winning oven settings.
   */
  playerTray: Tray;
  playerBatter: BatterParams;
  playerSettings: OvenSettings;
  /**
   * M10 drift-episode progress: which cases are solved (their best-practice
   * rules), which were skipped, and the episode currently interposed.
   */
  episode: DriftEpisodeProgress;
}

/* ============================================================================
 * THE FOUR KITCHENS (profiles extend the simulation — input transforms only)
 * ========================================================================== */

/**
 * The four franchise bakeries. Distinct equipment + silent habits (PHASE2.md
 * premise). The habit lines hint at each quirk in the kitchen's own voice —
 * never a number, never a science term.
 */
export const KITCHENS: KitchenProfile[] = [
  {
    id: 'corner',
    name: 'The Corner Crumb',
    emoji: '🧼',
    // the tidy reference kitchen (humidity fields are 0: steam is a
    // Competition-only knob since the Service-oven rebalance, and these
    // kitchens bake mid-size service ovens)
    equipmentBias: { heat: 0, humidity: 0, fan: 0 },
    habitSettings: { heat: 50, humidity: 0, fan: 60 },
    habitBatterDrift: {},
    habitEvenness: 88,
    houseLine: 'We measured everything twice, like always.',
    voice: {
      raw: 'Ours came out a little shy in the middle — no idea why.',
      burnt: 'A bit dark on the edges for our taste, but we followed the card.',
      soggy: 'The bottoms sat a touch wet. Old building, damp mornings.',
      crumbly: 'It fell apart when we cut it — did the card skip the eggs?',
      gooey: 'Nice and gooey in the middle, just how we like it.',
      crisp: 'Edges came out crisp — we call that the good bit.',
      good: 'That tray looks exactly like the picture you sent.',
      offBalance: 'The mix tastes different from the photo — richer, somehow.',
    },
  },
  {
    id: 'butter',
    name: 'Butter & Bell',
    emoji: '🔔',
    // The old steady oven runs hot; combined with their "few extra minutes"
    // house rule, free hands will over-bake.
    equipmentBias: { heat: 10, humidity: 0, fan: 0 },
    habitSettings: { heat: 55, humidity: 0, fan: 30 },
    habitBatterDrift: { butter: 16 }, // "we always add the extra knob of butter"
    habitEvenness: 80,
    houseLine: 'We always give it a few extra minutes — house rule.',
    voice: {
      raw: 'Underdone? Not in this house — we bake until it is DONE done.',
      burnt: 'Dark edges again. That is just how our oven says hello.',
      soggy: 'Wet bottoms — we should have left it in longer.',
      crumbly: 'Crumbly as shortbread. We would have sworn we followed the card.',
      gooey: 'Soft middle. Granny would have left it in another ten.',
      crisp: 'Crisp edges, the way the regulars like them.',
      good: 'Came out lovely. We wrote the extra minutes into our book.',
      offBalance: 'Tastes different from ours — is the card missing something?',
    },
  },
  {
    id: 'mill',
    name: 'The Old Mill Oven',
    emoji: '🌾',
    // Damp old building + a big wobbly mixer. Since the Service-oven
    // rebalance humidity is a Competition-only knob, so the Mill's damp-air
    // identity is remapped to a WEAK DRAFT (fan −10 bias: less air movement →
    // the dense-batter interior lag stays high → trays run shy/raw in the
    // middle, same signature as before); uneven spreading stays via the mixer.
    equipmentBias: { heat: 0, humidity: 0, fan: -10 },
    habitSettings: { heat: 45, humidity: 0, fan: 35 },
    habitBatterDrift: { flour: 10 }, // "a little extra flour, for the altitude"
    habitEvenness: 58,
    houseLine: 'Our mixer does what it wants, but it has never let us down.',
    voice: {
      raw: 'Middle was still wet — the big oven takes its time.',
      burnt: 'Edges caught early. This oven has opinions.',
      soggy: 'Heavy and damp at the base. Rainy week, maybe.',
      crumbly: 'The whole thing crumbled in the tray. The mixer, probably.',
      gooey: 'Gooey all through. The regulars will fight over those.',
      crisp: 'Crisp outside, and the middle held. A good day.',
      good: 'Even as a church floor. That mixer earned its keep.',
      offBalance: 'Something reads different — we added our usual pinch.',
    },
  },
  {
    id: 'sunny',
    name: 'Sunny Side Bakery',
    emoji: '🌅',
    // Modern airy fan oven: strong fan, gentler heat.
    equipmentBias: { heat: -5, humidity: 0, fan: 15 },
    habitSettings: { heat: 40, humidity: 0, fan: 85 },
    habitBatterDrift: { chocolate: -8, butter: -8 }, // "we whip it light on high"
    habitEvenness: 84,
    houseLine: 'We crank the fan — bakes twice as fast, we swear by it.',
    voice: {
      raw: 'Pale in the middle — we pulled it early, the fan usually handles it.',
      burnt: 'Toasty edges! The fan whips that heat right around.',
      soggy: 'Oddly damp at the bottom — first time the fan let us down.',
      crumbly: 'It just fell apart on us. Never seen the oven do that.',
      gooey: 'Lovely and soft in the middle, barely a minute more needed.',
      crisp: 'Light, crisp, even. The fan makes it easy.',
      good: 'Look at that — even all the way across. Textbook.',
      offBalance: 'Flavor is lighter than your photo. We whip the batter airy.',
    },
  },
];

/** The profile for a kitchen id (throws on an unknown id — wiring bug). */
export function kitchenProfile(id: KitchenId): KitchenProfile {
  const profile = KITCHENS.find((k) => k.id === id);
  if (!profile) throw new Error(`franchise: unknown kitchen id "${id}"`);
  return profile;
}

/** All four kitchen ids, in stable display order. */
export function kitchenIds(): KitchenId[] {
  return KITCHENS.map((k) => k.id);
}

/* ============================================================================
 * CARD HELPERS
 * ========================================================================== */

/** A card with every freedom allowed — the default first draft. */
export function freeCard(): InstructionCard {
  return { ovenSettings: null, mixExact: false, spreadExact: false };
}

/** A card that pins everything to the recipe card — the over-constrained end. */
export function exactCard(settings: OvenSettings): InstructionCard {
  return { ovenSettings: { ...settings }, mixExact: true, spreadExact: true };
}

/** How many exact instructions this card carries (0..3) — the time cost. */
export function exactStepCount(card: InstructionCard): number {
  return (card.ovenSettings !== null ? 1 : 0) + (card.mixExact ? 1 : 0) + (card.spreadExact ? 1 : 0);
}

/** One kitchen's bake duration for a card, in seconds (turbo-aware via caller). */
export function kitchenBakeUnits(card: InstructionCard): number {
  return KITCHEN_BASE_BAKE_UNITS + exactStepCount(card) * EXACT_STEP_COST_UNITS;
}

function clamp0to100(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

/** Apply the equipment bias to a settings object (kitchens can't be told away). */
function withBias(settings: OvenSettings, bias: OvenSettings): OvenSettings {
  return {
    heat: clamp0to100(settings.heat + bias.heat),
    humidity: clamp0to100(settings.humidity + bias.humidity),
    fan: clamp0to100(settings.fan + bias.fan),
  };
}

/**
 * M10: a copy of a profile with one episode's drift flag flipped on. Never
 * mutates the shared KITCHENS profile; certification bakes pass the plain
 * profile and never see a drift. Offsets add on top of the card's effective
 * inputs (applied in effectiveBatter/effectiveSettings).
 */
export function withEpisodeDrift(profile: KitchenProfile, drift: EpisodeDrift): KitchenProfile {
  return { ...profile, episodeDrift: drift };
}

/** Additively merge an episode-drift partial into an OvenSettings value. */
function applyDriftToSettings(settings: OvenSettings, drift: Partial<OvenSettings> | undefined): OvenSettings {
  if (!drift) return settings;
  return {
    heat: clamp0to100(settings.heat + (drift.heat ?? 0)),
    humidity: clamp0to100(settings.humidity + (drift.humidity ?? 0)),
    fan: clamp0to100(settings.fan + (drift.fan ?? 0)),
  };
}

/** Additively merge an episode-drift partial into a BatterParams value. */
function applyDriftToBatter(batter: BatterParams, drift: Partial<BatterParams> | undefined): BatterParams {
  if (!drift) return batter;
  return {
    chocolate: clamp0to100(batter.chocolate + (drift.chocolate ?? 0)),
    flour: clamp0to100(batter.flour + (drift.flour ?? 0)),
    eggs: clamp0to100(batter.eggs + (drift.eggs ?? 0)),
    butter: clamp0to100(batter.butter + (drift.butter ?? 0)),
    evenness: clamp0to100(batter.evenness + (drift.evenness ?? 0)),
  };
}

/* ============================================================================
 * SEED DERIVATION (kitchen identity in the hash — reproducible trays)
 * ========================================================================== */

/** FNV-1a 32-bit over a canonical string (same scheme as the sim's deriveSeed). */
function fnv1a(canonical: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministic seed for one kitchen run. The kitchen's identity, the
 * iteration number and the RECIPE join the canonical string, so two kitchens
 * given the very same effective inputs still produce different (but stable)
 * trays — each oven's "personality" is a fixed noise pattern, i.e. its hot
 * spots. M17 review round 3 (structural payoff): the card is deliberately
 * NOT part of the hash. An oven's hot spots do not move because you dialed
 * 51 instead of 50 — the old card-hashed seed let a dial nudge re-roll the
 * kitchen's noise until it mimicked the player's tray (an exploitative
 * "seed hunt" that certified lucky recipes). With the personality fixed per
 * kitchen × day × recipe, every card choice moves only the tray's MEAN, the
 * leftover noise mismatch is a floor no card play can beat, and the
 * fragile-recipe payoff ("a lucky, wobbly winner cannot be certified by any
 * instructions") becomes structural rather than search-luck.
 */
export function kitchenSeed(
  profile: KitchenProfile,
  iteration: number,
  playerBatter: BatterParams,
): number {
  const canonical = [
    profile.id,
    iteration,
    playerBatter.chocolate,
    playerBatter.flour,
    playerBatter.eggs,
    playerBatter.butter,
    playerBatter.evenness,
  ].join('|');
  return fnv1a(canonical);
}

/* ============================================================================
 * CORE: profile × card × recipe card → tray (formulas unchanged)
 * ========================================================================== */

/**
 * The effective batter a kitchen will mix: the recipe card's mix when pinned,
 * otherwise the mix with their silent drift applied. Evenness follows the
 * spreading freedom the same way.
 */
export function effectiveBatter(
  profile: KitchenProfile,
  card: InstructionCard,
  playerBatter: BatterParams,
): BatterParams {
  const batter: BatterParams = { ...playerBatter };
  if (!card.mixExact) {
    for (const [key, drift] of Object.entries(profile.habitBatterDrift)) {
      const k = key as keyof BatterParams;
      batter[k] = clamp0to100(batter[k] + (drift ?? 0));
    }
  }
  batter.evenness = card.spreadExact
    ? clamp0to100(playerBatter.evenness)
    : clamp0to100(profile.habitEvenness);
  // M10: an episode's silent drift applies ON TOP of the card (a thermostat
  // or tray change defeats a pinned instruction — that is the episode's
  // lesson). Certification bakes carry no episodeDrift: zero change there.
  return applyDriftToBatter(batter, profile.episodeDrift?.batter);
}

/**
 * The effective oven settings a kitchen will use: the card's settings when
 * pinned, otherwise their own habit settings — then the equipment bias is
 * ALWAYS added on top (equipment cannot be instructed away).
 */
export function effectiveSettings(
  profile: KitchenProfile,
  card: InstructionCard,
): OvenSettings {
  const base = card.ovenSettings ?? profile.habitSettings;
  // M10: episode drift lands after the bias — the oven's own truth, applied
  // even to a pinned card (the thermostat doesn't read your instructions).
  return applyDriftToSettings(withBias(base, profile.equipmentBias), profile.episodeDrift?.settings);
}

/**
 * Run one franchise kitchen: transform the inputs per the profile and card,
 * then hand them to the UNCHANGED simulation. The kitchen reports everything
 * it saw, so all baked-cell comments come back revealed (comment visibility
 * is data — the staff wrote it down for you).
 */
export function runFranchiseKitchen(
  profile: KitchenProfile,
  card: InstructionCard,
  iteration: number,
  playerBatter: BatterParams,
): Tray {
  const batter = effectiveBatter(profile, card, playerBatter);
  const settings = effectiveSettings(profile, card);
  const request: RunRequest = {
    batter,
    settings,
    // a realistic mid-size oven — the Service Oven, whose tray is 3×3 since
    // the owner's rebalance (humidity is inert here: competition-only knob)
    oven: 'service',
    seed: kitchenSeed(profile, iteration, playerBatter),
  };
  const tray = runSimulation(request);
  return {
    ...tray,
    oven: 'service',
    cells: tray.cells.map((cell) =>
      cell.score !== null ? { ...cell, commentRevealed: true } : cell,
    ),
  };
}

/**
 * The kitchen's staff comments for the tray that came back: the house line
 * (always — it hints at the silent habit) plus the line for the DOMINANT
 * tray outcome, picked deterministically from the tray's comment counts.
 */
export function staffComments(profile: KitchenProfile, tray: Tray): string[] {
  const d = tray.diagnostics;
  if (d.bakedCells === 0 || d.meanScore === null) {
    return [profile.houseLine, 'The tray came back empty. Nobody knows what happened.'];
  }

  // Map the sim's fixed vocabulary onto the kitchen's voice categories,
  // most frequent outcome first, deterministic tie-break by category order.
  const categoryOf: Record<string, keyof KitchenVoice> = {
    rawCenter: 'raw',
    gooeyMiddle: 'gooey',
    burntEdge: 'burnt',
    dryCrumb: 'burnt',
    soggyBase: 'soggy',
    fallsApart: 'crumbly', // M17: the egg-starved crumble family
    crispEdge: 'crisp',
    fudgyJustRight: 'good',
    cakeyJustRight: 'good',
    evenCrumb: 'good',
    perfectBite: 'good',
    offBalance: 'offBalance',
  };
  const counts = new Map<keyof KitchenVoice, number>();
  for (const cell of tray.cells) {
    if (cell.score === null || !cell.comment) continue;
    const category = categoryOf[cell.comment];
    if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const dominant = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return dominant
    ? [profile.houseLine, profile.voice[dominant[0]]]
    : [profile.houseLine];
}

/* ============================================================================
 * PHASE 2 STATE FACTORY + TIME ACCOUNTING
 * ========================================================================== */

/**
 * Open the franchise: carry over the Phase 1 artifacts (DESIGN.md
 * transition) and draft a fully-free first card set for every kitchen.
 */
export function createFranchiseState(
  playerTray: Tray,
  playerBatter: BatterParams,
  playerSettings: OvenSettings,
): FranchiseState {
  const cards = {} as Record<KitchenId, InstructionCard>;
  for (const id of kitchenIds()) cards[id] = freeCard();
  return {
    stage: 'handover',
    iteration: 1,
    cards,
    runs: {},
    results: [],
    timeSpentSeconds: 0,
    playerTray,
    playerBatter: { ...playerBatter },
    playerSettings: { ...playerSettings },
    episode: freshDriftEpisodeProgress(),
  };
}

/**
 * Fresh M10 drift-episode progress: no case heard yet. Lives here (not in
 * driftEpisodes.ts) so franchise.ts keeps a one-direction runtime dependency
 * (driftEpisodes → franchise; this file only imports the type).
 */
export function freshDriftEpisodeProgress(): DriftEpisodeProgress {
  return { solved: [], dismissed: [], active: null, resume: 'cardEditor' };
}

/**
 * Plan one iteration's runs from the drafted cards: every kitchen bakes in
 * parallel, its duration = base + exact-step cost (over-constraining slows
 * kitchens down), units × the shared unit size (turbo-aware at the caller).
 */
export function planRuns(
  cards: Record<KitchenId, InstructionCard>,
  unitSeconds: number,
): Record<KitchenId, FranchiseRun> {
  const runs = {} as Record<KitchenId, FranchiseRun>;
  for (const id of kitchenIds()) {
    const durationSeconds = Math.round(kitchenBakeUnits(cards[id]) * unitSeconds);
    runs[id] = {
      kitchen: id,
      secondsLeft: durationSeconds,
      durationSeconds,
      tray: null,
      comments: [],
    };
  }
  return runs;
}

/**
 * The iteration's wall time: kitchens bake in parallel, so the day costs the
 * SLOWEST kitchen, not the sum (PHASE2.md franchise premise).
 */
export function iterationWallSeconds(runs: Record<KitchenId, FranchiseRun>): number {
  return Math.max(...kitchenIds().map((id) => runs[id].durationSeconds));
}

/** Used exact steps across all four cards (for the editor's time hint). */
export function totalExactSteps(cards: Record<KitchenId, InstructionCard>): number {
  return kitchenIds().reduce((sum, id) => sum + exactStepCount(cards[id]), 0);
}
