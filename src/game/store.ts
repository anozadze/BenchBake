/**
 * BenchBake — game state store (M04).
 *
 * A tiny, pure useReducer store that wires the UI to the deterministic
 * simulation core. Pure data in → pure data out: no I/O, no Date.now(),
 * no Math.random() — the only "physics" lives in simulation.ts, which this
 * module treats as a fixed API.
 *
 * This file holds NO JSX (src/game/ is JSX-free by convention). The Provider
 * element is rendered by the scene-builder in App.tsx.
 *
 * M04 time economy (DESIGN.md core loop):
 *   - ONE shared round clock: a time budget the three ovens draw from.
 *   - Oven costs keep the Test : Service : Competition ≈ 1 : 3 : 10 ratio
 *     (ROUND_TIME_RATIO) with ONE absolute unit (ROUND_UNIT_SECONDS).
 *   - Starting a run deducts its full cost up front; the per-oven countdown
 *     that follows is cosmetic pacing while the tray "bakes". The round
 *     budget does NOT also drain in real time — time is the only currency,
 *     and game outcomes stay independent of wall-clock speed.
 *   - All three ovens are usable in parallel: each has its own countdown.
 *   - Running the clock down has consequence: with less time left than the
 *     cheapest oven (Test), no run can start any more (see canRunAnyOven).
 *
 * All tunables live as named constants at the top, simply commented.
 */

import { createContext, useContext } from 'react';
import type { Dispatch } from 'react';
import {
  CELL_COMMENTS,
  IDEAL_RECIPE,
  ROUND_BUDGET,
  ROUND_TIME_RATIO,
  canAfford,
  runSimulation,
  type BatterParams,
  type OvenKind,
  type OvenSettings,
  type RunRequest,
  type Tray,
} from './simulation';
import { FINAL_WIN_MEAN, ROUNDS, type RoundDef } from './rounds';
import { juryVerdict, type JuryVerdict } from './jury';
import { roundEndFailure, serviceTrayFailure, type FailureKind } from './failures';
import { evaluateCertification } from './certification';
import type { ScoreEntry } from './scoreService';
import { NAME_MAX, NAME_PATTERN } from './scoreService';
import {
  MAX_CARD_ITERATIONS,
  createFranchiseState,
  freshDriftEpisodeProgress,
  iterationWallSeconds,
  kitchenIds,
  kitchenProfile,
  planRuns,
  runFranchiseKitchen,
  staffComments,
  type FranchiseIteration,
  type FranchiseRun,
  type FranchiseState,
  type InstructionCard,
  type KitchenId,
} from './franchise';
import {
  DRIFT_EPISODES,
  accuseVerdict,
  coerceDriftEpisodeProgress,
  driftEpisode,
  maybeOpenEpisode,
  type DriftCause,
  type DriftEpisodeProgress,
} from './driftEpisodes';
import { coerceAvatar, DEFAULT_AVATAR, mergeAvatarChoice, type AvatarChoice } from './avatar';

import {
  buildProtocolSheet,
  clampMeaText,
  coerceMeaArtifact,
  coerceProtocolSheet,
  type MeaArtifact,
  type ProtocolSheet,
} from './mea';

import {
  DEFAULT_PROFILE,
  MAX_TIER,
  coerceBakerProfile,
  tierRoundForIndex,
  type BakerProfile,
} from './profile';

/* ============================================================================
 * TUNABLES
 * ========================================================================== */

/**
 * Absolute size of ONE round-budget ratio unit, in seconds. The ratios live
 * in simulation.ts (1 : 3 : 10 since the owner's 2026-11-29 feedback pass;
 * ROUND_BUDGET = 30 units). 5s/unit → Test 5s, Service 15s, Competition 50s,
 * full round budget 150s (02:30) — exactly 30× Test / 10× Service / 3×
 * Competition fit into one round (owner-specified distribution, chosen over
 * a roomier variant for the clean numbers). Retune here.
 *
 * DEV FLAG: the `?turbo=N` URL parameter divides this (and every clock value
 * derived from it) by N, so automated e2e playthroughs run N× faster. The
 * simulation formulas and the production default (factor 1) are untouched —
 * see setTurboFactor/parseTurboFactor below.
 */
/**
 * The PRODUCTION size of one ratio unit (5s), kept as a named constant so
 * M18's protocol sheet can record a run's time cost in real seconds even
 * under the ?turbo dev flag (artifacts never record wall-clock).
 */
export const PRODUCTION_ROUND_UNIT_SECONDS = 5;

export let ROUND_UNIT_SECONDS = PRODUCTION_ROUND_UNIT_SECONDS;

/** Real duration of one oven run, per oven (also the cost deducted up front). */
export let OVEN_RUN_SECONDS: Record<OvenKind, number> = buildOvenRunSeconds(ROUND_UNIT_SECONDS);

/** Total round budget in seconds (150 = 02:30). */
export let ROUND_BUDGET_SECONDS = ROUND_UNIT_SECONDS * ROUND_BUDGET;

/** Current turbo factor (1 = normal speed). Mutated only by setTurboFactor. */
let turboFactor = 1;

function buildOvenRunSeconds(unitSeconds: number): Record<OvenKind, number> {
  return {
    test: unitSeconds * ROUND_TIME_RATIO.test,
    service: unitSeconds * ROUND_TIME_RATIO.service,
    competition: unitSeconds * ROUND_TIME_RATIO.competition,
  };
}

/**
 * Turbo-clock dev flag (DECISIONS.md, M05 speedup): divides every round-clock
 * constant by `factor` so scripted playthroughs run N× faster. Call ONCE at
 * app startup, before any state exists (main.tsx does it from the URL param).
 * The simulation itself is never touched — same inputs still produce the same
 * trays, only the countdowns and the round budget shrink.
 */
export function setTurboFactor(factor: number): void {
  if (!Number.isFinite(factor) || factor < 1) {
    throw new Error(`setTurboFactor: factor must be a finite number ≥ 1 (got ${factor})`);
  }
  turboFactor = factor;
  ROUND_UNIT_SECONDS = PRODUCTION_ROUND_UNIT_SECONDS / factor;
  OVEN_RUN_SECONDS = buildOvenRunSeconds(ROUND_UNIT_SECONDS);
  ROUND_BUDGET_SECONDS = ROUND_UNIT_SECONDS * ROUND_BUDGET;
}

/** The active turbo factor (1 outside automated runs). */
export function getTurboFactor(): number {
  return turboFactor;
}

/**
 * Pure parser for the `?turbo=N` URL parameter: returns the integer factor,
 * or 1 when the parameter is absent/invalid. Exported for unit testing —
 * main.tsx feeds it `window.location.search`.
 */
export function parseTurboFactor(search: string): number {
  const raw = new URLSearchParams(search).get('turbo');
  if (raw === null) return 1;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 1000) return 1;
  return value;
}

/**
 * The Test Oven is idealized (DESIGN.md): the precision oven self-regulates,
 * so heat/humidity/fan are all zero — the sim ignores them for 'test' anyway;
 * zero is the honest "nothing applied" value.
 */
const TEST_OVEN_SETTINGS: OvenSettings = { heat: 0, humidity: 0, fan: 0 };

/**
 * Starting heat/humidity/fan for the Service and Competition ovens (M05
 * difficulty tuning). Heat starts LOW (30): with the doneness model, untuned
 * dials under-bake the tray (raw centers), so oven tuning has a visible,
 * necessary effect instead of the defaults already being a winning bake.
 * Verified in the M05 tuning pass:
 *   - untouched dials + ANY batter stay below the final win bar (best ≈ 65),
 *   - the untuned Qualifier-2 rush run trips "Crowded Tray" (raw 9, mean ≈ 56),
 *   - tuned dials still reach ≈ 88 in the big oven (winnable with margin).
 */
export const STARTING_OVEN_SETTINGS: OvenSettings = {
  heat: 30,
  humidity: 30,
  fan: 50,
};

/**
 * Starting dials for the Service Oven after the humidity rebalance (owner
 * order): the Service dial set has NO steam knob, so its humidity is 0 —
 * inert by construction (the sim only applies humidity to the Competition
 * Kitchen). The Competition Kitchen keeps STARTING_OVEN_SETTINGS above.
 */
export const STARTING_SERVICE_SETTINGS: OvenSettings = {
  heat: STARTING_OVEN_SETTINGS.heat,
  humidity: 0,
  fan: STARTING_OVEN_SETTINGS.fan,
};

/** Evenness below which the insight text warns about patchy spreading. */
const EVENNESS_WARN_BELOW = 50;

/** Mean score above which the Test Oven verdict is enthusiastic. */
const VERDICT_GREAT_MIN = 85;
/** Mean score above which the Test Oven verdict is encouraging. */
const VERDICT_OK_MIN = 65;

/**
 * The starting batter (M05 difficulty tuning; M17 split): deliberately off
 * the ideal blend so the player must USE the cheap ovens' feedback to tune
 * before the final. IDEAL_RECIPE is (40/35/12/13) — the jury's win bar is
 * unreachable with this starting mix and the starting oven settings alone.
 * Eggs 6 / butter 6 is the M17 migration split of the old starting binder 12
 * (butter = round(12/2)), so a save carried over the split starts on exactly
 * this mix; the M17 tuning sweep re-verified that the untuned mix stays below
 * the bar even with PERFECTLY tuned oven dials (so tuning the MIX, not just
 * the dials, is mandatory).
 */
const STARTING_BATTER: BatterParams = {
  chocolate: 60,
  flour: 25,
  eggs: 6,
  butter: 6,
  evenness: 60,
};

/* ============================================================================
 * TYPES (public API)
 * ========================================================================== */

/** Ovens the player can adjust settings on. The Test Oven self-regulates. */
export type AdjustableOven = Exclude<OvenKind, 'test'>;

/** Where the campaign currently is — one full-screen stage at a time. */
export type CampaignStage =
  /** A kitchen round is (still) being played. */
  | 'kitchen'
  /** The round ended; the jury is tasting the official tray. */
  | 'jury'
  /** A failure state fired; its diagnostic insight screen is up. */
  | 'insight'
  /** The campaign is over (won or lost on the final's jury score). */
  | 'campaignEnd';

/** The jury's verdict on one round's official tray, kept for the feedback loop. */
export interface RoundRecord {
  roundIndex: number;
  roundLabel: string;
  /**
   * The official tray the jury tasted. The round's best tray in the
   * qualifiers (Competition, else Service, else Test); in the FINAL only the
   * Competition Kitchen's tray counts (DESIGN.md) — null when it never ran.
   */
  tray: Tray | null;
  verdict: JuryVerdict;
  /**
   * Oven-budget seconds this round consumed (budget − clock at round end).
   * Summed across history for the scoreboard's `duration_seconds` (M07) —
   * deterministic sim time, not wall-clock. Pre-M07 saves coerce to 0.
   */
  secondsSpent: number;
  /**
   * M18 MEA artifact: the protocol sheet filed with this round's Competition
   * run + the post-bake justification, shown at the jury reveal next to the
   * official tray. Formative/ungraded — never read by scoring. Absent on
   * pre-M18 saves and on rounds with no Competition run.
   */
  mea?: MeaArtifact;
}

/** Why the campaign ended. 'jury' = the final tray missed the win bar. */
export type CampaignOutcome =
  | { kind: 'won' }
  | { kind: 'lost'; reason: FailureKind | 'jury' };

/** The whole campaign arc: which round, which stage, how it ended. */
export interface CampaignState {
  /** Index into ROUNDS (0 = Qualifier 1). */
  roundIndex: number;
  stage: CampaignStage;
  /** Set only once the campaign has ended. */
  outcome: CampaignOutcome | null;
  /** The jury's verdicts, round by round — the next-round feedback loop. */
  history: RoundRecord[];
}

/** The two halves of the game (DESIGN.md transition Phase 1 → Phase 2). */
export type GamePhase = 'campaign' | 'franchise';

/** The whole game state — pure, serializable data (save/resume friendly). */
export interface GameState {
  /**
   * The campaign's continue code (M06), canonical 4 chars without the
   * `BAKE-` display prefix. Assigned by the shell when a campaign starts
   * (kept in state so it survives reloads); null until then (e.g. Web Crypto
   * unavailable — the game then runs from local autosave only).
   */
  saveCode: string | null;
  /**
   * Board display name (M07). null = nothing chosen yet; the player decides
   * once per campaign end ("Stay anonymous" stores null + nameDecided true).
   * The code — not the name — is the identity (docs/scoreboard-design.md §2).
   */
  playerName: string | null;
  /** True once the player made the name decision at a campaign end. */
  nameDecided: boolean;
  /** Which half the player is in: the Phase 1 campaign or Phase 2 franchise. */
  phase: GamePhase;
  /** Batter the player is currently tuning (0–100 per knob). */
  batter: BatterParams;
  /**
   * Oven dials: the Service Oven has heat + fan (no humidity — Competition-
   * only knob since the rebalance; its stored humidity is always 0), the
   * Competition Kitchen has heat + humidity + fan.
   */
  ovenSettings: Record<AdjustableOven, OvenSettings>;
  /** Latest tray per oven (a new run replaces the oven's previous tray). */
  trays: Partial<Record<OvenKind, Tray>>;
  /** Which oven produced the tray the Tasting Map is showing. */
  lastOven: OvenKind | null;
  /** Per-oven countdown (seconds left) while that oven is baking; parallel runs allowed. */
  runs: Partial<Record<OvenKind, number>>;
  /** Runs STARTED this round, per oven — the failure detectors' time story. */
  runCounts: Partial<Record<OvenKind, number>>;
  /**
   * THE shared round clock: the kitchen's time budget. `secondsLeft` only
   * shrinks when a run starts (its cost is deducted up front) — it does not
   * tick in real time between runs.
   */
  clock: {
    secondsLeft: number;
    durationSeconds: number;
  };
  campaign: CampaignState;
  /**
   * Phase 2 state — set once the player hands the winning recipe to the
   * franchise kitchens; null throughout Phase 1.
   */
  franchise: FranchiseState | null;
  /**
   * The certification stamp (M09): true once a franchise comparison's two
   * scores both reached the gate. Top level so the leaderboard's
   * certification flag (M07's scores table) reads it directly; once earned
   * it stays (a stamp is not un-earned by later iterations).
   */
  certified: boolean;
  /**
   * Guided-tour flags (M14 — the ONLY store change the M14 spec allows: a
   * read-only save flag; the simulation never reads these). `tourSeen` is
   * set when the Phase 1 tour is completed OR skipped — one flag, "never
   * re-shows". `franchiseTourSeen` does the same for the Phase 2 delta tour
   * (the greenhouse "only the new features in Round 2" pattern).
   */
  tourSeen: boolean;
  franchiseTourSeen: boolean;
  /**
   * Read-aloud preference (M14): off by default; when on, the shell reads
   * the current scene's text via the Web Speech API. Persisted in the save
   * like the tour flags. UI preference — the sim never reads it.
   */
  readAloud: boolean;
  /**
   * Sound preference (M11): OFF BY DEFAULT (STYLE.md §8 overrides the M11
   * spec's "sound on" option — a first visit must never surprise with audio).
   * When true, the shell unmutes the audio module (src/game/audio.ts) after
   * the first-interaction unlock. Persisted in the save like the other UI
   * flags; pre-M11 saves coerce to false (sound stays off). UI preference —
   * the sim never reads it.
   */
  soundOn: boolean;
  /**
   * The player's baker avatar (M12 personalization; wiring session: the FULL
   * option matrix — 4 skins × 6 hairstyles × 4 hair colors × 4 aprons +
   * 6 presets, src/game/avatar.ts): an AvatarChoice (one index per group).
   * Persisted in the save like the other UI flags; pre-matrix saves held a
   * NUMBER (old 6-variant index) and coerce to the nearest preset via
   * LEGACY_AVATAR_MAP (mapping logged in DECISIONS.md). Presentation only —
   * the sim never reads it.
   */
  avatar: AvatarChoice;
  /**
   * M18 MEA draft state for the current round: the optional one-line note
   * being written on the protocol sheet before the blind bake, the latest
   * FILED sheet (set by starting a Competition run), and the post-bake
   * justification. All cleared on the next round; the filed artifact rides
   * the save via RoundRecord.mea. Formative — never scored.
   */
  protocolNote: string;
  protocol: ProtocolSheet | null;
  justification: string | null;
  /**
   * M18 persistent baker profile (rank/title per certification + best
   * scores + the current replay tier). Save-local: rides the existing
   * save/resume envelope, no new Supabase columns (migrations untouched),
   * so it degrades offline by construction. Pre-M18 saves coerce to
   * DEFAULT_PROFILE (tier 1, zeroes).
   */
  profile: BakerProfile;
}

/** All store actions. Each is a plain serializable object. */
export type GameAction =
  /** Set one batter knob; the value is clamped to 0–100. */
  | { type: 'setBatter'; key: keyof BatterParams; value: number }
  /**
   * Set one dial of the Service (heat/fan) or Competition (heat/humidity/fan)
   * oven. A humidity set on the Service oven is a no-op (no steam knob).
   */
  | { type: 'setOvenSetting'; oven: AdjustableOven; key: keyof OvenSettings; value: number }
  /**
   * Begin a run in the given oven: deducts the oven's full time cost from the
   * round clock and starts that oven's cosmetic countdown. No-op when the run
   * is unaffordable, the oven is already baking, or the round is over.
   */
  | { type: 'startRun'; oven: OvenKind }
  /** Advance every in-flight countdown by one second; at 0 a tray lands. */
  | { type: 'tick' }
  /**
   * End the round and hand the official tray to the jury. Fires when the
   * clock runs out, when nothing is affordable any more, or when the player
   * serves early. A failure state turns the round end into an insight screen
   * instead; otherwise the jury tasting begins.
   */
  | { type: 'endRound' }
  /** Leave the jury tasting: next round (qualifier) or campaign end (final). */
  | { type: 'continueFromJury' }
  /** Start the whole campaign over from Qualifier 1 (fresh kitchen). */
  | { type: 'restartCampaign' }
  /**
   * Record the player's board-name decision (M07): a validated display name,
   * or null to stay anonymous. Marks the decision made either way — the shell
   * submits the campaign's score once, after this fires (or when the stage
   * is left without a decision).
   */
  | { type: 'setPlayerName'; name: string | null }
  /**
   * Set the baker's name at the START screen (name-at-start). Stores the
   * default board name but deliberately does NOT mark the name decision:
   * the campaign-end flow (M07) stays responsible for the decision, prefilled
   * with this name, and "Stay anonymous" remains possible there. The caller
   * validates via isValidName; the reducer stays dumb.
   */
  | { type: 'setStartName'; name: string | null }
  /**
   * Give the campaign its continue code (shell-generated, M06). Keeps the
   * reducer pure: the code arrives as data, entropy never enters the store.
   */
  | { type: 'assignSaveCode'; code: string }
  /**
   * Replace the whole state with a validated saved state (local resume or
   * continue-code load, M06). The caller MUST pass it through
   * coerceGameState first and only dispatch when that returned a state.
   */
  | { type: 'hydrateSave'; state: GameState }
  /* ------------------------------ Phase 2: The Franchise (M08) ---------- */
  /**
   * Hand the winning Phase 1 recipe to the four franchise kitchens: carries
   * over the recipe card (batter + settings) and the winning tray, and opens
   * the handover screen. Only legal after a WON campaign.
   */
  | { type: 'enterFranchise' }
  /** Leave the handover screen: open the instruction-card editor. */
  | { type: 'openCardEditor' }
  /** Pin or free one kitchen's oven settings ("my settings" vs "their habits"). */
  | { type: 'setCardOvenPinned'; kitchen: KitchenId; pinned: boolean }
  /**
   * Set one dial (heat/fan — the kitchens' service-era ovens have no steam
   * knob) on one kitchen's instruction card. Humidity sets are a no-op.
   */
  | { type: 'setCardOvenSetting'; kitchen: KitchenId; key: keyof OvenSettings; value: number }
  /** Pin or free one kitchen's mix ("follow my recipe card" vs their habit). */
  | { type: 'setCardMixExact'; kitchen: KitchenId; exact: boolean }
  /** Pin or free one kitchen's spreading ("like my card" vs their habit). */
  | { type: 'setCardSpreadExact'; kitchen: KitchenId; exact: boolean }
  /**
   * Send the drafted cards to all four kitchens: starts the parallel bake
   * countdowns and deducts the iteration's wall time.
   */
  | { type: 'sendCards' }
  /**
   * From the comparison screen: refine and resend (iteration+1), when the
   * season's iteration budget allows it.
   */
  | { type: 'refineCards' }
  /**
   * From the comparison screen, once certified (M09): go to the grand final
   * and conclude Phase 2. A no-op before the stamp is earned.
   */
  | { type: 'goToGrandFinal' }
  /* ------------------- M10: the "Find the drift" episodes ---------------- */
  /**
   * From an episode's intro screen: open the deduction (maps + comments +
   * accusation). A no-op unless an episode is open on its intro.
   */
  | { type: 'beginDriftDeduce' }
  /**
   * Name the culprit kitchen and the cause. Wrong → the episode records the
   * attempt (the scene shows a friendly, diagnostic response — never a dead
   * end); right → the case resolves and its best-practice rule is earned.
   */
  | { type: 'accuseDrift'; kitchen: KitchenId; cause: DriftCause }
  /**
   * Skip the open episode without solving it (its best-practice rule stays
   * locked): replays are not forced to repeat the cases (M10 scope).
   */
  | { type: 'skipDriftEpisode' }
  /** From the resolution screen: file the rule and resume the season. */
  | { type: 'continueFromDriftEpisode' }
  /* ------------------ UI preferences (M14, sim never reads these) -------- */
  /**
   * Remember that the Phase 1 guided tour was completed or skipped (M14).
   * One flag: after this, the tour never auto-shows again for the campaign.
   */
  | { type: 'setTourSeen' }
  /** Same for the Phase 2 delta tour (shown when the franchise unlocks). */
  | { type: 'setFranchiseTourSeen' }
  /** Toggle the read-aloud preference (M14). Off by default. */
  | { type: 'setReadAloud'; on: boolean }
  /** Toggle the sound preference (M11). Off by default (STYLE.md §8). */
  | { type: 'setSoundOn'; on: boolean }
  /**
   * Pick the player's baker avatar (M12 + wiring session): `patch` merges
   * into the current AvatarChoice (one field per option group, or a whole
   * preset choice); every field is clamped into range. Presentation only.
   */
  | { type: 'setAvatar'; patch: Partial<AvatarChoice> }
  /* ------------------ M18: MEA artifact + progression ------------------- */
  /**
   * Write the optional one-line note on the protocol sheet draft (the note
   * is snapshotted into the sheet when the Competition run starts). Clamped
   * to MEA_TEXT_MAX. Pure text — never scored (formative, draft answer 4).
   */
  | { type: 'setProtocolNote'; note: string }
  /**
   * Record the post-bake justification ("why do you expect this tray to
   * match the Service Oven's?") — one line, optional, clamped. Shown at the
   * jury reveal next to the map; never scored.
   */
  | { type: 'setJustification'; text: string }
  /**
   * Replay the campaign at the next tier (M18 replay tiers): only from a
   * finished campaign (campaignEnd or insight stage) and only while a
   * defined tier remains. Fresh kitchen, fresh continue code (M07 restart
   * semantics), the baker profile carries over with tier + 1.
   */
  | { type: 'startNextTier' };

/* ============================================================================
 * STATE + REDUCER (pure — same state + action → same new state, always)
 * ========================================================================== */

/** A fresh kitchen for round `roundIndex`; batter/settings carried over. */
function freshRound(base: GameState, roundIndex: number): GameState {
  return {
    ...base,
    trays: {},
    lastOven: null,
    runs: {},
    runCounts: {},
    // M18: the MEA draft fields are per-round — a new round starts clean.
    protocolNote: '',
    protocol: null,
    justification: null,
    clock: { secondsLeft: ROUND_BUDGET_SECONDS, durationSeconds: ROUND_BUDGET_SECONDS },
    campaign: { ...base.campaign, roundIndex, stage: 'kitchen' },
  };
}

/** A brand-new campaign from Qualifier 1, with the starting mix and dials. */
export function createInitialState(): GameState {
  return {
    saveCode: null,
    playerName: null,
    nameDecided: false,
    batter: { ...STARTING_BATTER },
    ovenSettings: {
      service: { ...STARTING_SERVICE_SETTINGS }, // no steam knob (humidity rebalance)
      competition: { ...STARTING_OVEN_SETTINGS },
    },
    trays: {},
    lastOven: null,
    runs: {},
    runCounts: {},
    clock: { secondsLeft: ROUND_BUDGET_SECONDS, durationSeconds: ROUND_BUDGET_SECONDS },
    campaign: { roundIndex: 0, stage: 'kitchen', outcome: null, history: [] },
    phase: 'campaign',
    franchise: null,
    certified: false,
    tourSeen: false,
    franchiseTourSeen: false,
    readAloud: false,
    soundOn: false, // M11: sound OFF by default (STYLE.md §8)
    avatar: { ...DEFAULT_AVATAR }, // M12 + wiring session: default baker choice (full matrix)
    protocolNote: '', // M18: MEA draft state (cleared per round)
    protocol: null,
    justification: null,
    profile: { ...DEFAULT_PROFILE }, // M18: persistent baker profile (tier 1)
  };
}

function clamp0to100(value: number): number {
  if (!Number.isFinite(value)) return 0; // defensive: NaN/Infinity → 0
  return Math.min(100, Math.max(0, value));
}

/* ============================================================================
 * PHASE 2 REDUCER HELPERS (pure — franchise.ts owns the game logic)
 * ========================================================================== */

/** The franchise state, or null when the action is out of phase (a no-op). */
function requireFranchise(state: GameState): FranchiseState | null {
  if (state.phase !== 'franchise' || !state.franchise) return null;
  return state.franchise;
}

/** `withFranchise` for state that may be mid-edit (franchise can't be null here). */
function withFranchise(state: GameState, franchise: FranchiseState): GameState {
  return { ...state, franchise };
}

/**
 * M18: count a certified season on the baker profile exactly once, on
 * ARRIVAL at the grand-final stage — whether the arrival is direct
 * (goToGrandFinal with no pending episode) or via an interposed drift
 * episode (skipDriftEpisode/continueFromDriftEpisode resuming to
 * 'grandFinal'). Guards: only when the stamp is earned and the season was
 * NOT already sitting at grandFinal.
 */
function withGrandFinalArrival(before: GameState, next: GameState): GameState {
  if (
    before.certified &&
    before.franchise?.stage !== 'grandFinal' &&
    next.franchise?.stage === 'grandFinal'
  ) {
    return {
      ...next,
      profile: { ...next.profile, certifiedCount: next.profile.certifiedCount + 1 },
    };
  }
  return next;
}

/** Replace one kitchen's drafted card (card-editor actions only). */
function withCard(
  franchise: FranchiseState,
  state: GameState,
  kitchen: KitchenId,
  card: InstructionCard,
): GameState {
  return withFranchise(state, {
    ...franchise,
    cards: { ...franchise.cards, [kitchen]: card },
  });
}

/**
 * One franchise tick: every in-flight kitchen counts down; at 0 its tray
 * lands (deterministic — profile × card × recipe card decide it) and the
 * staff comments are written. When ALL four trays have landed, the
 * comparison screen opens and the iteration is filed into the history.
 */
function franchiseTick(state: GameState): GameState {
  const franchise = requireFranchise(state);
  if (!franchise || franchise.stage !== 'baking') return state;

  let changed = false;
  const runs: Partial<Record<KitchenId, FranchiseRun>> = {};
  for (const id of kitchenIds()) {
    const run = franchise.runs[id];
    if (!run) continue;
    if (run.tray) {
      runs[id] = run; // already landed
      continue;
    }
    const next = run.secondsLeft - 1;
    changed = true;
    if (next > 0) {
      runs[id] = { ...run, secondsLeft: next };
      continue;
    }
    // The kitchen's bake is done: the tray comes back with staff comments.
    const card = franchise.cards[id];
    const tray = runFranchiseKitchen(kitchenProfile(id), card, franchise.iteration, franchise.playerBatter);
    runs[id] = { ...run, secondsLeft: 0, tray, comments: staffComments(kitchenProfile(id), tray) };
  }
  if (!changed) return state;

  const allLanded = kitchenIds().every((id) => runs[id]?.tray);
  if (!allLanded) {
    return withFranchise(state, { ...franchise, runs });
  }
  // File the completed iteration, score it from the maps alone, and open
  // the comparison screen. Certification (M09): both scores reaching the
  // gate earns the stamp — top-level `certified`, and it stays earned.
  const filedRuns = runs as Record<KitchenId, FranchiseRun>;
  const kitchenTrays = kitchenIds().map((id) => filedRuns[id].tray!) as Tray[];
  const scores = evaluateCertification(franchise.playerTray, kitchenTrays);
  const filed: FranchiseIteration = {
    index: franchise.iteration,
    cards: { ...franchise.cards },
    runs: filedRuns,
    wallSeconds: iterationWallSeconds(filedRuns),
    reproducibility: scores.reproducibility,
    fidelity: scores.fidelity,
  };
  return withFranchise({
    ...state,
    certified: state.certified || scores.certified,
  }, {
    ...franchise,
    stage: 'comparison',
    runs,
    results: [...franchise.results, filed],
  });
}

/**
 * The reducer. Pure: never mutates, never runs the simulation twice, and the
 * simulation call at countdown-0 is fully determined by the batter and the
 * oven's settings, so every tray is reproducible.
 */
export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'setBatter': {
      return {
        ...state,
        batter: { ...state.batter, [action.key]: clamp0to100(action.value) },
      };
    }

    case 'setOvenSetting': {
      // Humidity rebalance guard: the Service Oven has no steam knob, so a
      // humidity set on it is a no-op (the stored value stays 0 — the sim
      // ignores humidity outside the Competition Kitchen anyway).
      if (action.oven === 'service' && action.key === 'humidity') return state;
      return {
        ...state,
        ovenSettings: {
          ...state.ovenSettings,
          [action.oven]: {
            ...state.ovenSettings[action.oven],
            [action.key]: clamp0to100(action.value),
          },
        },
      };
    }

    case 'startRun': {
      // Campaign not in a kitchen round, oven busy, or not enough budget:
      // the action is a no-op. (Scenes disable the buttons; the reducer stays
      // safe regardless.)
      if (state.campaign.stage !== 'kitchen') return state;
      if (state.runs[action.oven] !== undefined) return state;
      if (!canAfford(action.oven, spentUnits(state))) return state;
      // M18 MEA: starting the Competition run FILES the protocol sheet — a
      // snapshot of the mix, the blind dials, the production time cost and
      // the draft note, exactly as they stand when the blind bake begins.
      // Formative: the sheet is stored/shown, never scored.
      const protocol =
        action.oven === 'competition'
          ? buildProtocolSheet(
              state.campaign.roundIndex,
              currentRound(state).label,
              state.batter,
              state.ovenSettings.competition,
              ROUND_TIME_RATIO.competition * PRODUCTION_ROUND_UNIT_SECONDS,
              state.protocolNote,
            )
          : state.protocol;
      return {
        ...state,
        protocol,
        clock: {
          ...state.clock,
          secondsLeft: Math.max(0, state.clock.secondsLeft - OVEN_RUN_SECONDS[action.oven]),
        },
        runs: { ...state.runs, [action.oven]: OVEN_RUN_SECONDS[action.oven] },
        runCounts: {
          ...state.runCounts,
          [action.oven]: (state.runCounts[action.oven] ?? 0) + 1,
        },
      };
    }

    case 'tick': {
      if (state.phase === 'franchise') return franchiseTick(state);
      if (Object.keys(state.runs).length === 0) return state; // nothing baking
      let trays = state.trays;
      let lastOven = state.lastOven;
      const runs: Partial<Record<OvenKind, number>> = {};
      let landedService: Tray | undefined;
      for (const [ovenKey, secondsLeft] of Object.entries(state.runs)) {
        const oven = ovenKey as OvenKind;
        const next = (secondsLeft ?? 0) - 1;
        if (next > 0) {
          runs[oven] = next;
          continue;
        }
        // Countdown hit 0: the tray lands. Same batter + same settings → same
        // tray, because runSimulation is deterministic (derived seed). The
        // Service Oven also carries the ROUND's environmental rush (M18:
        // tier-aware via currentRound — replay tiers raise qualifier stress).
        const stress = oven === 'service' ? currentRound(state).serviceStress : 0;
        const request: RunRequest = {
          batter: state.batter,
          settings: oven === 'test' ? TEST_OVEN_SETTINGS : state.ovenSettings[oven],
          oven,
          serviceStress: stress,
        };
        const tray = runSimulation(request);
        trays = { ...trays, [oven]: tray };
        lastOven = oven;
        if (oven === 'service') landedService = tray;
      }

      // "Crowded Tray" fires the moment its tray lands: the rush ruined THIS
      // tray, so the round ends on the spot with its insight screen.
      if (landedService) {
        const request: RunRequest = {
          batter: state.batter,
          settings: state.ovenSettings.service,
          oven: 'service',
          serviceStress: currentRound(state).serviceStress,
        };
        const failure = serviceTrayFailure(request, landedService);
        if (failure) {
          return {
            ...state,
            trays,
            lastOven,
            runs: {},
            campaign: {
              ...state.campaign,
              stage: 'insight',
              outcome: { kind: 'lost', reason: failure },
            },
          };
        }
      }

      return { ...state, trays, lastOven, runs };
    }

    case 'endRound': {
      // The kitchen must be quiet: in-flight runs already paid for finish
      // first (the shell waits for them). Only a kitchen round can end.
      if (state.campaign.stage !== 'kitchen') return state;
      if (Object.keys(state.runs).length > 0) return state;

      // Failure states first — they preempt the jury with an insight screen.
      const failure = roundEndFailure({
        runCounts: state.runCounts,
        testTray: state.trays.test,
        competitionTray: state.trays.competition,
      });
      if (failure) {
        return {
          ...state,
          campaign: {
            ...state.campaign,
            stage: 'insight',
            outcome: { kind: 'lost', reason: failure },
          },
        };
      }

      // Jury tasting of the round's official tray. Qualifiers: whatever the
      // player brought out (Competition, else Service, else Test). The final:
      // ONLY the Competition Kitchen's tray counts (DESIGN.md) — anything
      // else is an empty table to the jury.
      const round = currentRound(state);
      const official =
        round.kind === 'final'
          ? state.trays.competition
          : (state.trays.competition ?? state.trays.service ?? state.trays.test);
      const record: RoundRecord = {
        roundIndex: state.campaign.roundIndex,
        roundLabel: round.label,
        tray: official ?? null,
        verdict: juryVerdict(official),
        secondsSpent: state.clock.durationSeconds - state.clock.secondsLeft,
        // M18 MEA: attach the filed protocol sheet + justification to the
        // round record when a Competition run filed one this round — the jury
        // reveal shows the artifact next to the official tray's map.
        ...(state.protocol
          ? { mea: { sheet: state.protocol, justification: state.justification } }
          : {}),
      };
      return {
        ...state,
        campaign: {
          ...state.campaign,
          stage: 'jury',
          history: [...state.campaign.history, record],
        },
      };
    }

    case 'continueFromJury': {
      if (state.campaign.stage !== 'jury') return state;
      const round = currentRound(state);
      const lastRecord = state.campaign.history[state.campaign.history.length - 1];

      if (round.kind === 'final') {
        // The final's jury score decides the campaign (win bar: FINAL_WIN_MEAN).
        const won = lastRecord.verdict.passed && lastRecord.verdict.score >= FINAL_WIN_MEAN;
        // M18: the persistent baker profile records the finished campaign
        // (played/won/best final score) — save-local, rides the save envelope.
        const profile: BakerProfile = {
          ...state.profile,
          campaignsPlayed: state.profile.campaignsPlayed + 1,
          campaignsWon: state.profile.campaignsWon + (won ? 1 : 0),
          bestFinalScore: Math.max(state.profile.bestFinalScore, lastRecord.verdict.score),
        };
        return {
          ...state,
          profile,
          campaign: {
            ...state.campaign,
            stage: 'campaignEnd',
            outcome: won ? { kind: 'won' } : { kind: 'lost', reason: 'jury' },
          },
        };
      }

      // Qualifier: on to the next round — batter and oven settings survive,
      // the kitchen gets a fresh budget, and the stress rises with the round.
      return freshRound(state, state.campaign.roundIndex + 1);
    }

    case 'restartCampaign': {
      // M18: a plain replay keeps the persistent baker profile (rank/tier/
      // bests survive a restart — they are the player's, not the kitchen's);
      // everything else resets exactly as before (fresh code, M07 semantics).
      return { ...createInitialState(), profile: state.profile };
    }

    case 'setPlayerName': {
      // Store as given (validated by the caller via isValidName); the reducer
      // stays dumb. Either way the decision is made.
      const name = action.name === null ? null : action.name.trim();
      if (state.playerName === name && state.nameDecided) return state;
      return { ...state, playerName: name, nameDecided: true };
    }

    case 'setStartName': {
      // Name-at-start: remember the name as the campaign-end default WITHOUT
      // marking the decision (nameDecided untouched) — "Stay anonymous" at
      // the campaign end still overrides it via setPlayerName(null).
      const name = action.name === null || action.name.trim() === '' ? null : action.name.trim();
      if (state.playerName === name) return state;
      return { ...state, playerName: name };
    }

    case 'assignSaveCode': {
      if (state.saveCode === action.code) return state;
      return { ...state, saveCode: action.code };
    }

    case 'hydrateSave': {
      // The caller validated via coerceGameState; the reducer trusts the shape
      // and replaces the state wholesale (resume = continue the exact game).
      return action.state;
    }

    /* --------------------------------------------------------------------
     * Phase 2: The Franchise (M08). All guards keep the reducer pure and
     * total: wrong-phase or malformed requests are no-ops, never crashes.
     * ------------------------------------------------------------------ */
    case 'enterFranchise': {
      if (state.phase !== 'campaign') return state;
      if (state.campaign.stage !== 'campaignEnd') return state;
      if (state.campaign.outcome?.kind !== 'won') return state;
      const record = state.campaign.history[state.campaign.history.length - 1];
      if (!record?.tray?.cells) return state; // a won final always has a tray; stay honest
      return {
        ...state,
        phase: 'franchise',
        franchise: createFranchiseState(
          record.tray,
          state.batter,
          state.ovenSettings.competition,
        ),
      };
    }

    case 'openCardEditor': {
      const franchise = requireFranchise(state);
      if (!franchise || franchise.stage !== 'handover') return state;
      return withFranchise(state, { ...franchise, stage: 'cardEditor' });
    }

    case 'setCardOvenPinned': {
      const franchise = requireFranchise(state);
      if (!franchise || franchise.stage !== 'cardEditor') return state;
      const card = franchise.cards[action.kitchen];
      return withCard(franchise, state, action.kitchen, {
        ...card,
        // Pinning carries the recipe card's settings in as the starting point.
        // Humidity rebalance: cards pin a mid-size (service-era) kitchen oven,
        // which has no steam knob — the steam value is dropped (0) here too.
        ovenSettings: action.pinned
          ? (card.ovenSettings ?? {
              heat: franchise.playerSettings.heat,
              humidity: 0,
              fan: franchise.playerSettings.fan,
            })
          : null,
      });
    }

    case 'setCardOvenSetting': {
      const franchise = requireFranchise(state);
      if (!franchise || franchise.stage !== 'cardEditor') return state;
      const card = franchise.cards[action.kitchen];
      if (!card.ovenSettings) return state; // freedom allowed: nothing to set
      // No steam knob on the kitchens' service-era ovens: humidity sets on a
      // card are a no-op (stored value stays 0), same rule as the Service oven.
      if (action.key === 'humidity') return state;
      return withCard(franchise, state, action.kitchen, {
        ...card,
        ovenSettings: {
          ...card.ovenSettings,
          [action.key]: clamp0to100(action.value),
        },
      });
    }

    case 'setCardMixExact': {
      const franchise = requireFranchise(state);
      if (!franchise || franchise.stage !== 'cardEditor') return state;
      const card = franchise.cards[action.kitchen];
      return withCard(franchise, state, action.kitchen, { ...card, mixExact: action.exact });
    }

    case 'setCardSpreadExact': {
      const franchise = requireFranchise(state);
      if (!franchise || franchise.stage !== 'cardEditor') return state;
      const card = franchise.cards[action.kitchen];
      return withCard(franchise, state, action.kitchen, { ...card, spreadExact: action.exact });
    }

    case 'sendCards': {
      const franchise = requireFranchise(state);
      if (!franchise || franchise.stage !== 'cardEditor') return state;
      const runs = planRuns(franchise.cards, ROUND_UNIT_SECONDS);
      return withFranchise(state, {
        ...franchise,
        stage: 'baking',
        runs,
        // The iteration's wall time is booked up front: kitchens bake in
        // parallel, so the day costs the slowest kitchen's bake.
        timeSpentSeconds: franchise.timeSpentSeconds + iterationWallSeconds(runs),
      });
    }

    case 'refineCards': {
      const franchise = requireFranchise(state);
      if (!franchise || franchise.stage !== 'comparison') return state;
      if (franchise.iteration >= MAX_CARD_ITERATIONS) return state;
      // M10: leaving a comparison may interpose a pending drift episode
      // (episode 1 after the first, episode 2 after the second comparison);
      // the refine itself applies when no case is due (or once it closes).
      return maybeOpenEpisode(state, 'cardEditor');
    }

    case 'goToGrandFinal': {
      const franchise = requireFranchise(state);
      if (!franchise || franchise.stage !== 'comparison') return state;
      if (!state.certified) return state; // the stamp is the ticket (M09)
      // M10: the grand final concludes a season that has heard BOTH drift
      // episodes — any pending one interposes first.
      // M18: the certified season is counted on ARRIVAL at grandFinal (the
      // wrapper also covers the interposed-episode path below).
      return withGrandFinalArrival(state, maybeOpenEpisode(state, 'grandFinal'));
    }

    /* --------------------------------------------------------------------
     * M10: the "Find the drift" episodes. One interposed episode at a time;
     * wrong accusations never dead-end, skipped cases never re-fire this
     * season, and solving earns the best-practice rule.
     * ------------------------------------------------------------------ */
    case 'beginDriftDeduce': {
      const franchise = requireFranchise(state);
      const active = franchise?.episode.active;
      if (!franchise || franchise.stage !== 'episode' || !active) return state;
      if (active.phase !== 'intro') return state;
      return withFranchise(state, {
        ...franchise,
        episode: { ...franchise.episode, active: { ...active, phase: 'deduce' } },
      });
    }

    case 'accuseDrift': {
      const franchise = requireFranchise(state);
      const active = franchise?.episode.active;
      if (!franchise || franchise.stage !== 'episode' || !active) return state;
      if (active.phase !== 'deduce') return state;
      if (!DRIFT_EPISODES.some((d) => d.id === active.id)) return state; // unknown id: no-op
      const def = driftEpisode(active.id);
      if (accuseVerdict(def, action.kitchen, action.cause) === 'correct') {
        return withFranchise(state, {
          ...franchise,
          episode: {
            ...franchise.episode,
            solved: franchise.episode.solved.includes(active.id)
              ? franchise.episode.solved
              : [...franchise.episode.solved, active.id],
            active: { ...active, phase: 'resolved', lastWrong: null },
          },
        });
      }
      // Wrong: record the attempt — the scene renders the friendly,
      // diagnostic response (wrongResponse) and the player tries again.
      return withFranchise(state, {
        ...franchise,
        episode: {
          ...franchise.episode,
          active: {
            ...active,
            attempts: active.attempts + 1,
            lastWrong: { kitchen: action.kitchen, cause: action.cause },
          },
        },
      });
    }

    case 'skipDriftEpisode':
    case 'continueFromDriftEpisode': {
      const franchise = requireFranchise(state);
      const active = franchise?.episode.active;
      if (!franchise || franchise.stage !== 'episode' || !active) return state;
      const dismiss = action.type === 'skipDriftEpisode';
      // Skip is leaving without solving (intro/deduce); continue is leaving
      // AFTER the resolution. Both close the case, then resume the season —
      // possibly through another pending episode (grand-final path).
      if (dismiss ? active.phase === 'resolved' : active.phase !== 'resolved') return state;
      const progress: DriftEpisodeProgress = dismiss
        ? {
            ...franchise.episode,
            dismissed: franchise.episode.dismissed.includes(active.id)
              ? franchise.episode.dismissed
              : [...franchise.episode.dismissed, active.id],
            active: null,
          }
        : { ...franchise.episode, active: null };
      const cleared = withFranchise(state, { ...franchise, episode: progress });
      // M18: resuming to 'grandFinal' after an episode counts the certified
      // season exactly once (arrival-based, see withGrandFinalArrival).
      return withGrandFinalArrival(state, maybeOpenEpisode(cleared, progress.resume));
    }

    /* --------------------------------------------------------------------
     * UI preferences (M14). Plain flags the shell reads; the reducer only
     * stores them so they ride the save (local + cloud) for free.
     * ------------------------------------------------------------------ */
    case 'setTourSeen': {
      if (state.tourSeen) return state;
      return { ...state, tourSeen: true };
    }

    case 'setFranchiseTourSeen': {
      if (state.franchiseTourSeen) return state;
      return { ...state, franchiseTourSeen: true };
    }

    case 'setReadAloud': {
      if (state.readAloud === action.on) return state;
      return { ...state, readAloud: action.on };
    }

    case 'setSoundOn': {
      if (state.soundOn === action.on) return state;
      return { ...state, soundOn: action.on };
    }

    case 'setAvatar': {
      const avatar = mergeAvatarChoice(state.avatar, action.patch);
      if (
        avatar.skin === state.avatar.skin &&
        avatar.hair === state.avatar.hair &&
        avatar.hairColor === state.avatar.hairColor &&
        avatar.apron === state.avatar.apron
      ) {
        return state;
      }
      return { ...state, avatar };
    }

    /* --------------------------------------------------------------------
     * M18: MEA artifact text + progression (startNextTier). All pure data
     * rides the save; nothing here is ever scored (formative, draft #4).
     * ------------------------------------------------------------------ */
    case 'setProtocolNote': {
      const note = clampMeaText(action.note);
      if (state.protocolNote === note) return state;
      return { ...state, protocolNote: note };
    }

    case 'setJustification': {
      const text = clampMeaText(action.text);
      const justification = text === '' ? null : text;
      if (state.justification === justification) return state;
      return { ...state, justification };
    }

    case 'startNextTier': {
      // Replay tiers: only from a finished campaign, only while a defined
      // tier remains. Fresh kitchen + fresh continue code (M07 restart
      // semantics); the profile carries over with tier + 1.
      const stage = state.campaign.stage;
      if (stage !== 'campaignEnd' && stage !== 'insight') return state;
      if (state.profile.tier >= MAX_TIER) return state;
      return {
        ...createInitialState(),
        profile: { ...state.profile, tier: state.profile.tier + 1 },
      };
    }

    default: {
      // Exhaustiveness guard: a new action variant must be handled above.
      const _never: never = action;
      throw new Error(`gameReducer: unknown action ${JSON.stringify(_never)}`);
    }
  }
}

/* ============================================================================
 * PURE HELPERS (used by scenes and the shell)
 * ========================================================================== */

/**
 * Round budget already spent, converted back to ratio units. Rounded to 6
 * decimals purely as float hygiene: with a turbo factor like 3 the clock
 * values are non-representable fractions, and an unrounded 9.999…≈10 would
 * wrongly refuse the last affordable run. Normal play (factor 1) is exact.
 */
export function spentUnits(state: GameState): number {
  const raw = (state.clock.durationSeconds - state.clock.secondsLeft) / ROUND_UNIT_SECONDS;
  return Math.round(raw * 1e6) / 1e6;
}

/** Whether the round's budget is fully spent (the kitchen time is up). */
export function isRoundOver(state: GameState): boolean {
  return state.clock.secondsLeft <= 0;
}

/**
 * Whether ANY oven can still be afforded. Below the Test Oven's cost there is
 * nothing left to learn from — the shell hands the round to the jury instead
 * of a dead end (endRound → jury tasting / failure state).
 */
export function canRunAnyOven(state: GameState): boolean {
  return canAfford('test', spentUnits(state));
}

/** Whether the given oven can still start a run right now. */
export function canStartRun(state: GameState, oven: OvenKind): boolean {
  return (
    state.campaign.stage === 'kitchen' &&
    state.runs[oven] === undefined &&
    canAfford(oven, spentUnits(state))
  );
}

/** Whether the player may serve the current round to the jury right now. */
export function canServeToJury(state: GameState): boolean {
  return state.campaign.stage === 'kitchen' && Object.keys(state.runs).length === 0;
}

/**
 * The round the campaign is currently in (Qualifier 1, 2, or The Final) —
 * M18: tier-aware, so replay tiers raise the qualifiers' rush + event copy
 * while the final stays at its tuned shipped definition. Tier 1 returns the
 * shipped ROUNDS entry byte-identical.
 */
export function currentRound(state: GameState): RoundDef {
  return tierRoundForIndex(state.campaign.roundIndex, state.profile.tier);
}

/** The most recent jury verdict record, if any — the feedback loop's source. */
export function latestRecord(state: GameState): RoundRecord | null {
  const history = state.campaign.history;
  return history.length > 0 ? history[history.length - 1] : null;
}

/* ============================================================================
 * SAVE/RESUME VALIDATION (M06)
 * ========================================================================== */

/** Canonical continue-code shape — mirrors CODE_PATTERN in saveService.ts. */
const SAVE_CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{4}$/;

const OVEN_KINDS = ['test', 'service', 'competition'] as const;
const CAMPAIGN_STAGES = ['kitchen', 'jury', 'insight', 'campaignEnd'] as const;

function asClampedNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : fallback;
}

/**
 * Validate one oven's stored settings. Humidity rebalance migration rule
 * (documented in DECISIONS.md): humidity is a Competition-Kitchen-only knob
 * now, so a Service oven's stored humidity is DROPPED (coerced to 0) — the
 * value is inert in the sim but keeping it would be a lie in the save; the
 * Competition Kitchen's humidity passes through unchanged.
 */
function asOvenSettings(value: unknown, oven: AdjustableOven): OvenSettings {
  const o = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  return {
    heat: asClampedNumber(o.heat, 0),
    humidity: oven === 'competition' ? asClampedNumber(o.humidity, 0) : 0,
    fan: asClampedNumber(o.fan, 0),
  };
}

function asPlainObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * M17 butter/eggs split — the save migration. Pre-split saves carry ONE
 * combined `binder` knob (the old BatterParams); the split maps it
 * deterministically to the two new knobs:
 *
 *     butter = round(b / 2),  eggs = b − butter
 *
 * so the pair always sums to the old binder value and the old ideal binder 25
 * lands exactly on the new ideal pair (eggs 12 / butter 13). Fresh saves carry
 * `eggs` + `butter` directly; when both shapes appear the NEW shape wins and
 * `binder` is ignored. Returns null when neither shape is present (corrupt).
 */
function migrateBatter(raw: Record<string, unknown>): BatterParams | null {
  if (
    typeof raw.chocolate !== 'number' ||
    typeof raw.flour !== 'number' ||
    typeof raw.evenness !== 'number'
  ) {
    return null;
  }
  if (typeof raw.eggs === 'number' && typeof raw.butter === 'number') {
    return {
      chocolate: asClampedNumber(raw.chocolate, 0),
      flour: asClampedNumber(raw.flour, 0),
      eggs: asClampedNumber(raw.eggs, 0),
      butter: asClampedNumber(raw.butter, 0),
      evenness: asClampedNumber(raw.evenness, 0),
    };
  }
  if (typeof raw.binder === 'number') {
    const binder = asClampedNumber(raw.binder, 0);
    const butter = Math.round(binder / 2);
    return {
      chocolate: asClampedNumber(raw.chocolate, 0),
      flour: asClampedNumber(raw.flour, 0),
      eggs: binder - butter,
      butter,
      evenness: asClampedNumber(raw.evenness, 0),
    };
  }
  return null;
}

/**
 * Validate + normalize an untrusted save payload into a GameState. Returns
 * null when an essential piece is missing or malformed — the caller shows an
 * honest error instead of hydrating a broken kitchen. Field-level values are
 * clamped/normalized (0–100 knobs, known stage/oven names) so a slightly
 * stale or hand-edited save still hydrates into a playable state; trays are
 * the sim's own serializable output and pass through after a shape check.
 */
export function coerceGameState(raw: unknown): GameState | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = asPlainObject(raw);

  const batterRaw = asPlainObject(r.batter);
  const batter = migrateBatter(batterRaw); // M17: binder → eggs/butter migration lives here
  if (!batter) return null;

  const settingsRaw = asPlainObject(r.ovenSettings);
  if (!settingsRaw.service || !settingsRaw.competition) return null;
  const ovenSettings: Record<AdjustableOven, OvenSettings> = {
    service: asOvenSettings(settingsRaw.service, 'service'), // humidity dropped → 0 (migration rule above)
    competition: asOvenSettings(settingsRaw.competition, 'competition'),
  };

  const clockRaw = asPlainObject(r.clock);
  if (
    typeof clockRaw.secondsLeft !== 'number' ||
    typeof clockRaw.durationSeconds !== 'number' ||
    clockRaw.secondsLeft < 0 ||
    clockRaw.durationSeconds <= 0
  ) {
    return null;
  }

  const campaignRaw = asPlainObject(r.campaign);
  const stage = campaignRaw.stage;
  if (
    typeof campaignRaw.roundIndex !== 'number' ||
    !Number.isInteger(campaignRaw.roundIndex) ||
    campaignRaw.roundIndex < 0 ||
    campaignRaw.roundIndex >= ROUNDS.length ||
    typeof stage !== 'string' ||
    !(CAMPAIGN_STAGES as readonly string[]).includes(stage) ||
    !Array.isArray(campaignRaw.history)
  ) {
    return null;
  }
  const outcomeRaw = campaignRaw.outcome;
  let outcome: CampaignOutcome | null = null;
  if (outcomeRaw !== null && outcomeRaw !== undefined) {
    const kind = asPlainObject(outcomeRaw).kind;
    if (kind === 'won') {
      outcome = { kind: 'won' };
    } else if (kind === 'lost') {
      outcome = { kind: 'lost', reason: asPlainObject(outcomeRaw).reason as FailureKind | 'jury' };
    } else {
      return null;
    }
  }
  const history = campaignRaw.history.map((entry) => {
    const e = asPlainObject(entry);
    const tray = e.tray === null || e.tray === undefined ? null : asPlainObject(e.tray).cells ? (e.tray as Tray) : null;
    // M18: the MEA artifact is optional — pre-M18 saves have none; a corrupt
    // artifact is dropped (the round stays playable, the panel just hides).
    const mea = coerceMeaArtifact(e.mea);
    return {
      roundIndex: typeof e.roundIndex === 'number' ? e.roundIndex : 0,
      roundLabel: typeof e.roundLabel === 'string' ? e.roundLabel : '',
      tray,
      verdict: e.verdict as JuryVerdict,
      // Pre-M07 saves have no per-round seconds — coerce to 0 (honest: the
      // duration of a resumed old campaign under-reports, never overclaims).
      secondsSpent:
        typeof e.secondsSpent === 'number' && Number.isFinite(e.secondsSpent) && e.secondsSpent >= 0
          ? e.secondsSpent
          : 0,
      ...(mea ? { mea } : {}),
    } satisfies RoundRecord;
  });

  // Board name (M07): null = undecided/anonymous; a stored string must
  // satisfy the same client whitelist the input validated (NAME_PATTERN) —
  // anything malformed falls back to null instead of reaching the board.
  const playerName =
    typeof r.playerName === 'string' &&
    r.playerName.trim().length >= 2 &&
    NAME_PATTERN.test(r.playerName.trim())
      ? r.playerName.trim().slice(0, NAME_MAX)
      : null;
  const nameDecided = r.nameDecided === true;

  const lastOven =
    typeof r.lastOven === 'string' && (OVEN_KINDS as readonly string[]).includes(r.lastOven)
      ? (r.lastOven as OvenKind)
      : null;
  const saveCode =
    typeof r.saveCode === 'string' && SAVE_CODE_PATTERN.test(r.saveCode) ? r.saveCode : null;

  // Trays must at least be { cells: array } (the sim's serializable output);
  // countdowns/counts must be numbers. Anything else = corrupt save → reject
  // rather than hydrate something the map/jury scenes would crash on.
  const traysRaw = asPlainObject(r.trays);
  const trays: GameState['trays'] = {};
  for (const oven of OVEN_KINDS) {
    const tray = traysRaw[oven];
    if (tray === undefined || tray === null) continue;
    if (!Array.isArray(asPlainObject(tray).cells)) return null;
    trays[oven] = tray as GameState['trays'][OvenKind];
  }
  const asNumbers = (value: unknown): Record<string, number> | null => {
    const out: Record<string, number> = {};
    for (const [key, num] of Object.entries(asPlainObject(value))) {
      if (typeof num !== 'number' || !Number.isFinite(num) || num < 0) return null;
      out[key] = num;
    }
    return out;
  };
  const runs = asNumbers(r.runs);
  const runCounts = asNumbers(r.runCounts);
  if (runs === null || runCounts === null) return null;

  // Phase (M08): pre-M08 saves have no `phase` — they are Phase 1 campaigns.
  const phase: GamePhase = r.phase === 'franchise' ? 'franchise' : 'campaign';

  // Certification stamp (M09): pre-M09 saves have no `certified` — false.
  const certified = r.certified === true;

  // Tour + read-aloud preferences (M14): pre-M14 saves have none of them —
  // false everywhere (an old campaign gets the tour once, on its next
  // kitchen visit; read-aloud stays off until the player asks for it).
  const tourSeen = r.tourSeen === true;
  const franchiseTourSeen = r.franchiseTourSeen === true;
  const readAloud = r.readAloud === true;
  // Sound preference (M11): pre-M11 saves have no `soundOn` — false, i.e.
  // sound stays OFF (STYLE.md §8 default) for old saves too.
  const soundOn = r.soundOn === true;

  // Baker avatar (M12 + wiring session): pre-matrix saves have no `avatar`
  // (default) or a NUMBER (old 6-variant index → nearest preset via
  // LEGACY_AVATAR_MAP); the new object form is field-clamped. Garbage coerces
  // to the default rather than rejecting the whole save.
  const avatar = coerceAvatar(r.avatar);

  // M18 MEA draft fields: pre-M18 saves have none — empty note, no filed
  // sheet, no justification. Strings clamp to MEA_TEXT_MAX; a corrupt sheet
  // coerces to null (the round stays playable, the artifact just doesn't show).
  const protocolNote = clampMeaText(r.protocolNote);
  const protocol = coerceProtocolSheet(r.protocol);
  const justificationRaw = clampMeaText(r.justification);
  const justification = justificationRaw === '' ? null : justificationRaw;

  // M18 persistent baker profile: pre-M18 saves coerce to DEFAULT_PROFILE
  // (tier 1, zeroes); garbage clamps into honest ranges.
  const profile = coerceBakerProfile(r.profile);

  // Franchise state (M08): null throughout Phase 1; a saved Phase 2 state is
  // validated at least as far as the franchise scenes read it — anything
  // shallower would crash FranchiseShell, so reject the save instead.
  let franchise: FranchiseState | null = null;
  if (r.franchise !== null && r.franchise !== undefined) {
    const f = asPlainObject(r.franchise);
    const FRANCHISE_STAGES = ['handover', 'cardEditor', 'baking', 'comparison', 'episode', 'grandFinal'];
    const asCard = (value: unknown): InstructionCard | null => {
      const c = asPlainObject(value);
      if (typeof c.mixExact !== 'boolean' || typeof c.spreadExact !== 'boolean') return null;
      if (c.ovenSettings === null) return { ovenSettings: null, mixExact: c.mixExact, spreadExact: c.spreadExact };
      const s = asPlainObject(c.ovenSettings);
      if (
        typeof s.heat !== 'number' ||
        typeof s.humidity !== 'number' ||
        typeof s.fan !== 'number'
      ) {
        return null;
      }
      // Humidity rebalance migration: instruction cards pin a mid-size
      // (service-era) kitchen oven, which has no steam knob — a carried-over
      // humidity value coerces to 0 (dropped), exactly like the Service
      // oven's own settings above.
      return {
        ovenSettings: {
          heat: asClampedNumber(s.heat, 0),
          humidity: 0,
          fan: asClampedNumber(s.fan, 0),
        },
        mixExact: c.mixExact,
        spreadExact: c.spreadExact,
      };
    };
    const asRun = (value: unknown): FranchiseRun | null => {
      const run = asPlainObject(value);
      if (
        !kitchenIds().includes(run.kitchen as KitchenId) ||
        typeof run.secondsLeft !== 'number' ||
        typeof run.durationSeconds !== 'number' ||
        !Array.isArray(run.comments)
      ) {
        return null;
      }
      if (run.tray !== null && run.tray !== undefined && !Array.isArray(asPlainObject(run.tray).cells)) {
        return null;
      }
      return run as unknown as FranchiseRun;
    };
    const cards: Partial<Record<KitchenId, InstructionCard>> = {};
    const cardRaw = asPlainObject(f.cards);
    for (const id of kitchenIds()) {
      const card = asCard(cardRaw[id]);
      if (card === null) return null;
      cards[id] = card;
    }
    if (
      !FRANCHISE_STAGES.includes(f.stage as string) ||
      typeof f.iteration !== 'number' ||
      !Number.isInteger(f.iteration) ||
      f.iteration < 1 ||
      f.iteration > MAX_CARD_ITERATIONS ||
      typeof f.timeSpentSeconds !== 'number' ||
      !Array.isArray(asPlainObject(f.playerTray).cells) ||
      asPlainObject(f.playerBatter) === null ||
      asPlainObject(f.playerSettings) === null ||
      !Array.isArray(f.results)
    ) {
      return null;
    }
    // M17: a mid-franchise save predating the split carries the old combined
    // `binder` inside the recipe card's batter — migrate it exactly like the
    // top-level batter, so re-baking in a resumed Phase 2 never feeds the sim
    // undefined knobs (runSimulation rejects those).
    const playerBatter = migrateBatter(asPlainObject(f.playerBatter));
    if (!playerBatter) return null;
    const runsOut: FranchiseState['runs'] = {};
    const runsRaw = asPlainObject(f.runs);
    for (const [id, value] of Object.entries(runsRaw)) {
      if (value === null || value === undefined) continue;
      const run = asRun(value);
      if (run === null) return null;
      runsOut[id as KitchenId] = run;
    }
    // Scored iteration history (M09): every filed result must be complete —
    // all four cards, all four LANDED runs, a wall time — or the comparison
    // and grand-final scenes would crash or hang on a corrupt save.
    const asIteration = (value: unknown): FranchiseIteration | null => {
      const it = asPlainObject(value);
      if (
        typeof it.index !== 'number' ||
        !Number.isInteger(it.index) ||
        it.index < 1 ||
        it.index > MAX_CARD_ITERATIONS ||
        typeof it.wallSeconds !== 'number' ||
        !Number.isFinite(it.wallSeconds) ||
        it.wallSeconds < 0
      ) {
        return null;
      }
      const itCards: Partial<Record<KitchenId, InstructionCard>> = {};
      const itCardsRaw = asPlainObject(it.cards);
      for (const id of kitchenIds()) {
        const card = asCard(itCardsRaw[id]);
        if (card === null) return null;
        itCards[id] = card;
      }
      const itRuns: Partial<Record<KitchenId, FranchiseRun>> = {};
      const itRunsRaw = asPlainObject(it.runs);
      for (const id of kitchenIds()) {
        const run = asRun(itRunsRaw[id]);
        if (run === null || !run.tray) return null; // a filed iteration's trays have landed
        itRuns[id] = run;
      }
      // The scores are optional (M08 saves predate scoring) but never garbage.
      const scoreOk = (v: unknown) => v === undefined || (typeof v === 'number' && Number.isFinite(v));
      if (!scoreOk(it.reproducibility) || !scoreOk(it.fidelity)) return null;
      return {
        index: it.index,
        cards: itCards as FranchiseIteration['cards'],
        runs: itRuns as FranchiseIteration['runs'],
        wallSeconds: it.wallSeconds,
        ...(it.reproducibility !== undefined && { reproducibility: it.reproducibility as number }),
        ...(it.fidelity !== undefined && { fidelity: it.fidelity as number }),
      };
    };
    const results: FranchiseIteration[] = [];
    for (const entry of f.results) {
      const filed = asIteration(entry);
      if (filed === null) return null;
      results.push(filed);
    }
    // A comparison/grand-final stage with NO filed result is a blank, stuck
    // screen; and the grand final without the stamp is unreachable state —
    // both corrupt (hand-edit only), so fall back honestly.
    const rawStage = f.stage as string;
    if ((rawStage === 'comparison' || rawStage === 'grandFinal') && results.length === 0) {
      return null;
    }
    // M10: drift-episode progress. Pre-M10 saves carry no `episode` — fresh
    // progress (their season simply hasn't heard a case yet). A corrupt
    // progress blob is rejected like any other malformed piece.
    const episodeProgress =
      f.episode === null || f.episode === undefined
        ? freshDriftEpisodeProgress()
        : coerceDriftEpisodeProgress(f.episode);
    if (episodeProgress === null) return null;
    // An episode stage with NO open episode is a blank, stuck screen.
    if (rawStage === 'episode' && !episodeProgress.active) return null;
    const franchiseStage = (
      rawStage === 'grandFinal' && !certified ? 'comparison' : rawStage
    ) as FranchiseState['stage'];
    franchise = {
      ...(f as unknown as FranchiseState),
      stage: franchiseStage,
      iteration: f.iteration,
      timeSpentSeconds: f.timeSpentSeconds,
      playerBatter, // M17: migrated (binder → eggs/butter) — see above
      cards: cards as FranchiseState['cards'],
      runs: runsOut,
      results,
      episode: episodeProgress, // M10
    };
  }

  return {
    saveCode,
    playerName,
    nameDecided,
    phase,
    certified,
    tourSeen,
    franchiseTourSeen,
    readAloud,
    soundOn,
    avatar,
    protocolNote, // M18
    protocol, // M18
    justification, // M18
    profile, // M18
    batter,
    ovenSettings,
    trays,
    lastOven,
    runs: runs as GameState['runs'],
    runCounts: runCounts as GameState['runCounts'],
    clock: {
      secondsLeft: clockRaw.secondsLeft,
      durationSeconds: clockRaw.durationSeconds,
    },
    campaign: {
      roundIndex: campaignRaw.roundIndex,
      stage: stage as CampaignStage,
      outcome,
      history,
    },
    franchise,
  };
}

/* ============================================================================
 * SCOREBOARD ENTRY (M07) — pure assembly of the row a campaign posts
 * ========================================================================== */

/**
 * The ScoreEntry this campaign posts to the board at campaignEnd (one INSERT
 * per finished campaign — docs/scoreboard-design.md §1). null when there is
 * nothing to post: no continue code (crypto-less env — no identity) or no
 * finished round. `name` is the decided board name (null = anonymous).
 */
export function buildScoreEntry(state: GameState): ScoreEntry | null {
  if (!state.saveCode) return null;
  const history = state.campaign.history;
  const last = history[history.length - 1];
  if (!last) return null;
  // The win bar (FINAL_WIN_MEAN = 70) applies uniformly to qualifiers too —
  // the simplest sensible rule, per the M07 groundwork decision.
  const roundsWon = history.filter((r) => r.verdict.score >= FINAL_WIN_MEAN).length;
  return {
    code: state.saveCode,
    name: state.playerName,
    finalScore: last.verdict.score,
    roundsWon,
    roundsLost: history.length - roundsWon,
    durationSeconds: history.reduce((sum, r) => sum + r.secondsSpent, 0),
    // The M07-handoff contract: the certification stamp rides the entry. At
    // campaignEnd it is always false (Phase 2 hasn't run); the grand final
    // reposts the same result with the stamp earned (App.tsx).
    certification: state.certified,
  };
}

/* ============================================================================
 * REACT WIRING (context + hook — no JSX in this file)
 * ========================================================================== */

/**
 * Context carrying the game state and its dispatcher. The Provider ELEMENT
 * lives in App.tsx (scene-builder's job); this module only declares it.
 */
export const GameContext = createContext<{
  state: GameState;
  dispatch: Dispatch<GameAction>;
} | null>(null);

/**
 * Read the game state and dispatch actions. Throws a helpful error when used
 * outside a GameContext.Provider — a missing provider is a wiring bug, not a
 * silent default.
 */
export function useGame(): { state: GameState; dispatch: Dispatch<GameAction> } {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error(
      'useGame must be used inside <GameContext.Provider> (App.tsx wires it with useReducer(gameReducer, initialState)).',
    );
  }
  return ctx;
}

/* ============================================================================
 * PURE HELPER: Test Oven insights (plain English, no chemistry)
 * ========================================================================== */

/** Distance of one knob from its ideal value. */
function gapFromIdeal(value: number, ideal: number): number {
  return Math.abs(value - ideal);
}

/**
 * Plain-English reasons why the Test Oven piece turned out as it did.
 * Derived ONLY from the batter, the tray diagnostics and the baked cell's
 * comment (all of which the sim already produced) — no new science here.
 * Always returns 2–4 short strings, ready for an InsightCard.
 */
export function testRunInsights(batter: BatterParams, tray: Tray): string[] {
  const insights: string[] = [];
  const d = tray.diagnostics;

  // Nothing baked: the only honest thing to say.
  if (d.bakedCells === 0 || d.meanScore === null) {
    return ['The oven came back empty — no piece to taste this time.'];
  }

  const comment = tray.cells.find((cell) => cell.score !== null)?.comment ?? '';

  // 1) What the piece is, straight from the sim's own comment vocabulary.
  if (comment === CELL_COMMENTS.offBalance) {
    // Name the knob that wandered farthest from the ideal blend.
    const gaps: Array<[string, number]> = [
      ['chocolate', gapFromIdeal(batter.chocolate, IDEAL_RECIPE.chocolate)],
      ['flour', gapFromIdeal(batter.flour, IDEAL_RECIPE.flour)],
      ['eggs', gapFromIdeal(batter.eggs, IDEAL_RECIPE.eggs)],
      ['butter', gapFromIdeal(batter.butter, IDEAL_RECIPE.butter)],
    ];
    gaps.sort((a, b) => b[1] - a[1]);
    insights.push(
      `The mix drifted far from the ideal brownie — the ${gaps[0][0]} is way off.`,
    );
  } else if (comment === CELL_COMMENTS.fudgyJustRight) {
    insights.push('Chocolate is in charge — rich and fudgy, just like you mixed it.');
  } else if (comment === CELL_COMMENTS.cakeyJustRight) {
    insights.push('Flour is in charge — light and cakey, just like you mixed it.');
  } else if (
    comment === CELL_COMMENTS.evenCrumb ||
    comment === CELL_COMMENTS.perfectBite
  ) {
    insights.push('A nicely balanced mix — the ideal brownie lives around here.');
  }

  // 2) Spreading evenness: the Test Oven forgives, bigger ovens will not.
  if (batter.evenness < EVENNESS_WARN_BELOW) {
    insights.push(
      'Your spreading was patchy — this little oven forgave it, bigger ovens won’t.',
    );
  }

  // 3) The verdict, straight from the tray's mean score.
  const mean = d.meanScore;
  if (mean >= VERDICT_GREAT_MIN) {
    insights.push('That’s a keeper — the little oven loved this piece.');
  } else if (mean >= VERDICT_OK_MIN) {
    insights.push('Close to ideal — a small tweak to the mix will polish it.');
  } else {
    insights.push('Well off the ideal recipe — nudge the mix back toward balance.');
  }

  // Cap at 4 lines (helper contract: 2–4 short strings).
  return insights.slice(0, 4);
}
