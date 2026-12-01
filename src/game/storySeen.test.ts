import { describe, expect, it } from 'vitest';

import { hasSeenStory, isStoryAutoSkipped, markStorySeen } from './storySeen';

function memStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    dump: () => Object.fromEntries(map),
  };
}

describe('storySeen (per-new-game default ON, session-scoped suppression)', () => {
  it('fresh storage → not seen (story plays by default on a new game); after marking → seen', () => {
    const s = memStorage();
    expect(hasSeenStory(s)).toBe(false);
    markStorySeen(s);
    expect(hasSeenStory(s)).toBe(true);
    expect(s.dump()['benchbake-story-seen-session']).toBe('1');
  });

  it('the flag is SESSION-scoped: the legacy per-device localStorage key is ignored', () => {
    // A device that saw the story under the OLD once-per-device semantics
    // still gets the story by default on the next NEW game (owner pick).
    const s = memStorage({ 'benchbake-story-seen': '1' });
    expect(hasSeenStory(s)).toBe(false);
  });

  it('null storage (unavailable) → NOT seen (default ON, skippable); marking never throws', () => {
    expect(hasSeenStory(null)).toBe(false);
    expect(() => markStorySeen(null)).not.toThrow();
  });

  it('isStoryAutoSkipped: any ?turbo= URL skips the story (harness determinism)', () => {
    expect(isStoryAutoSkipped('?turbo=10&tour=off')).toBe(true);
    expect(isStoryAutoSkipped('?turbo=1')).toBe(true);
    expect(isStoryAutoSkipped('?tour=off')).toBe(false);
    expect(isStoryAutoSkipped('')).toBe(false);
  });
});
