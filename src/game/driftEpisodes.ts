/**
 * BenchBake — M10: the two "Find the drift" episodes.
 *
 * Short detective episodes inside Phase 2 (PHASE2.md "Challenge episodes"):
 * one franchise kitchen has silently drifted; the player compares the
 * calibration-day maps, reads the staff comments, and names BOTH the culprit
 * kitchen and the cause. Each solved case teaches one real best-practice
 * rule (PHASE2.md's rule list) on a summary screen that stays available for
 * the rest of the season.
 *
 * Contract anchors:
 *   - NO new simulation code paths: an episode's trays come from the same
 *     runFranchiseKitchen → runSimulation path as every franchise bake. The
 *     episode flips ONE flag on the culprit's kitchen profile
 *     (franchise.ts `episodeDrift`) for that bake only — a silent drift
 *     defeats even a fully pinned instruction card, which is exactly the
 *     lesson. Certification iterations never set the flag, so their trays
 *     (and the fragile-recipe guarantees that ride on them) are untouched.
 *   - Fair deduction: the culprit's identity is readable from the maps (its
 *     tray is the odd one out against the pack and against the card), and
 *     the CAUSE is readable from the culprit's staff comments. A reader who
 *     has never seen the answer can solve both episodes from what is on the
 *     screen — no guessing.
 *   - Wrong accusations are friendly and diagnostic, never a dead end: the
 *     response says WHAT the maps actually show and points back to the
 *     evidence (escalating slightly on repeat misses, so no player is stuck
 *     past the ≈2-minute-per-episode pacing budget).
 *
 * Episode days: kitchen seeds hash (kitchen, day, recipe) — episodes bake on
 * their own days (101, 102) so their trays are a fixed, deterministic noise
 * pattern distinct from every certification iteration (1–3), whichever point
 * of the season the episode fires at.
 *
 * Pure module: no React/DOM, no Math.random, no Date.now.
 */

import {
  exactCard,
  kitchenIds,
  kitchenProfile,
  runFranchiseKitchen,
  withEpisodeDrift,
  type FranchiseState,
  type InstructionCard,
  type KitchenId,
  type KitchenProfile,
} from './franchise';
import type { GameState } from './store';
import type { Tray } from './simulation';

/* ============================================================================
 * TYPES
 * ========================================================================== */

/** The causes a player can name for a drift. Same vocabulary in both episodes:
 *  by episode 2 the player reads maps with the signature→cause skill from
 *  episode 1 (heat moves a whole tray together; prep scatters it). */
export type DriftCause = 'ovenHot' | 'ovenCold' | 'spread' | 'mix';

export type DriftEpisodeId = 'thermostat' | 'trayCoating';

/** One episode's content — all copy plain-English, staff-voiced. */
export interface DriftEpisodeDef {
  id: DriftEpisodeId;
  /** Which comparison's departure triggers the episode (1-based). */
  triggerAfterComparison: number;
  /** The kitchen that has silently drifted. */
  culprit: KitchenId;
  /** The episode's own bake day (seed input — distinct from iterations 1–3). */
  day: number;
  /** The correct cause. */
  cause: DriftCause;
  /** The drift flipped onto the culprit's profile for the episode's bake. */
  drift: { settings?: { heat?: number; humidity?: number; fan?: number }; batter?: { chocolate?: number; flour?: number; eggs?: number; butter?: number; evenness?: number } };
  /** Intro screen story. */
  title: string;
  intro: string;
  /** The culprit's staff comments — the fair CAUSE signal (with the map). */
  culpritComments: string[];
  /** The healthy kitchens' morning notes — they anchor "normal for us". */
  calmComments: Record<KitchenId, string>;
  /** Map-reading hint used for the first wrong accusation (per episode). */
  gentleHint: string;
  /** What actually happened, told plainly (resolution screen). */
  reveal: string;
  /** The best-practice rule this case teaches. */
  rule: { title: string; body: string };
}

/** Per-season episode bookkeeping (pure, serializable, save/resume-safe). */
export interface DriftEpisodeProgress {
  /** Episodes whose rule was earned — the best-practices screen lists these. */
  solved: DriftEpisodeId[];
  /** Episodes skipped without solving (their rule stays locked). */
  dismissed: DriftEpisodeId[];
  /** The episode currently interposed, if any. */
  active: ActiveDriftEpisode | null;
  /** Where the season returns to once no episode is pending. */
  resume: 'cardEditor' | 'grandFinal';
}

export interface ActiveDriftEpisode {
  id: DriftEpisodeId;
  phase: 'intro' | 'deduce' | 'resolved';
  /** The calibration-day bakes: tray + staff comments per kitchen. */
  bakes: Record<KitchenId, DriftBake>;
  /** Wrong accusations so far (escalating hint scaffolding). */
  attempts: number;
  /** The latest wrong accusation, for the diagnostic response. */
  lastWrong: { kitchen: KitchenId; cause: DriftCause } | null;
}

export interface DriftBake {
  tray: Tray;
  comments: string[];
}

/* ============================================================================
 * CONTENT — the two episodes
 * ========================================================================== */

/** The shared cause vocabulary (labels shown on the accusation buttons). */
export const DRIFT_CAUSES: ReadonlyArray<{ id: DriftCause; label: string }> = [
  { id: 'ovenHot', label: 'Their oven heats hotter than the dial says' },
  { id: 'ovenCold', label: 'Their oven heats cooler than the dial says' },
  { id: 'spread', label: 'Their tray prep changed — the pieces bake unevenly now' },
  { id: 'mix', label: 'They quietly changed the mix' },
];

export const DRIFT_EPISODES: readonly DriftEpisodeDef[] = [
  {
    id: 'thermostat',
    triggerAfterComparison: 1,
    culprit: 'corner',
    day: 101,
    cause: 'ovenHot',
    drift: { settings: { heat: 25 } },
    title: 'A too-dark morning',
    intro:
      'Quiet Tuesday at the franchise. For today only, every kitchen was asked for a calibration bake — your recipe card, followed to the letter: same mix, same spreading, same oven instructions. Yet one kitchen’s tray came back telling a different story than the other three. Compare the maps, read the staff notes, and name the drift.',
    culpritComments: [
      'Odd morning — the dial reads exactly where it always does, but the tray came out dark all over.',
      'We changed nothing, we swear. Same pans, same card, same everything.',
    ],
    calmComments: {
      corner: '', // the culprit never uses its calm line
      butter:
        'Dark edges like always — that is just our old oven saying hello. Nothing new today.',
      mill: 'Damp air in here like every week, but the tray matches the card. No surprises.',
      sunny: 'Light and even, done on time — the fan behaved itself today.',
    },
    gentleHint:
      'Compare every map with yours, piece by piece: one kitchen’s tray came out darker ALL OVER — every piece moved the same way.',
    reveal:
      'The Corner Crumb’s tidy oven has a tired thermostat: the dial said one thing, the oven did another — all morning, on every tray, while everyone trusted the number on the dial.',
    rule: {
      title: 'Calibrate your equipment',
      body: 'A dial you haven’t checked is a guess you’re baking with. Check your tools against something you trust — then the same card means the same bake in every kitchen.',
    },
  },
  {
    id: 'trayCoating',
    triggerAfterComparison: 2,
    culprit: 'mill',
    day: 102,
    cause: 'spread',
    drift: { batter: { evenness: -45 } },
    title: 'The patchy tray',
    intro:
      'Another calibration morning: every kitchen, your card, to the letter. The spreading was pinned, the mix was pinned — and yet one kitchen’s tray came back scattered, pale pieces beside dark ones. Something in their kitchen changed, and nobody wrote it down. Find the kitchen, and name what changed.',
    culpritComments: [
      'First week on the re-coated trays — pieces come out uneven now: pale in spots, dark in others.',
      'Same batter, same spreading as the card says — we would have told you if we had changed anything.',
    ],
    calmComments: {
      corner: 'Checked twice against the card — our tidy little oven behaved. No surprises.',
      butter:
        'Dark edges like always — that is just our old oven saying hello. Nothing new today.',
      mill: '', // the culprit never uses its calm line
      sunny: 'Light, crisp, even — the fan makes these calibration days easy.',
    },
    gentleHint:
      'Compare every map with yours, piece by piece: one kitchen’s tray SCATTERED — pale pieces and dark pieces from the very same batter.',
    reveal:
      'The Old Mill’s old trays were re-coated last week — a quick fix nobody wrote down. The new coating grabs unevenly, the batter spreads unevenly, and the card was followed perfectly the whole time.',
    rule: {
      title: 'Document everything; don’t improvise',
      body: 'A change nobody recorded is a change nobody can trace — the maps stop meaning the same thing. Every tool, tray and habit that differs from the card goes in the book.',
    },
  },
];

/** The episode definition for an id (throws on an unknown id — wiring bug). */
export function driftEpisode(id: DriftEpisodeId): DriftEpisodeDef {
  const def = DRIFT_EPISODES.find((d) => d.id === id);
  if (!def) throw new Error(`driftEpisodes: unknown episode id "${id}"`);
  return def;
}

/* ============================================================================
 * THE EPISODE'S BAKES (same franchise path — the drift is a profile flag)
 * ========================================================================== */

/**
 * The calibration-day bake for one kitchen: the recipe card followed to the
 * letter (fully pinned card — the controlled comparison), through the ONE
 * unchanged franchise bake path. The culprit's profile carries the episode's
 * drift flag; nobody else's does. Deterministic: same season → same trays.
 */
function episodeBake(def: DriftEpisodeDef, kitchen: KitchenId, playerBatter: FranchiseState['playerBatter'], playerSettings: FranchiseState['playerSettings']): DriftBake {
  const profile: KitchenProfile =
    kitchen === def.culprit
      ? withEpisodeDrift(kitchenProfile(kitchen), def.drift)
      : kitchenProfile(kitchen);
  const card: InstructionCard = exactCard(playerSettings);
  const tray = runFranchiseKitchen(profile, card, def.day, playerBatter);
  const comments =
    kitchen === def.culprit ? def.culpritComments : [def.calmComments[kitchen]];
  return { tray, comments };
}

/** All four calibration-day bakes for one episode. */
export function episodeBakes(def: DriftEpisodeDef, playerBatter: FranchiseState['playerBatter'], playerSettings: FranchiseState['playerSettings']): Record<KitchenId, DriftBake> {
  const bakes = {} as Record<KitchenId, DriftBake>;
  for (const id of kitchenIds()) {
    bakes[id] = episodeBake(def, id, playerBatter, playerSettings);
  }
  return bakes;
}

/* ============================================================================
 * THE ACCUSATION (pure verdict + the friendly, diagnostic wrong response)
 * ========================================================================== */

/** Verdict for one accusation: correct / wrong kitchen / right kitchen, wrong cause. */
export function accuseVerdict(def: DriftEpisodeDef, kitchen: KitchenId, cause: DriftCause): 'correct' | 'wrongKitchen' | 'wrongCause' {
  if (kitchen !== def.culprit) return 'wrongKitchen';
  return cause === def.cause ? 'correct' : 'wrongCause';
}

/**
 * The friendly, diagnostic response to a WRONG accusation — never a dead
 * end: it names what the maps actually show and walks the player back to
 * the evidence, escalating on repeat misses so nobody is stuck past the
 * episode's ≈2-minute budget.
 */
export function wrongResponse(def: DriftEpisodeDef, active: ActiveDriftEpisode): string {
  const last = active.lastWrong;
  if (!last) return '';
  const opener =
    last.kitchen !== def.culprit
      ? `Not the ${kitchenProfile(last.kitchen).name} — their tray sits right with the pack, and right with their last bake.`
      : 'Right bakery! But that is not what their tray says.';
  const strong = active.attempts >= 2;
  const hint = strong
    ? 'The answer is on the table: find the map that moved, then read that kitchen’s staff notes — they describe exactly what changed.'
    : def.gentleHint;
  return `${opener} ${hint}`;
}

/* ============================================================================
 * SEASON WIRING: when episodes interpose (pure — used by the store's reducer)
 * ========================================================================== */

function isPending(progress: DriftEpisodeProgress, id: DriftEpisodeId): boolean {
  return !progress.solved.includes(id) && !progress.dismissed.includes(id);
}

/** The first episode the player has not yet solved or dismissed, in story order. */
export function nextPendingEpisode(progress: DriftEpisodeProgress): DriftEpisodeDef | null {
  for (const def of DRIFT_EPISODES) {
    if (isPending(progress, def.id)) return def;
  }
  return null;
}

/** The first pending episode whose trigger comparison has already been filed. */
export function nextTriggeredEpisode(progress: DriftEpisodeProgress, comparisonsFiled: number): DriftEpisodeDef | null {
  for (const def of DRIFT_EPISODES) {
    if (def.triggerAfterComparison <= comparisonsFiled && isPending(progress, def.id)) return def;
  }
  return null;
}

/**
 * Interpose a pending episode (or apply the pending transition when none is
 * due). Called by the reducer wherever the player LEAVES a comparison:
 *   - resume 'cardEditor' (they clicked "refine & resend"): episodes whose
 *     trigger comparison is already filed fire now, then the refine applies.
 *   - resume 'grandFinal' (they clicked "to the grand final"): EVERY pending
 *     episode fires first — the grand final concludes a season that has
 *     heard both cases.
 */
export function maybeOpenEpisode(state: GameState, resume: 'cardEditor' | 'grandFinal'): GameState {
  const franchise = state.franchise;
  if (!franchise) return state;
  const progress = franchise.episode;
  const def =
    resume === 'grandFinal'
      ? nextPendingEpisode(progress)
      : nextTriggeredEpisode(progress, franchise.results.length);
  if (!def) {
    if (resume === 'grandFinal') {
      return withStage(state, franchise, 'grandFinal');
    }
    // The refine itself (builds on the last cards, next iteration).
    const last = franchise.results[franchise.results.length - 1];
    return withStage(state, {
      ...franchise,
      iteration: franchise.iteration + 1,
      cards: last ? { ...last.cards } : franchise.cards,
      runs: {},
    }, 'cardEditor');
  }
  return withStage(state, {
    ...franchise,
    episode: {
      ...progress,
      active: {
        id: def.id,
        phase: 'intro',
        bakes: episodeBakes(def, franchise.playerBatter, franchise.playerSettings),
        attempts: 0,
        lastWrong: null,
      },
      resume,
    },
  }, 'episode');
}

function withStage(state: GameState, franchise: FranchiseState, stage: FranchiseState['stage']): GameState {
  return { ...state, franchise: { ...franchise, stage } };
}

/* ============================================================================
 * SAVE/RESUME VALIDATION (M10 — mirrors store.coerceGameState's strictness)
 * ========================================================================== */

const EPISODE_IDS: readonly DriftEpisodeId[] = DRIFT_EPISODES.map((d) => d.id);
const EPISODE_PHASES: readonly ActiveDriftEpisode['phase'][] = ['intro', 'deduce', 'resolved'];
const CAUSES: readonly DriftCause[] = DRIFT_CAUSES.map((c) => c.id);

function asPlainObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asIdList(value: unknown): DriftEpisodeId[] | null {
  if (!Array.isArray(value)) return null;
  const out: DriftEpisodeId[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string' || !EPISODE_IDS.includes(entry as DriftEpisodeId)) return null;
    if (!out.includes(entry as DriftEpisodeId)) out.push(entry as DriftEpisodeId);
  }
  return out;
}

/**
 * Validate + normalize the episode progress from an untrusted save. Returns
 * null when malformed — the caller rejects the whole save (same contract as
 * the franchise coercion: never hydrate a shape the scenes would crash on).
 * A PRE-M10 save (no `episode` at all) is handled by the caller, which
 * defaults it to freshDriftEpisodeProgress().
 */
export function coerceDriftEpisodeProgress(raw: unknown): DriftEpisodeProgress | null {
  const r = asPlainObject(raw);
  const solved = asIdList(r.solved);
  const dismissed = asIdList(r.dismissed);
  if (solved === null || dismissed === null) return null;
  if (r.resume !== 'cardEditor' && r.resume !== 'grandFinal') return null;

  let active: ActiveDriftEpisode | null = null;
  if (r.active !== null && r.active !== undefined) {
    const a = asPlainObject(r.active);
    if (typeof a.id !== 'string' || !EPISODE_IDS.includes(a.id as DriftEpisodeId)) return null;
    if (typeof a.phase !== 'string' || !EPISODE_PHASES.includes(a.phase as ActiveDriftEpisode['phase'])) return null;
    if (typeof a.attempts !== 'number' || !Number.isInteger(a.attempts) || a.attempts < 0) return null;
    const bakesRaw = asPlainObject(a.bakes);
    const bakes = {} as Record<KitchenId, DriftBake>;
    for (const id of kitchenIds()) {
      const bake = asPlainObject(bakesRaw[id]);
      if (!Array.isArray(asPlainObject(bake.tray).cells) || !Array.isArray(bake.comments)) return null;
      for (const comment of bake.comments) {
        if (typeof comment !== 'string') return null;
      }
      bakes[id] = { tray: bake.tray as Tray, comments: bake.comments as string[] };
    }
    let lastWrong: ActiveDriftEpisode['lastWrong'] = null;
    if (r.active !== null && (a.lastWrong ?? null) !== null) {
      const w = asPlainObject(a.lastWrong);
      if (
        typeof w.kitchen !== 'string' ||
        !kitchenIds().includes(w.kitchen as KitchenId) ||
        typeof w.cause !== 'string' ||
        !CAUSES.includes(w.cause as DriftCause)
      ) {
        return null;
      }
      lastWrong = { kitchen: w.kitchen as KitchenId, cause: w.cause as DriftCause };
    }
    active = {
      id: a.id as DriftEpisodeId,
      phase: a.phase as ActiveDriftEpisode['phase'],
      bakes,
      attempts: a.attempts,
      lastWrong,
    };
  }

  return { solved, dismissed, active, resume: r.resume };
}
