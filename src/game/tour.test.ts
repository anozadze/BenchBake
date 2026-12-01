/**
 * M14 tests — guided tour data + UI-preference flags.
 * Covers: the ?tour=off parser (deterministic harness dismissal), the shape
 * of both tour definitions (every step complete, targets unique, short-copy
 * rules), the aria-live announcement format, and the three additive store
 * flags (actions, defaults, coercion of pre-M14 saves).
 */
import { describe, expect, it } from 'vitest';
import {
  FRANCHISE_TOUR,
  PHASE1_TOUR,
  parseTourDisabled,
  stepAnnouncement,
} from './tour';
import { coerceGameState, createInitialState, gameReducer } from './store';

describe('parseTourDisabled (?tour=off)', () => {
  it('is disabled only by the exact value "off"', () => {
    expect(parseTourDisabled('?tour=off')).toBe(true);
    expect(parseTourDisabled('?turbo=10&tour=off')).toBe(true);
  });

  it('stays enabled when absent or any other value', () => {
    expect(parseTourDisabled('')).toBe(false);
    expect(parseTourDisabled('?turbo=10')).toBe(false);
    expect(parseTourDisabled('?tour=on')).toBe(false);
    expect(parseTourDisabled('?tour=OFF')).toBe(false); // exact match only
  });
});

describe('tour step definitions', () => {
  it('the Phase 1 tour walks the real kitchen scenes in teaching order', () => {
    const scenes = PHASE1_TOUR.map((s) => s.scene);
    expect(scenes[0]).toBe('Bakery');
    expect(scenes[2]).toBe('Test Oven');
    expect(scenes[3]).toBe('Service Oven');
    expect(scenes[4]).toBe('Competition Kitchen');
    expect(scenes[5]).toBe('Tasting Map');
    // The closing step stays on the current scene (the jury is not a tab).
    expect(scenes[6]).toBeNull();
  });

  it('every step is complete with a unique spotlight target', () => {
    for (const tour of [PHASE1_TOUR, FRANCHISE_TOUR]) {
      expect(tour.length).toBeGreaterThan(0);
      const targets = tour.map((s) => s.target);
      expect(new Set(targets).size).toBe(targets.length);
      for (const step of tour) {
        expect(step.target.length).toBeGreaterThan(0);
        expect(step.title.length).toBeGreaterThan(0);
        expect(step.body.length).toBeGreaterThan(0);
      }
    }
  });

  it('teaches each oven in short, plain sentences (greenhouse rule)', () => {
    for (const step of PHASE1_TOUR) {
      // No sentence in a step body runs on and on: every sentence is short.
      for (const sentence of step.body.split(/[.!?…]\s/)) {
        expect(sentence.split(' ').length).toBeLessThanOrEqual(30);
      }
    }
    // The teaching contract: each oven's step names what it is for.
    const bodies = PHASE1_TOUR.map((s) => s.body).join(' ');
    expect(bodies).toMatch(/one small piece/); // Test Oven
    expect(bodies).toMatch(/full tray/); // Service Oven
    expect(bodies).toMatch(/Only this tray counts/); // Competition Kitchen
    expect(bodies).toMatch(/25 in the big oven/); // Tasting Map (5×5 big oven, 3×3 Service)
    expect(bodies).not.toMatch(/humidity/); // humidity is the big oven's knob only — the Service step must not name it
  });

  it('the delta tour is short (2–3 steps) and needs no navigation', () => {
    expect(FRANCHISE_TOUR.length).toBeGreaterThanOrEqual(2);
    expect(FRANCHISE_TOUR.length).toBeLessThanOrEqual(3);
    for (const step of FRANCHISE_TOUR) expect(step.scene).toBeNull();
  });

  it('announcements read "Step N of M" + title + body', () => {
    const text = stepAnnouncement(PHASE1_TOUR[0], 1, PHASE1_TOUR.length);
    expect(text).toMatch(/^Step 2 of 7\. Welcome to your bakery/);
    expect(text).toContain(PHASE1_TOUR[0].body);
  });
});

describe('UI-preference store flags (M14 — sim never reads these)', () => {
  it('default to false on a fresh campaign', () => {
    const s = createInitialState();
    expect(s.tourSeen).toBe(false);
    expect(s.franchiseTourSeen).toBe(false);
    expect(s.readAloud).toBe(false);
  });

  it('setTourSeen/setFranchiseTourSeen/setReadAloud update the flags', () => {
    let s = createInitialState();
    s = gameReducer(s, { type: 'setTourSeen' });
    s = gameReducer(s, { type: 'setFranchiseTourSeen' });
    s = gameReducer(s, { type: 'setReadAloud', on: true });
    expect(s.tourSeen).toBe(true);
    expect(s.franchiseTourSeen).toBe(true);
    expect(s.readAloud).toBe(true);
    s = gameReducer(s, { type: 'setReadAloud', on: false });
    expect(s.readAloud).toBe(false);
  });

  it('coerce: pre-M14 saves hydrate with all three flags false', () => {
    const fresh = createInitialState();
    // Strip the M14 fields exactly the way a pre-M14 save would look.
    const legacy: Record<string, unknown> = { ...fresh } as unknown as Record<string, unknown>;
    delete legacy.tourSeen;
    delete legacy.franchiseTourSeen;
    delete legacy.readAloud;
    const coerced = coerceGameState(legacy);
    expect(coerced).not.toBeNull();
    expect(coerced!.tourSeen).toBe(false);
    expect(coerced!.franchiseTourSeen).toBe(false);
    expect(coerced!.readAloud).toBe(false);
  });

  it('coerce: saved preferences survive, garbage falls back to false', () => {
    let s = createInitialState();
    s = gameReducer(s, { type: 'setTourSeen' });
    s = gameReducer(s, { type: 'setReadAloud', on: true });
    const coerced = coerceGameState(JSON.parse(JSON.stringify(s)));
    expect(coerced!.tourSeen).toBe(true);
    expect(coerced!.readAloud).toBe(true);
    expect(coerced!.franchiseTourSeen).toBe(false);

    const garbage = { ...JSON.parse(JSON.stringify(s)), tourSeen: 'yes', readAloud: 1 };
    const coerced2 = coerceGameState(garbage);
    expect(coerced2!.tourSeen).toBe(false);
    expect(coerced2!.readAloud).toBe(false);
  });
});
