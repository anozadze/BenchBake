/**
 * BenchBake — continue-code + cloud save service (M06).
 *
 * The binding contract lives in docs/continue-code-design.md §5: code
 * generation/format/normalization plus saveGame/loadGame against the Supabase
 * `saves` table (supabase/migrations/20261129_saves.sql). Scenes never touch
 * this module — only the store/shell does (M06 spec, session notes).
 *
 * Offline-first: the Supabase client is created lazily from
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. When either env var is absent
 * every cloud function returns { ok:false, offline:true } and the game stays
 * fully playable from the local autosave (src/game/saveFile.ts).
 *
 * This module is the ONLY network-touching game module, and it holds no JSX
 * (src/game/ is JSX-free by convention).
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { GameState } from './store';
import { isCodeKnownExisting, markCodeKnownExisting } from './saveFile';
import { isCloudUnavailableError } from './cloudError';

/* ============================================================================
 * CODE FORMAT (docs/continue-code-design.md §1–§4)
 * ========================================================================== */

/** Crockford Base32 — I, L, O, U never occur in generated codes. */
export const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Stored form = 4 canonical chars; `BAKE-` is display-only (§1). */
const CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{4}$/;

/** 32⁴ = 2²⁰ = 1,048,576 combinations — the ≥ 10⁶ unguessability bar. */
export const CODE_COMBINATIONS = Math.pow(CODE_ALPHABET.length, 4);

/**
 * Generate one canonical 4-char code (§3): one random byte → one symbol via
 * `byte & 31`, which is bias-free because 256 = 8 × 32. No fallback: when
 * Web Crypto is unavailable this THROWS and the shell simply runs without a
 * continue code (local autosave still works) — a Math.random code would be
 * guessable and defeat the security model.
 */
export function generateCode(): string {
  const crypto = globalThis.crypto;
  if (!crypto || typeof crypto.getRandomValues !== 'function') {
    throw new Error(
      'saveService: Web Crypto unavailable — cloud save disabled rather than downgraded to guessable codes',
    );
  }
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  let code = '';
  for (const b of bytes) code += CODE_ALPHABET[b & 31];
  return code;
}

/** Canonical 4 chars → display form "BAKE-7F3K" (§1). */
export function formatCode(code: string): string {
  return `BAKE-${code}`;
}

/**
 * Canonicalize player-typed input BEFORE validation or any network call (§4):
 * trim, uppercase, strip dashes/spaces, map look-alikes (O→0, I/L→1, U→V),
 * then validate. Returns null for invalid format — the caller shows an inline
 * message and never makes a network call.
 *
 * Friendly extra: a leading "BAKE" (pasted display form, prefix + dash/spaces
 * stripped) is dropped when exactly 4 chars remain — B/A/K/E are all valid
 * alphabet symbols, so the strip only fires on the unambiguous 8-char form.
 */
export function normalizeCode(input: string): string | null {
  const cleaned = input
    .trim()
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/^BAKE(.{4})$/, '$1')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V');
  return CODE_PATTERN.test(cleaned) ? cleaned : null;
}

/* ============================================================================
 * CLOUD SAVE/LOAD (docs/continue-code-design.md §5–§6)
 * ========================================================================== */

/** The DB `save` column holds a versioned envelope around the game state. */
export const SAVE_PAYLOAD_VERSION = 1;

/** What gets stored: { version, state } — version lets future migrations adapt. */
export interface SavePayload {
  version: number;
  state: GameState;
}

/** Result contract from docs/continue-code-design.md §5. */
export type CloudResult<T> =
  | { ok: true; data: T }
  | { ok: false; offline: true } // no env config, or network failed
  | { ok: false; error: string; conflict?: boolean }; // conflict = code collision

let config: { url: string; key: string } | null | undefined; // undefined = unread

/** Lazy env read + lazy Supabase client; null config ⇒ offline mode. */
function getConfig(): { url: string; key: string } | null {
  if (config !== undefined) return config;
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  config = url && key ? { url, key } : null;
  return config;
}

let clientPromise: Promise<SupabaseClient> | null = null;

/**
 * M12 bundle trim: the Supabase client is loaded via dynamic import() so the
 * ~400 kB dependency lands in a SEPARATE chunk fetched only when cloud is
 * actually configured + used — never in the first-paint main bundle. The
 * game logic itself is NOT code-split (brief rule).
 */
async function getClient(): Promise<SupabaseClient | null> {
  const cfg = getConfig();
  if (!cfg) return null;
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js').then((m) => m.createClient(cfg.url, cfg.key));
  }
  return clientPromise;
}

/** True when cloud save/resume is actually wired (env present). */
export function isCloudConfigured(): boolean {
  return getConfig() !== null;
}

/**
 * Codes whose save row is KNOWN to exist (loaded from cloud, successfully
 * inserted, or remembered from a previous session via saveFile's persisted
 * set — playtest-reviewer M06 finding 1: module memory alone is lost on
 * reload, and a resumed campaign must UPSERT its own row, not INSERT into
 * it). First save of a code uses a plain INSERT so a freak collision with
 * another campaign's row errors (→ regenerate + retry once, §5) instead of
 * silently overwriting a stranger's save; every later write is an UPSERT
 * (last-write-wins per code).
 */
const knownExistingCodes = new Set<string>();

function isKnownExisting(code: string): boolean {
  if (knownExistingCodes.has(code)) return true;
  if (isCodeKnownExisting(code)) {
    knownExistingCodes.add(code); // promote once; reads localStorage only on miss
    return true;
  }
  return false;
}

/** Called after a save row was loaded from the cloud: it exists, upsert from now on. */
export function markCodeExisting(code: string): void {
  knownExistingCodes.add(code);
  markCodeKnownExisting(code);
}

function isUniqueViolation(error: { code?: string; message?: string }): boolean {
  return error.code === '23505' || /duplicate key|unique constraint/i.test(error.message ?? '');
}

/** Upsert/insert the full state for a code. Never throws — returns a result. */
export async function saveGame(code: string, state: GameState): Promise<CloudResult<null>> {
  const db = await getClient();
  if (!db) return { ok: false, offline: true };
  const payload: SavePayload = { version: SAVE_PAYLOAD_VERSION, state };
  try {
    if (!isKnownExisting(code)) {
      const { error } = await db.from('saves').insert({ code, save: payload });
      if (error) {
        if (isCloudUnavailableError(error)) return { ok: false, offline: true };
        if (isUniqueViolation(error)) {
          return { ok: false, error: error.message, conflict: true };
        }
        return { ok: false, error: error.message };
      }
      markCodeExisting(code);
      return { ok: true, data: null };
    }
    const { error } = await db
      .from('saves')
      .upsert({ code, save: payload }, { onConflict: 'code' });
    if (error) {
      if (isCloudUnavailableError(error)) return { ok: false, offline: true };
      if (isUniqueViolation(error)) {
        return { ok: false, error: error.message, conflict: true };
      }
      return { ok: false, error: error.message };
    }
    return { ok: true, data: null };
  } catch {
    // Network failure (fetch rejected): treat as offline — the sync queue
    // (cloudSync.ts) keeps the newest payload and retries with backoff.
    return { ok: false, offline: true };
  }
}

/** Fetch the saved state for a canonical code. Never throws — returns a result. */
export async function loadGame(code: string): Promise<CloudResult<SavePayload>> {
  const db = await getClient();
  if (!db) return { ok: false, offline: true };
  try {
    const { data, error } = await db
      .from('saves')
      .select('save')
      .eq('code', code)
      .maybeSingle();
    if (isCloudUnavailableError(error)) return { ok: false, offline: true };
    if (error) return { ok: false, error: error.message };
    if (!data || !data.save) return { ok: false, error: 'No kitchen found with that code.' };
    markCodeExisting(code);
    return { ok: true, data: data.save as SavePayload };
  } catch {
    return { ok: false, offline: true };
  }
}
