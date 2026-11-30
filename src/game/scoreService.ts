/**
 * BenchBake — global scoreboard service (M07).
 *
 * The binding contract lives in docs/scoreboard-design.md §3 and the schema in
 * supabase/migrations/20261129_scores.sql: every finished Phase 1 campaign
 * INSERTs one append-only row into the `scores` table; the board reads the
 * `scoreboard` view (best row per code). The continue code doubles as the
 * player identity (no accounts), so a row is exactly name + code + scores —
 * nothing else (privacy: M07 acceptance item 4).
 *
 * Sibling of saveService.ts, same rules: lazy Supabase client from
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY; absent env ⇒ everything returns
 * { ok:false, offline:true } and the game stays fully playable (the board is
 * read-only decoration, never a blocker). The retry queue mirrors
 * cloudSync.ts. This module holds no JSX (src/game/ is JSX-free).
 */

import { isCloudUnavailableError } from './cloudError';

/* ============================================================================
 * TYPES (docs/scoreboard-design.md §3)
 * ========================================================================== */

/** What the store assembles at campaignEnd and submits once per campaign. */
export interface ScoreEntry {
  /** Canonical 4-char continue code (the identity). */
  code: string;
  /** Optional display name; null renders as "Anonymous baker". */
  name: string | null;
  /** Final jury score 0–100 (the Jury-stage number). */
  finalScore: number;
  /** Rounds (of 3) whose jury score reached the win bar. */
  roundsWon: number;
  roundsLost: number;
  /** Deterministic oven-budget seconds consumed across the campaign. */
  durationSeconds: number;
  /** Phase 2 certification stamp (M09): false on the campaign-end row, true on
   * the certification repost a certified player's grand final appends. */
  certification: boolean;
}

/** One board row: a ScoreEntry as the `scoreboard` view returns it. */
export interface ScoreRow extends ScoreEntry {
  /** Server timestamp, display only. */
  createdAt: string;
}

/** Same result contract as saveService (docs/continue-code-design.md §5). */
export type CloudResult<T> =
  | { ok: true; data: T }
  | { ok: false; offline: true } // no env config, or network failed
  | { ok: false; error: string };

/* ============================================================================
 * NAME MODERATION (client-side; the DB enforces only length 2–20)
 * ========================================================================== */

export const NAME_MIN = 2;
export const NAME_MAX = 20;
/** Letters, digits, spaces and a few safe punctuation marks — no personal data. */
export const NAME_PATTERN = /^[A-Za-z0-9 '._-]+$/;

/** Client moderation for a display name (trim + shape). Kept simple per spec. */
export function isValidName(name: string): boolean {
  const trimmed = name.trim();
  return (
    trimmed.length >= NAME_MIN &&
    trimmed.length <= NAME_MAX &&
    NAME_PATTERN.test(trimmed)
  );
}

/* ============================================================================
 * CLIENT (mirrors saveService's lazy client — a second tiny copy rather than
 * coupling the two services; both read the same env pair)
 * ========================================================================== */

import type { SupabaseClient } from '@supabase/supabase-js';

let clientPromise: Promise<SupabaseClient> | null = null;

/** M12: dynamic import — see saveService.getClient (bundle trim). */
async function getClient(): Promise<SupabaseClient | null> {
  if (clientPromise) return clientPromise;
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key) return null;
  clientPromise = import('@supabase/supabase-js').then((m) => m.createClient(url, key));
  return clientPromise;
}

/** True when the scoreboard could actually talk to Supabase (env present). */
export function isScoreboardConfigured(): boolean {
  return (import.meta.env.VITE_SUPABASE_URL as string | undefined) !== undefined &&
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) !== undefined;
}

/* ============================================================================
 * SUBMIT: one INSERT per finished campaign, offline-retried (design §3)
 * ========================================================================== */

/** Backoff schedule between retries, in ms (design §3: ≈2s → 8s → 30s, capped). */
const BACKOFF_MS = [2000, 8000, 30000];
/** Total attempts before the queue gives up for this session. */
const MAX_ATTEMPTS = 8;

/** Newest pending entry per code (older pending rows are worthless — the
 * board keeps the best row anyway and only the newest run's context matters). */
const pending = new Map<string, { entry: ScoreEntry; attempts: number }>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let onlineHookInstalled = false;

function scheduleRetry(code: string, delay: number): void {
  const existing = timers.get(code);
  if (existing !== undefined) clearTimeout(existing);
  timers.set(
    code,
    setTimeout(() => {
      timers.delete(code);
      void flush(code);
    }, delay),
  );
}

async function flush(code: string): Promise<void> {
  const item = pending.get(code);
  if (!item) return;
  const res = await submitCampaignScore(item.entry);
  if (res.ok) {
    if (pending.get(code) === item) pending.delete(code);
    return;
  }
  if ('offline' in res) {
    item.attempts += 1;
    if (item.attempts > MAX_ATTEMPTS) {
      pending.delete(code); // give up for this session; the campaign result is still in the save
      return;
    }
    scheduleRetry(code, BACKOFF_MS[Math.min(item.attempts - 1, BACKOFF_MS.length - 1)]);
    return;
  }
  // Hard error (e.g. constraint violation): a retry cannot fix it — drop.
  pending.delete(code);
}

/** One immediate retry when connectivity returns (design §3), while queued. */
function installOnlineHook(): void {
  if (onlineHookInstalled || typeof window === 'undefined') return;
  onlineHookInstalled = true;
  window.addEventListener('online', () => {
    for (const code of pending.keys()) scheduleRetry(code, 0);
  });
}

/** Single INSERT attempt. Never throws — returns a result. */
export async function submitCampaignScore(entry: ScoreEntry): Promise<CloudResult<null>> {
  const db = await getClient();
  if (!db) return { ok: false, offline: true };
  try {
    const { error } = await db.from('scores').insert({
      code: entry.code,
      name: entry.name,
      final_score: entry.finalScore,
      rounds_won: entry.roundsWon,
      rounds_lost: entry.roundsLost,
      duration_seconds: entry.durationSeconds,
      certification: entry.certification === true,
    });
    if (isCloudUnavailableError(error)) return { ok: false, offline: true };
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: null };
  } catch {
    // Network failure (fetch rejected): treat as offline — queue retries.
    return { ok: false, offline: true };
  }
}

/**
 * Fire-and-forget submission the shell calls at campaignEnd: posts once and
 * keeps the newest pending entry per code for offline retries (design §3).
 * Never blocks, never delays the campaign-end screen.
 */
export function queueCampaignScore(entry: ScoreEntry): void {
  pending.set(entry.code, { entry, attempts: pending.get(entry.code)?.attempts ?? 0 });
  installOnlineHook();
  void flush(entry.code);
}

/* ============================================================================
 * READ: the `scoreboard` view (best row per code)
 * ========================================================================== */

/** Map one snake_case view row onto ScoreRow. */
function toScoreRow(row: Record<string, unknown>): ScoreRow {
  return {
    code: String(row.code),
    name: row.name === null || row.name === undefined ? null : String(row.name),
    finalScore: Number(row.final_score),
    roundsWon: Number(row.rounds_won ?? 0),
    roundsLost: Number(row.rounds_lost ?? 0),
    durationSeconds: Number(row.duration_seconds ?? 0),
    certification: row.certification === true,
    createdAt: String(row.created_at ?? ''),
  };
}

/**
 * Top-n rows ordered final_score desc, created_at asc (ties → the earlier
 * run holds the place, mirroring the view's own tie-break). Never throws.
 */
export async function fetchTop(n: number): Promise<CloudResult<ScoreRow[]>> {
  const db = await getClient();
  if (!db) return { ok: false, offline: true };
  try {
    const { data, error } = await db
      .from('scoreboard')
      .select('*')
      .order('final_score', { ascending: false })
      .order('created_at', { ascending: true })
      .limit(n);
    if (isCloudUnavailableError(error)) return { ok: false, offline: true };
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data ?? []).map(toScoreRow) };
  } catch {
    return { ok: false, offline: true };
  }
}

/** The signed-in code's best row, or null when it has none yet. Never throws. */
export async function fetchOwnRow(code: string): Promise<CloudResult<ScoreRow | null>> {
  const db = await getClient();
  if (!db) return { ok: false, offline: true };
  try {
    const { data, error } = await db
      .from('scoreboard')
      .select('*')
      .eq('code', code)
      .maybeSingle();
    if (isCloudUnavailableError(error)) return { ok: false, offline: true };
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: data ? toScoreRow(data as Record<string, unknown>) : null };
  } catch {
    return { ok: false, offline: true };
  }
}

/** Test hook: reset all queue state. */
export function resetScoreServiceForTest(): void {
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
  pending.clear();
  onlineHookInstalled = false;
}
