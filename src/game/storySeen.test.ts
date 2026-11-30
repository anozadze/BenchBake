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

describe('storySeen (kickoff story shown-once flag)', () => {
  it('fresh storage → not seen; after marking → seen', () => {
    const s = memStorage();
    expect(hasSeenStory(s)).toBe(false);
    markStorySeen(s);
    expect(hasSeenStory(s)).toBe(true);
    expect(s.dump()['benchbake-story-seen']).toBe('1');
  });

  it('null storage (unavailable) → treated as seen (never nag)', () => {
    expect(hasSeenStory(null)).toBe(true);
    expect(() => markStorySeen(null)).not.toThrow();
  });

  it('isStoryAutoSkipped: any ?turbo= URL skips the story (harness determinism)', () => {
    expect(isStoryAutoSkipped('?turbo=10&tour=off')).toBe(true);
    expect(isStoryAutoSkipped('?turbo=1')).toBe(true);
    expect(isStoryAutoSkipped('?tour=off')).toBe(false);
    expect(isStoryAutoSkipped('')).toBe(false);
  });
});
