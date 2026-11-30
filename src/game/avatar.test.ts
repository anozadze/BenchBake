/**
 * avatar.test.ts — the full option matrix's pure data + save coercion
 * (wiring session). Covers: the matrix tables (owner-confirmed counts), the
 * legacy numeric → preset mapping (the old 6 saves coerce to their nearest
 * existing variant — the mapping is logged in DECISIONS.md), garbage
 * coercion, merge/clamp behavior, and resolveAvatar.
 */

import { describe, expect, it } from 'vitest';

import {
  APRONS,
  DEFAULT_AVATAR,
  HAIR_COLORS,
  HAIRSTYLES,
  LEGACY_AVATAR_MAP,
  PRESETS,
  SKINS,
  coerceAvatar,
  mergeAvatarChoice,
  resolveAvatar,
  type AvatarChoice,
} from './avatar';

describe('avatar option matrix (owner-confirmed demo tables)', () => {
  it('has the confirmed dimensions: 4 skins × 6 hairstyles × 4 hair colors × 4 aprons + 6 presets', () => {
    expect(SKINS).toHaveLength(4);
    expect(HAIRSTYLES).toHaveLength(6);
    expect(HAIR_COLORS).toHaveLength(4);
    expect(APRONS).toHaveLength(4);
    expect(PRESETS.map((p) => p.id)).toEqual(['sunny', 'brook', 'meadow', 'ember', 'willow', 'robin']);
  });

  it('every preset choice is in range and resolves to a distinct presetId', () => {
    for (const p of PRESETS) {
      const r = resolveAvatar(p.choice);
      expect(r.presetId).toBe(p.id);
      expect(r.skin).toBe(SKINS[p.choice.skin].hex);
      expect(r.hairId).toBe(HAIRSTYLES[p.choice.hair].id);
      expect(r.hairColor).toBe(HAIR_COLORS[p.choice.hairColor].hex);
      expect(r.apron).toBe(APRONS[p.choice.apron].apron);
      expect(r.strap).toBe(APRONS[p.choice.apron].strap);
    }
  });

  it('a custom (non-preset) choice resolves with presetId null', () => {
    const custom: AvatarChoice = { skin: 3, hair: 5, hairColor: 3, apron: 3 };
    expect(resolveAvatar(custom).presetId).toBeNull();
  });
});

describe('coerceAvatar — save compatibility', () => {
  it('missing / garbage values → the default choice', () => {
    expect(coerceAvatar(undefined)).toEqual(DEFAULT_AVATAR);
    expect(coerceAvatar(null)).toEqual(DEFAULT_AVATAR);
    expect(coerceAvatar('baker')).toEqual(DEFAULT_AVATAR);
    expect(coerceAvatar({ skin: 'x' })).toEqual(DEFAULT_AVATAR);
  });

  it('legacy numeric saves map through LEGACY_AVATAR_MAP to their nearest preset (mapping logged in DECISIONS.md)', () => {
    // old variants were sunny/brook/meadow/ember/cocoa/dusk (indexes 0..5)
    const expected: Record<number, string> = {
      0: 'sunny',
      1: 'brook',
      2: 'meadow',
      3: 'ember',
      4: 'willow', // old "cocoa" (white apron) → Willow (white apron)
      5: 'robin', // old "dusk" → Robin
    };
    expect(LEGACY_AVATAR_MAP).toEqual(['sunny', 'brook', 'meadow', 'ember', 'willow', 'robin']);
    for (const [index, id] of Object.entries(expected)) {
      const preset = PRESETS.find((p) => p.id === id)!;
      expect(coerceAvatar(Number(index))).toEqual(preset.choice);
    }
  });

  it('legacy out-of-range numbers clamp to the nearest end of the map', () => {
    expect(coerceAvatar(-7)).toEqual(PRESETS[0].choice);
    expect(coerceAvatar(42)).toEqual(PRESETS[5].choice);
    expect(coerceAvatar(2.5)).toEqual(DEFAULT_AVATAR); // non-integer → not a legacy index → default
  });

  it('object form: fields clamp into range, missing fields keep the default', () => {
    expect(coerceAvatar({ skin: 99, hair: -1, hairColor: 2, apron: 1 })).toEqual({
      skin: SKINS.length - 1,
      hair: 0,
      hairColor: 2,
      apron: 1,
    });
    expect(coerceAvatar({ apron: 2 })).toEqual({ ...DEFAULT_AVATAR, apron: 2 });
  });

  it('a persisted matrix choice round-trips unchanged', () => {
    const choice: AvatarChoice = { skin: 1, hair: 4, hairColor: 0, apron: 3 };
    expect(coerceAvatar(JSON.parse(JSON.stringify(choice)))).toEqual(choice);
  });
});

describe('mergeAvatarChoice', () => {
  it('merges a partial patch and clamps every field', () => {
    const base: AvatarChoice = { skin: 0, hair: 0, hairColor: 0, apron: 0 };
    expect(mergeAvatarChoice(base, { hair: 5 })).toEqual({ skin: 0, hair: 5, hairColor: 0, apron: 0 });
    expect(mergeAvatarChoice(base, { skin: 99, apron: -2 })).toEqual({
      skin: SKINS.length - 1,
      hair: 0,
      hairColor: 0,
      apron: 0,
    });
    expect(mergeAvatarChoice(base, {})).toEqual(base);
  });
});
