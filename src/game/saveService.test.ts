/**
 * Unit tests for the M06 save/resume service layer: code format rules
 * (docs/continue-code-design.md §2–§4), payload validation (coerceGameState)
 * and the save/resume actions in the store.
 */

import { describe, expect, it } from 'vitest';
import {
  CODE_ALPHABET,
  CODE_COMBINATIONS,
  formatCode,
  generateCode,
  normalizeCode,
} from './saveService';
import { coerceGameState, createInitialState, gameReducer, type GameState } from './store';

describe('continue-code format', () => {
  it('generates 4 chars from the Crockford Base32 alphabet (no I/L/O/U)', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateCode();
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}$/);
    }
  });

  it('has ≥ 10⁶ combinations (32⁴ = 1,048,576)', () => {
    expect(CODE_COMBINATIONS).toBe(32 ** 4);
    expect(CODE_COMBINATIONS).toBeGreaterThanOrEqual(1_000_000);
  });

  it('generates varied codes (sanity against a stuck PRNG)', () => {
    const codes = new Set(Array.from({ length: 50 }, () => generateCode()));
    expect(codes.size).toBeGreaterThan(40);
  });

  it('formats the display form with the BAKE- prefix', () => {
    expect(formatCode('7F3K')).toBe('BAKE-7F3K');
  });

  it('normalizes case, dashes, spaces and the pasted BAKE- prefix', () => {
    expect(normalizeCode('bake-7f3k')).toBe('7F3K');
    expect(normalizeCode('  BAKE 7F 3K ')).toBe('7F3K');
    expect(normalizeCode('7f3k')).toBe('7F3K');
    expect(normalizeCode('BAKE7F3K')).toBe('7F3K');
  });

  it('maps look-alikes onto canonical symbols (O→0, I/L→1, U→V)', () => {
    expect(normalizeCode('BAKE-O1LU')).toBe('011V');
    expect(normalizeCode('oiul')).toBe('01V1');
  });

  it('rejects wrong lengths and foreign characters without a network call', () => {
    expect(normalizeCode('7F3')).toBeNull();
    expect(normalizeCode('7F3KK')).toBeNull();
    expect(normalizeCode('7F3!')).toBeNull();
    expect(normalizeCode('')).toBeNull();
    // A 4-char input containing an un-mappable symbol is invalid…
    expect(normalizeCode('7F3KX' + 'X')).toBeNull();
    // …but X is fine inside a real 4-char code.
    expect(normalizeCode('7F3X')).toBe('7F3X');
  });

  it('alphabet matches the DB check constraint (no I/L/O/U)', () => {
    expect(CODE_ALPHABET).toHaveLength(32);
    expect(CODE_ALPHABET).not.toMatch(/[ILOU]/);
  });
});

describe('save/resume store actions', () => {
  it('assignSaveCode sets the campaign code; restart clears it', () => {
    let state = gameReducer(createInitialState(), { type: 'assignSaveCode', code: '7F3K' });
    expect(state.saveCode).toBe('7F3K');
    state = gameReducer(state, { type: 'restartCampaign' });
    expect(state.saveCode).toBeNull(); // fresh campaign → fresh code (shell assigns)
  });

  it('hydrateSave replaces the whole state: resume continues exactly', () => {
    const played = gameReducer(createInitialState(), { type: 'assignSaveCode', code: '7F3K' });
    const resumed = gameReducer(
      createInitialState(),
      { type: 'hydrateSave', state: played },
    );
    expect(resumed).toEqual(played);
  });
});

describe('coerceGameState (untrusted save validation)', () => {
  it('round-trips a real state unchanged (except identity)', () => {
    const state: GameState = {
      ...createInitialState(),
      saveCode: '7F3K',
      batter: { chocolate: 42, flour: 41, binder: 17, evenness: 66 },
    };
    const roundTripped = coerceGameState(JSON.parse(JSON.stringify(state)));
    expect(roundTripped).toEqual(state);
  });

  it('clamps out-of-range knobs into 0–100', () => {
    const state = {
      ...createInitialState(),
      batter: { chocolate: 150, flour: -5, binder: 12, evenness: 60 },
    };
    const coerced = coerceGameState(JSON.parse(JSON.stringify(state)));
    expect(coerced?.batter.chocolate).toBe(100);
    expect(coerced?.batter.flour).toBe(0);
  });

  it('rejects garbage, wrong shapes and impossible campaigns', () => {
    expect(coerceGameState(null)).toBeNull();
    expect(coerceGameState('nope')).toBeNull();
    expect(coerceGameState({})).toBeNull();
    expect(coerceGameState({ ...createInitialState(), batter: {} })).toBeNull();
    expect(
      coerceGameState({
        ...createInitialState(),
        campaign: { ...createInitialState().campaign, roundIndex: 99 },
      }),
    ).toBeNull();
    expect(
      coerceGameState({ ...createInitialState(), clock: { secondsLeft: -1, durationSeconds: 110 } }),
    ).toBeNull();
  });

  it('rejects corrupt trays and non-numeric countdowns (reviewer finding 2)', () => {
    const base = createInitialState();
    expect(
      coerceGameState(
        JSON.parse(JSON.stringify({ ...base, trays: { test: { cells: 'not-an-array' } } })),
      ),
    ).toBeNull();
    expect(coerceGameState(JSON.parse(JSON.stringify({ ...base, runs: { service: 'two' } })))).toBeNull();
    expect(coerceGameState(JSON.parse(JSON.stringify({ ...base, runs: { test: -3 } })))).toBeNull();
  });

  it('nulls an invalid saveCode instead of rejecting the whole save', () => {
    const state = { ...createInitialState(), saveCode: 'hack' };
    const coerced = coerceGameState(JSON.parse(JSON.stringify(state)));
    expect(coerced?.saveCode).toBeNull();
  });
});
