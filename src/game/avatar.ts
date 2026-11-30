/**
 * avatar.ts — the player's baker avatar, full option matrix (wiring session,
 * owner decision 2026-11-30: "the FULL character option matrix is wired into
 * the game" — the choice the character-demo.html confirmed).
 *
 * Matrix (public/character-demo.html, owner-approved): 4 skins × 6
 * hairstyles × 4 hair colors × 4 aprons + 6 one-click presets
 * (Sunny/Brook/Meadow/Ember/Willow/Robin).
 *
 * Pure data in the game layer so the store (coerceGameState) and the render
 * layer (src/components/characters.tsx) share one definition. Colors are
 * ILLUSTRATION-layer values (never text), so the §9 contrast floors are
 * unaffected.
 *
 * SAVE COMPATIBILITY: pre-wiring saves stored `avatar` as a NUMBER (an index
 * into the old 6-variant AVATARS list: sunny/brook/meadow/ember/cocoa/dusk).
 * Those coerce to the nearest preset BY POSITION via LEGACY_AVATAR_MAP
 * (sunny→Sunny, brook→Brook, meadow→Meadow, ember→Ember, cocoa→Willow,
 * dusk→Robin — the mapping is logged in DECISIONS.md); garbage → default.
 */

export interface SkinOption {
  id: string;
  label: string;
  hex: string;
}

export const SKINS: readonly SkinOption[] = [
  { id: 'porcelain', label: 'Porcelain', hex: '#f6c99b' },
  { id: 'honey', label: 'Honey', hex: '#e8b184' },
  { id: 'caramel', label: 'Caramel', hex: '#c98a5f' },
  { id: 'cocoa', label: 'Cocoa', hex: '#8d5a33' },
] as const;

export interface HairstyleOption {
  id: string;
  label: string;
}

export const HAIRSTYLES: readonly HairstyleOption[] = [
  { id: 'short', label: 'Short' },
  { id: 'long', label: 'Long' },
  { id: 'bun', label: 'Bun' },
  { id: 'curly', label: 'Curly' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'bob', label: 'Bob' },
] as const;

export interface HairColorOption {
  id: string;
  label: string;
  hex: string;
}

export const HAIR_COLORS: readonly HairColorOption[] = [
  { id: 'noir', label: 'Noir', hex: '#202020' },
  { id: 'chestnut', label: 'Chestnut', hex: '#6b4226' },
  { id: 'auburn', label: 'Auburn', hex: '#a8763e' },
  { id: 'honey', label: 'Honey', hex: '#d9a05b' },
] as const;

export interface ApronOption {
  id: string;
  /** Plain color descriptor (owner feedback: label aprons with color names). */
  label: string;
  apron: string;
  strap: string;
}

export const APRONS: readonly ApronOption[] = [
  { id: 'orange', label: 'Orange apron', apron: '#e07000', strap: '#c05000' },
  { id: 'blue', label: 'Blue apron', apron: '#3f7f8c', strap: '#2f6470' },
  { id: 'green', label: 'Green apron', apron: '#7aa05a', strap: '#5d7f45' },
  { id: 'white', label: 'White apron', apron: '#fffaf0', strap: '#d8cbb0' },
] as const;

/** The persisted choice: one index per option group. */
export interface AvatarChoice {
  skin: number;
  hair: number;
  hairColor: number;
  apron: number;
}

export interface AvatarPreset {
  id: string;
  label: string;
  choice: AvatarChoice;
}

/** One-click complete bakers (demo table, owner-confirmed). */
export const PRESETS: readonly AvatarPreset[] = [
  { id: 'sunny', label: 'Sunny', choice: { skin: 0, hair: 0, hairColor: 1, apron: 0 } },
  { id: 'brook', label: 'Brook', choice: { skin: 1, hair: 3, hairColor: 2, apron: 1 } },
  { id: 'meadow', label: 'Meadow', choice: { skin: 2, hair: 2, hairColor: 0, apron: 2 } },
  { id: 'ember', label: 'Ember', choice: { skin: 3, hair: 0, hairColor: 0, apron: 0 } },
  { id: 'willow', label: 'Willow', choice: { skin: 0, hair: 1, hairColor: 3, apron: 3 } },
  { id: 'robin', label: 'Robin', choice: { skin: 1, hair: 4, hairColor: 1, apron: 2 } },
] as const;

/**
 * Legacy mapping (pre-matrix saves): old numeric variant index → preset id,
 * by position in the old 6-variant list (sunny/brook/meadow/ember/cocoa/dusk).
 * Logged in DECISIONS.md (wiring session).
 */
export const LEGACY_AVATAR_MAP: readonly string[] = [
  'sunny',
  'brook',
  'meadow',
  'ember',
  'willow', // old "cocoa" (dark skin, white apron) → Willow (white apron)
  'robin', // old "dusk" → Robin
] as const;

/** The default avatar for fresh and pre-matrix saves: Sunny. */
export const DEFAULT_AVATAR: AvatarChoice = { ...PRESETS[0].choice };

function clampIndex(raw: unknown, count: number): number {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return 0;
  return Math.min(count - 1, Math.max(0, raw));
}

/**
 * Coerce a raw saved `avatar` value to a legal AvatarChoice. Accepts the new
 * object form (each field clamped into range, missing fields → default) and
 * the legacy NUMBER form (mapped through LEGACY_AVATAR_MAP). Garbage → the
 * default choice; the whole save is never rejected over the avatar.
 */
export function coerceAvatar(raw: unknown): AvatarChoice {
  if (typeof raw === 'number' && Number.isInteger(raw)) {
    const id = LEGACY_AVATAR_MAP[Math.min(LEGACY_AVATAR_MAP.length - 1, Math.max(0, raw))];
    const preset = PRESETS.find((p) => p.id === id) ?? PRESETS[0];
    return { ...preset.choice };
  }
  if (raw === null || typeof raw !== 'object') return { ...DEFAULT_AVATAR };
  const o = raw as Record<string, unknown>;
  const field = (v: unknown, def: number, count: number) =>
    v === undefined ? def : clampIndex(v, count);
  return {
    skin: field(o.skin, DEFAULT_AVATAR.skin, SKINS.length),
    hair: field(o.hair, DEFAULT_AVATAR.hair, HAIRSTYLES.length),
    hairColor: field(o.hairColor, DEFAULT_AVATAR.hairColor, HAIR_COLORS.length),
    apron: field(o.apron, DEFAULT_AVATAR.apron, APRONS.length),
  };
}

/** Merge a partial choice into a base choice, clamping every field. */
export function mergeAvatarChoice(base: AvatarChoice, patch: Partial<AvatarChoice>): AvatarChoice {
  return {
    skin: clampIndex(patch.skin ?? base.skin, SKINS.length),
    hair: clampIndex(patch.hair ?? base.hair, HAIRSTYLES.length),
    hairColor: clampIndex(patch.hairColor ?? base.hairColor, HAIR_COLORS.length),
    apron: clampIndex(patch.apron ?? base.apron, APRONS.length),
  };
}

/** The render-layer variant: resolved hexes + ids for characters.tsx. */
export interface AvatarVariant {
  choice: AvatarChoice;
  skin: string;
  skinId: string;
  hairId: string;
  hairColor: string;
  hairColorId: string;
  apron: string;
  strap: string;
  apronId: string;
  /** Preset id when the choice matches one exactly, else null (custom). */
  presetId: string | null;
}

/** Resolve a choice into the concrete colors/ids the figure renderer uses. */
export function resolveAvatar(c: AvatarChoice): AvatarVariant {
  const skin = SKINS[c.skin];
  const hair = HAIRSTYLES[c.hair];
  const hc = HAIR_COLORS[c.hairColor];
  const apron = APRONS[c.apron];
  const preset = PRESETS.find(
    (p) =>
      p.choice.skin === c.skin &&
      p.choice.hair === c.hair &&
      p.choice.hairColor === c.hairColor &&
      p.choice.apron === c.apron,
  );
  return {
    choice: { ...c },
    skin: skin.hex,
    skinId: skin.id,
    hairId: hair.id,
    hairColor: hc.hex,
    hairColorId: hc.id,
    apron: apron.apron,
    strap: apron.strap,
    apronId: apron.id,
    presetId: preset ? preset.id : null,
  };
}
