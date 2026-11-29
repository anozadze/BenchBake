/**
 * BenchBake — local autosave (M06, the PRIMARY save path).
 *
 * The full serializable GameState is written to localStorage synchronously on
 * every meaningful state change (the shell's save effect calls writeLocalSave
 * after each dispatch). Cloud (src/game/saveService.ts via cloudSync.ts) is
 * the secondary, debounced path.
 *
 * Envelope: { version, savedAt, code, state } — version lets future sessions
 * migrate the format; `code` is mirrored at the top level so the start screen
 * can show the continue code without trusting state.saveCode alone.
 */

import { coerceGameState, type GameState } from './store';

export const LOCAL_SAVE_KEY = 'benchbake-save-v1';
export const LOCAL_SAVE_VERSION = 1;

export interface LocalSave {
  /** The campaign's continue code (may be null for crypto-less environments). */
  code: string | null;
  /** How long ago the save was written, in ms (for the start-screen copy). */
  savedAt: number;
  state: GameState;
}

/** Write the autosave. Synchronous; swallows quota/private-mode errors. */
export function writeLocalSave(state: GameState): void {
  try {
    const payload = {
      version: LOCAL_SAVE_VERSION,
      savedAt: Date.now(),
      code: state.saveCode,
      state,
    };
    localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(payload));
  } catch {
    // localStorage unavailable (private mode / quota): local autosave is
    // simply unavailable — the game itself keeps working.
  }
}

/** Read + validate the autosave; null when absent, stale-versioned or corrupt. */
export function readLocalSave(): LocalSave | null {
  try {
    const raw = localStorage.getItem(LOCAL_SAVE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const p = parsed as Record<string, unknown>;
    if (p.version !== LOCAL_SAVE_VERSION) return null;
    const state = coerceGameState(p.state);
    if (!state) return null;
    return {
      code: typeof p.code === 'string' ? p.code : (state.saveCode ?? null),
      savedAt: typeof p.savedAt === 'number' ? p.savedAt : 0,
      state,
    };
  } catch {
    return null;
  }
}

/* ============================================================================
 * "This code already has a cloud row" — persisted across reloads (M06).
 *
 * saveService must know, AFTER a reload, that a resumed campaign's code
 * already exists in the cloud — otherwise its first save takes the INSERT
 * branch, hits the code's own row (409/23505), and the conflict handler
 * would wrongly ROTATE the code (playtest-reviewer M06 finding 1). The set
 * of known codes is tiny (one per campaign); a JSON array is plenty.
 * ========================================================================== */

const CODE_EXISTS_KEY = 'benchbake-code-exists';

function readKnownCodes(): string[] {
  try {
    const raw = localStorage.getItem(CODE_EXISTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === 'string') : [];
  } catch {
    return [];
  }
}

/** Remember (across reloads) that `code` has a cloud row: upsert from now on. */
export function markCodeKnownExisting(code: string): void {
  try {
    const known = readKnownCodes();
    if (!known.includes(code)) known.push(code);
    localStorage.setItem(CODE_EXISTS_KEY, JSON.stringify(known.slice(-100)));
  } catch {
    // localStorage unavailable: the in-memory set in saveService still covers
    // the current session; only the cross-reload knowledge is lost.
  }
}

/** Whether `code` is known (across reloads) to have a cloud row already. */
export function isCodeKnownExisting(code: string): boolean {
  return readKnownCodes().includes(code);
}

/* ============================================================================
 * "This campaign's score was already posted" — persisted across reloads (M07).
 *
 * The shell submits one board row per finished campaign. Without a persisted
 * marker, resuming a save that sits at the campaignEnd stage would re-post
 * the row on every reload (module memory is lost). Keyed per code: a new
 * campaign gets a NEW code, so a per-code marker can never suppress a
 * legitimate replay's row.
 * ========================================================================== */

function scorePostedKey(code: string): string {
  return `benchbake-score-posted:${code}`;
}

/** Remember that this code's campaign-end score was posted (with its context). */
export function markScorePosted(code: string, context: string): void {
  try {
    localStorage.setItem(scorePostedKey(code), context);
  } catch {
    // localStorage unavailable: the in-memory ref in the shell still dedupes
    // within the session; only the cross-reload knowledge is lost.
  }
}

/** Whether this exact campaign end (code + context) was already posted. */
export function isScorePosted(code: string, context: string): boolean {
  try {
    return localStorage.getItem(scorePostedKey(code)) === context;
  } catch {
    return false;
  }
}
