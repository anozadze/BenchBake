/**
 * Name-at-start tests — the start screen lets the player give their baker a
 * name (stored as GameState.playerName via the new `setStartName` action),
 * and the campaign-end name decision (M07 `setPlayerName`) respects it:
 * prefilled as the default, confirmable in one click, while "Stay anonymous"
 * (setPlayerName(null)) still overrides it. Old saves without the field
 * coerce to the pre-name default (playerName null, nameDecided false).
 */

import { describe, expect, it } from 'vitest';

import { coerceGameState, createInitialState, gameReducer, type GameState } from './store';

describe('setStartName (name-at-start)', () => {
  it('stores the name but does NOT mark the name decision', () => {
    const s0 = createInitialState();
    const s1 = gameReducer(s0, { type: 'setStartName', name: 'Flora' });
    expect(s1.playerName).toBe('Flora');
    expect(s1.nameDecided).toBe(false);
  });

  it('trims and treats empty as null (undecided)', () => {
    const s0 = createInitialState();
    expect(gameReducer(s0, { type: 'setStartName', name: '  Flora  ' }).playerName).toBe('Flora');
    expect(gameReducer(s0, { type: 'setStartName', name: '' }).playerName).toBeNull();
    expect(gameReducer(s0, { type: 'setStartName', name: null }).playerName).toBeNull();
    expect(gameReducer(s0, { type: 'setStartName', name: '' }).nameDecided).toBe(false);
  });

  it('is a no-op when the name is unchanged', () => {
    const s0 = gameReducer(createInitialState(), { type: 'setStartName', name: 'Flora' });
    expect(gameReducer(s0, { type: 'setStartName', name: 'Flora' })).toBe(s0);
  });

  it('campaign-end "Save name" confirms the start name in one step', () => {
    const s0 = gameReducer(createInitialState(), { type: 'setStartName', name: 'Flora' });
    const s1 = gameReducer(s0, { type: 'setPlayerName', name: 'Flora' });
    expect(s1.playerName).toBe('Flora');
    expect(s1.nameDecided).toBe(true);
  });

  it('"Stay anonymous" at the campaign end overrides the start name', () => {
    const s0 = gameReducer(createInitialState(), { type: 'setStartName', name: 'Flora' });
    const s1 = gameReducer(s0, { type: 'setPlayerName', name: null });
    expect(s1.playerName).toBeNull();
    expect(s1.nameDecided).toBe(true);
  });

  it('a fresh restart clears the start name (new campaign)', () => {
    const s0 = gameReducer(createInitialState(), { type: 'setStartName', name: 'Flora' });
    const s1 = gameReducer(s0, { type: 'restartCampaign' });
    expect(s1.playerName).toBeNull();
    expect(s1.nameDecided).toBe(false);
  });
});

describe('coerceGameState — name-at-start coercion', () => {
  it('pre-name saves coerce to the pre-name default', () => {
    const raw = JSON.parse(JSON.stringify(createInitialState())) as Record<string, unknown>;
    delete raw.playerName;
    delete raw.nameDecided;
    const s = coerceGameState(raw);
    expect(s).not.toBeNull();
    expect((s as GameState).playerName).toBeNull();
    expect((s as GameState).nameDecided).toBe(false);
  });

  it('a valid start name survives a save/load round-trip', () => {
    const s0 = gameReducer(createInitialState(), { type: 'setStartName', name: 'Flora' });
    const s1 = coerceGameState(JSON.parse(JSON.stringify(s0)));
    expect(s1).not.toBeNull();
    expect((s1 as GameState).playerName).toBe('Flora');
    expect((s1 as GameState).nameDecided).toBe(false);
  });

  it('malformed names coerce to null; overlong names truncate to NAME_MAX (M07 contract)', () => {
    const s0 = createInitialState();
    for (const bad of ['x', 'bad<script>', 42, {}]) {
      const raw = { ...JSON.parse(JSON.stringify(s0)), playerName: bad };
      const s = coerceGameState(raw) as GameState;
      expect(s.playerName).toBeNull();
    }
    const raw = { ...JSON.parse(JSON.stringify(s0)), playerName: 'a'.repeat(25) };
    expect((coerceGameState(raw) as GameState).playerName).toBe('a'.repeat(20));
  });
});
