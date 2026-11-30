/**
 * storySeen.ts — the kickoff story's "shown once" persistence (wiring session,
 * folding in vibe/landing-pixel-intro's story). The story plays before a fresh
 * campaign ONCE per device (persisted flag), is skippable, and is replayable
 * from the start screen. Automated harness runs (any ?turbo=… URL) skip it so
 * the standing e2e suites stay deterministic.
 *
 * The flag lives in localStorage (like the save/code markers in saveFile.ts),
 * NOT in GameState, so it survives restartCampaign (which resets the store to
 * a fresh state) and works on the start screen, which renders outside the
 * Provider. Pure functions with injectable storage for unit tests.
 */

const STORY_SEEN_KEY = 'benchbake-story-seen';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // private mode etc.
  }
}

/** Has the kickoff story been shown (or skipped) on this device already? */
export function hasSeenStory(storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return true; // storage unavailable → never nag with the story
  try {
    return storage.getItem(STORY_SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

/** Mark the story as shown (called when it completes OR is skipped). */
export function markStorySeen(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.setItem(STORY_SEEN_KEY, '1');
  } catch {
    // storage unavailable — the story just replays next fresh start; harmless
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
