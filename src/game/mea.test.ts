/**
 * M18 MEA artifact — unit tests (pure module + store wiring).
 * Covers: sheet building/lines, text clamping, save coercion, the reducer
 * filing the sheet on Competition startRun, per-round clearing, attachment
 * to the round record at endRound, and hydration of pre-M18 saves.
 */

import { describe, expect, it } from 'vitest';

import {
  MEA_TEXT_MAX,
  buildProtocolSheet,
  clampMeaText,
  coerceMeaArtifact,
  coerceProtocolSheet,
  meaMmss,
  protocolSheetLines,
  type ProtocolSheet,
} from './mea';

import {
  OVEN_RUN_SECONDS,
  PRODUCTION_ROUND_UNIT_SECONDS,
  coerceGameState,
  createInitialState,
  gameReducer,
  type GameAction,
  type GameState,
} from './store';

import { ROUND_TIME_RATIO, type BatterParams, type OvenSettings } from './simulation';

const BATTER: BatterParams = { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 100 };
const SETTINGS: OvenSettings = { heat: 50, humidity: 0, fan: 100 };

function run(state: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, state);
}

/** Start + fully tick out one oven run. */
function completeRun(state: GameState, oven: 'test' | 'service' | 'competition'): GameState {
  const ticks = Array.from({ length: OVEN_RUN_SECONDS[oven] }, () => ({ type: 'tick' }) as GameAction);
  return run(state, { type: 'startRun', oven }, ...ticks);
}

describe('mea.ts pure helpers', () => {
  it('buildProtocolSheet snapshots the inputs and clamps the note', () => {
    const sheet = buildProtocolSheet(2, 'The Final · Tier 2 · City Finals', BATTER, SETTINGS, 50, '  fan full  ');
    expect(sheet).toEqual({
      roundIndex: 2,
      roundLabel: 'The Final · Tier 2 · City Finals',
      batter: BATTER,
      settings: SETTINGS,
      timeCostSeconds: 50,
      note: 'fan full',
    });
    // the snapshot is a copy, not a live reference
    const batter2 = { ...BATTER, chocolate: 99 };
    const sheet2 = buildProtocolSheet(0, 'Qualifier 1', batter2, SETTINGS, 50, '');
    expect(sheet2.batter.chocolate).toBe(99);
    expect(sheet2.batter).not.toBe(batter2);
  });

  it('protocolSheetLines lists temps, times and order, plus the note when present', () => {
    const sheet = buildProtocolSheet(0, 'Qualifier 1', BATTER, SETTINGS, 50, 'my usual protocol');
    const lines = protocolSheetLines(sheet);
    expect(lines).toHaveLength(6);
    expect(lines[0]).toContain('chocolate 40');
    expect(lines[0]).toContain('butter 13');
    expect(lines[1]).toContain('evenness 100');
    expect(lines[2]).toContain('heat 50');
    expect(lines[2]).toContain('fan 100');
    expect(lines[3]).toContain('00:50');
    expect(lines[5]).toContain('my usual protocol');
    // no note → no note line
    const noNote = protocolSheetLines(buildProtocolSheet(0, 'Qualifier 1', BATTER, SETTINGS, 50, ''));
    expect(noNote).toHaveLength(5);
  });

  it('clampMeaText trims and caps at MEA_TEXT_MAX, non-strings → empty', () => {
    expect(clampMeaText('  hello  ')).toBe('hello');
    expect(clampMeaText('x'.repeat(500)).length).toBe(MEA_TEXT_MAX);
    expect(clampMeaText(42)).toBe('');
    expect(clampMeaText(undefined)).toBe('');
  });

  it('meaMmss formats m:ss', () => {
    expect(meaMmss(50)).toBe('00:50');
    expect(meaMmss(150)).toBe('02:30');
  });

  it('coerceProtocolSheet accepts a valid sheet and rejects corrupt ones', () => {
    const sheet = buildProtocolSheet(1, 'Qualifier 2', BATTER, SETTINGS, 50, 'note');
    expect(coerceProtocolSheet(JSON.parse(JSON.stringify(sheet)))).toEqual(sheet);
    expect(coerceProtocolSheet(null)).toBeNull();
    expect(coerceProtocolSheet({})).toBeNull();
    expect(coerceProtocolSheet({ ...sheet, batter: { chocolate: 1 } })).toBeNull();
    expect(coerceProtocolSheet({ ...sheet, timeCostSeconds: -1 })).toBeNull();
    expect(coerceProtocolSheet({ ...sheet, note: 42 })).toEqual({ ...sheet, note: '' });
  });

  it('coerceMeaArtifact validates sheet + justification, empty justification → null', () => {
    const sheet = buildProtocolSheet(0, 'Qualifier 1', BATTER, SETTINGS, 50, '');
    expect(coerceMeaArtifact({ sheet, justification: 'the fan evens it' })).toEqual({
      sheet,
      justification: 'the fan evens it',
    });
    expect(coerceMeaArtifact({ sheet, justification: '   ' })?.justification).toBeNull();
    expect(coerceMeaArtifact({ sheet: null, justification: 'x' })).toBeNull();
    expect(coerceMeaArtifact(undefined)).toBeNull();
  });
});

describe('store wiring: MEA artifact flow', () => {
  it('initial state carries empty MEA draft fields', () => {
    const s = createInitialState();
    expect(s.protocolNote).toBe('');
    expect(s.protocol).toBeNull();
    expect(s.justification).toBeNull();
  });

  it('starting a Competition run files the protocol sheet (snapshot of mix + blind dials + production cost + note)', () => {
    let s = createInitialState();
    s = run(s, { type: 'setProtocolNote', note: 'even spread, fan full' });
    s = run(
      s,
      { type: 'setBatter', key: 'chocolate', value: 40 },
      { type: 'setOvenSetting', oven: 'competition', key: 'heat', value: 50 },
      { type: 'startRun', oven: 'competition' },
    );
    expect(s.protocol).not.toBeNull();
    const sheet = s.protocol as ProtocolSheet;
    expect(sheet.roundIndex).toBe(0);
    expect(sheet.roundLabel).toBe('Qualifier 1');
    expect(sheet.batter.chocolate).toBe(40);
    expect(sheet.settings.heat).toBe(50);
    // production seconds even under a turbo factor — never wall-clock
    expect(sheet.timeCostSeconds).toBe(ROUND_TIME_RATIO.competition * PRODUCTION_ROUND_UNIT_SECONDS);
    expect(sheet.timeCostSeconds).toBe(50);
    expect(sheet.note).toBe('even spread, fan full');
  });

  it('Test/Service runs do not file a sheet', () => {
    const s = completeRun(createInitialState(), 'service');
    expect(s.protocol).toBeNull();
  });

  it('endRound attaches the filed artifact to the round record (jury reveal source)', () => {
    let s = createInitialState();
    s = run(s, { type: 'setProtocolNote', note: 'protocol A' }, { type: 'setJustification', text: 'fan evens the heat' });
    s = completeRun(s, 'competition');
    s = run(s, { type: 'endRound' });
    const record = s.campaign.history[s.campaign.history.length - 1];
    expect(record.mea?.sheet.note).toBe('protocol A');
    expect(record.mea?.justification).toBe('fan evens the heat');
    expect(record.mea?.sheet.roundLabel).toBe('Qualifier 1');
    expect(s.campaign.stage).toBe('jury');
  });

  it('a round without a Competition run records no artifact', () => {
    let s = completeRun(createInitialState(), 'test');
    s = run(s, { type: 'endRound' });
    const record = s.campaign.history[s.campaign.history.length - 1];
    expect(record.mea).toBeUndefined();
  });

  it('freshRound (next qualifier) clears the MEA draft fields', () => {
    let s = createInitialState();
    s = run(s, { type: 'setProtocolNote', note: 'x' }, { type: 'setJustification', text: 'y' });
    s = completeRun(s, 'competition');
    s = run(s, { type: 'endRound' }, { type: 'continueFromJury' });
    expect(s.campaign.roundIndex).toBe(1);
    expect(s.protocol).toBeNull();
    expect(s.protocolNote).toBe('');
    expect(s.justification).toBeNull();
    // the filed artifact stays on the previous round's record
    expect(s.campaign.history[0].mea?.sheet.note).toBe('x');
  });

  it('setProtocolNote/setJustification clamp text and empty justification → null', () => {
    let s = createInitialState();
    s = run(s, { type: 'setProtocolNote', note: 'z'.repeat(500) });
    expect(s.protocolNote.length).toBe(MEA_TEXT_MAX);
    s = run(s, { type: 'setJustification', text: '   ' });
    expect(s.justification).toBeNull();
  });

  it('coerceGameState: pre-M18 saves hydrate with empty MEA fields; valid artifacts survive a round-trip', () => {
    const legacy = createInitialState();
    const legacyJson = JSON.parse(JSON.stringify(legacy));
    delete legacyJson.protocolNote;
    delete legacyJson.protocol;
    delete legacyJson.justification;
    delete legacyJson.profile;
    const hydrated = coerceGameState(legacyJson);
    expect(hydrated).not.toBeNull();
    expect(hydrated!.protocol).toBeNull();
    expect(hydrated!.protocolNote).toBe('');
    expect(hydrated!.justification).toBeNull();
    expect(hydrated!.profile.tier).toBe(1);

    let s = createInitialState();
    s = run(s, { type: 'setProtocolNote', note: 'kept' }, { type: 'setJustification', text: 'why' });
    s = completeRun(s, 'competition');
    s = run(s, { type: 'endRound' });
    const roundTripped = coerceGameState(JSON.parse(JSON.stringify(s)));
    expect(roundTripped).not.toBeNull();
    expect(roundTripped!.protocol?.note).toBe('kept');
    expect(roundTripped!.justification).toBe('why');
    expect(roundTripped!.campaign.history[0].mea?.sheet.note).toBe('kept');
    expect(roundTripped!.campaign.history[0].mea?.justification).toBe('why');

    // a corrupt artifact on an old save is dropped, not fatal
    const corrupt = JSON.parse(JSON.stringify(s));
    corrupt.campaign.history[0].mea = { sheet: { nope: true } };
    const c = coerceGameState(corrupt);
    expect(c).not.toBeNull();
    expect(c!.campaign.history[0].mea).toBeUndefined();
  });
});
