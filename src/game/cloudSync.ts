/**
 * BenchBake — debounced cloud-sync queue (M06).
 *
 * The secondary save path (primary = local autosave in saveFile.ts). The
 * shell calls requestCloudSave(code, state) after every state change; this
 * module keeps ONLY the newest pending payload per contract
 * (docs/continue-code-design.md §5 — last-write-wins makes superseded
 * payloads worthless), debounces, and retries with backoff on failure:
 *
 *   - debounce: first attempt ≈2s after the last change (round ends / scene
 *     transitions batch naturally into one upsert)
 *   - failure backoff: ≈2s → 8s → 30s (capped)
 *   - one extra attempt on the `online` event
 *   - retries capped per session; saving NEVER blocks gameplay or navigation
 *   - code-collision (unique violation): the conflict callback hands back a
 *     fresh code (shell regenerates + re-dispatches), retried once per payload
 *
 * Module-level state is fine here: this is I/O orchestration, not game logic.
 */

import { saveGame } from './saveService';
import type { GameState } from './store';

/** Backoff schedule between retries, in ms (§5: ≈2s → 8s → 30s, capped). */
const BACKOFF_MS = [2000, 8000, 30000];
/** First attempt lands after this debounce delay. */
const DEBOUNCE_MS = 2000;
/** Total attempts before the queue gives up for this session. */
const MAX_ATTEMPTS = 8;

type Pending = { code: string; state: GameState; conflicts: number };

let pending: Pending | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let attempts = 0;
let conflictHandler: (() => string) | null = null;
let onlineHookInstalled = false;

/** Register the code-regeneration callback (returns a fresh canonical code). */
export function setConflictHandler(handler: (() => string) | null): void {
  conflictHandler = handler;
}

function schedule(delay: number): void {
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void flush();
  }, delay);
}

/** Queue a cloud upsert of the newest state; fire-and-forget, never awaits. */
export function requestCloudSave(code: string | null, state: GameState): void {
  if (!code) return; // no code (crypto-less env): local autosave only
  pending = { code, state, conflicts: pending?.conflicts ?? 0 };
  if (timer !== null) return; // already scheduled — newest payload wins
  schedule(DEBOUNCE_MS);
  installOnlineHook();
}

async function flush(): Promise<void> {
  if (!pending) return;
  const current = pending;
  const res = await saveGame(current.code, current.state);

  // A superseding request may have arrived meanwhile — only clear the queue
  // if it still holds OUR payload (newest-payload-only, §5).
  const stillCurrent = pending === current;

  if (res.ok) {
    if (stillCurrent) {
      pending = null;
      attempts = 0;
    }
    return;
  }

  // Code collision: regenerate once via the shell and retry immediately.
  if ('conflict' in res && res.conflict && current.conflicts < 1 && conflictHandler) {
    const fresh = conflictHandler();
    if (stillCurrent) {
      pending = { code: fresh, state: current.state, conflicts: current.conflicts + 1 };
    }
    schedule(0);
    return;
  }

  attempts += 1;
  if (attempts > MAX_ATTEMPTS) {
    pending = null; // give up for this session; local autosave still has it
    return;
  }
  if (stillCurrent) {
    pending = current; // keep newest payload for the retry
  }
  schedule(BACKOFF_MS[Math.min(attempts - 1, BACKOFF_MS.length - 1)]);
}

/** One immediate retry when connectivity returns (§5), at most while queued. */
function installOnlineHook(): void {
  if (onlineHookInstalled || typeof window === 'undefined') return;
  onlineHookInstalled = true;
  window.addEventListener('online', () => {
    if (pending) schedule(0);
  });
}

/** Test hook: reset all queue state. */
export function resetCloudSyncForTest(): void {
  if (timer !== null) clearTimeout(timer);
  pending = null;
  timer = null;
  attempts = 0;
  conflictHandler = null;
  onlineHookInstalled = false;
}
