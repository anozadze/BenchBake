/**
 * storySeen.ts — the kickoff story's session persistence (wiring session,
 * folding in vibe/landing-pixel-intro's story; SEMANTIC CHANGE 2026-11-30
 * late, owner pick: "Remember to play the bakery story (3 scenes) by default
 * when starting a new game").
 *
 * The story plays BY DEFAULT whenever a NEW game/campaign is started (Start
 * over / fresh campaign) — not only once per device. The persisted flag now
 * only suppresses a re-show MID-SESSION: it lives in sessionStorage (key
 * `benchbake-story-seen-session`), so it survives a mid-session reload in
 * the same tab but a fresh browser session plays the story again on the next
 * new campaign. The legacy per-device localStorage flag
 * (`benchbake-story-seen`) is no longer read — dead key, harmless.
 *
 * The story stays skippable (story-skip), replayable from the start screen
 * (start-story — always works, flag or not), and deterministically skipped
 * on any ?turbo=… harness URL (standing-suite determinism; the harness skip
 * does NOT set the flag).
 *
 * Pure functions with injectable storage for unit tests.
 */

const STORY_SEEN_KEY = 'benchbake-story-seen-session';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null; // private mode etc.
  }
}

/**
 * Has the kickoff story been shown (or skipped) during THIS browser session?
 * Storage unavailable → false: the default is ON per new game (skippable).
 */
export function hasSeenStory(storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(STORY_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

/** Mark the story as shown for the rest of this browser session (called when
 *  it completes OR is skipped). */
export function markStorySeen(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.setItem(STORY_SEEN_KEY, '1');
  } catch {
    // storage unavailable — the story just replays on the next new campaign; harmless
  }
}

/** Deterministic harness skip: any ?turbo=… URL (all standing e2e suites). */
export function isStoryAutoSkipped(search: string): boolean {
  try {
    return new URLSearchParams(search).has('turbo');
  } catch {
    return false;
  }
}
