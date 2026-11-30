/**
 * avatar.ts — the player's baker avatar variants (M12 Warm Bakery
 * personalization, feedback-pass deferral "little avatar at game start").
 *
 * Pure data in the game layer so the store (coerceGameState) and the render
 * layer (src/components/characters.tsx) share one definition. A variant is an
 * index into AVATARS: skin tone + hair + apron color. Six variants — the
 * simplest sensible spread of skin tone × apron color (owner away; logged in
 * DECISIONS.md). Colors are ILLUSTRATION-layer values (never text), so the
 * §9 contrast floors are unaffected; skin-vs-background legibility is audited
 * in the M12 self-audit row.
 */

export interface AvatarVariant {
  /** Stable id (also the aria label stem in the picker). */
  id: string;
  skin: string;
  hair: string;
  /** Apron / shirt color worn over the torso. */
  apron: string;
  /** Apron strap color (over the shoulders). */
  strap: string;
}

export const AVATARS: readonly AvatarVariant[] = [
  { id: 'sunny', skin: '#f6c99b', hair: '#6b4226', apron: '#e07000', strap: '#c05000' },
  { id: 'brook', skin: '#f2b98a', hair: '#8a5a2b', apron: '#3f7f8c', strap: '#2f6470' },
  { id: 'meadow', skin: '#e0a06a', hair: '#3a2a1a', apron: '#7aa05a', strap: '#5d7f45' },
  { id: 'ember', skin: '#c98a5f', hair: '#202020', apron: '#c05000', strap: '#8a3d08' },
  { id: 'cocoa', skin: '#8d5a33', hair: '#101010', apron: '#fffaf0', strap: '#d8cbb0' },
  { id: 'dusk', skin: '#f6c99b', hair: '#a8763e', apron: '#5d3d24', strap: '#3c2413' },
] as const;

export const AVATAR_COUNT = AVATARS.length;

/** The default avatar for fresh and pre-M12 saves. */
export const DEFAULT_AVATAR = 0;

/** Coerce a raw saved value to a legal avatar index (garbage → default). */
export function coerceAvatar(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return DEFAULT_AVATAR;
  return Math.min(AVATAR_COUNT - 1, Math.max(0, raw));
}
