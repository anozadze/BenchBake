/**
 * Unit tests for the M15 self-contained result code (the classroom offline
 * fallback): the code CARRIES the result, so the teacher's board can decode
 * it with no network — greenhouse parity ("every team still gets a result
 * code. Type the codes into the leaderboard.").
 */

import { describe, expect, it } from 'vitest';
import {
  decodeResultCode,
  encodeResultCode,
  formatResultCode,
  normalizeResultCode,
  RESULT_CODE_ALPHABET,
} from './resultCode';

const SAMPLE = {
  code: '7F3K',
  finalScore: 88,
  durationSeconds: 240,
  roundsWon: 3,
  roundsLost: 0,
  certification: false,
};

describe('result code round-trip', () => {
  it('encodes to 10 Crockford chars and decodes the exact payload', () => {
    const raw = encodeResultCode(SAMPLE);
    expect(raw).toMatch(new RegExp(`^[${RESULT_CODE_ALPHABET}]{10}$`));
    expect(decodeResultCode(raw)).toEqual(SAMPLE);
  });

  it('survives the display form: prefix, dashes, lowercase, look-alikes', () => {
    const raw = encodeResultCode(SAMPLE);
    const display = formatResultCode(raw);
    expect(display).toBe(`BAKE-${raw.slice(0, 5)}-${raw.slice(5)}`);
    // Typed messy: prefix without dash, lowercase, O/I/L/U mapped.
    const messy = `bake ${raw.slice(0, 5).toLowerCase()}-${raw
      .slice(5)
      .replace(/0/g, 'O')
      .replace(/1/g, 'L')}`;
    // Only run the look-alike test when the sample actually contains 0/1.
    if (/[01]/.test(raw)) {
      expect(decodeResultCode(messy)).toEqual(SAMPLE);
    }
    expect(decodeResultCode(display)).toEqual(SAMPLE);
    expect(decodeResultCode(raw.toLowerCase())).toEqual(SAMPLE);
  });

  it('carries the certification bit (the M09 grand-final repost)', () => {
    const raw = encodeResultCode({ ...SAMPLE, certification: true });
    expect(decodeResultCode(raw)?.certification).toBe(true);
    expect(decodeResultCode(encodeResultCode(SAMPLE))?.certification).toBe(false);
  });

  it('clamps out-of-range values instead of corrupting neighbors', () => {
    const decoded = decodeResultCode(
      encodeResultCode({ ...SAMPLE, finalScore: 100, durationSeconds: 10_000 }),
    );
    expect(decoded?.finalScore).toBe(100);
    expect(decoded?.durationSeconds).toBe(600); // 120 units × 5s — capped to the SQL check's 600 s
  });
});

describe('result code rejection', () => {
  it('rejects a tampered checksum (one mistyped symbol)', () => {
    const raw = encodeResultCode(SAMPLE);
    const swapped = raw.slice(0, 2) + (raw[2] === 'A' ? 'B' : 'A') + raw.slice(3);
    expect(decodeResultCode(swapped)).toBeNull();
  });

  it('rejects wrong shapes', () => {
    expect(decodeResultCode('')).toBeNull();
    expect(decodeResultCode('SHORT')).toBeNull();
    expect(decodeResultCode('X'.repeat(11))).toBeNull();
    expect(decodeResultCode('!!!!')).toBeNull();
  });

  it('normalize returns canonical 10 chars or null', () => {
    const raw = encodeResultCode(SAMPLE);
    expect(normalizeResultCode(formatResultCode(raw))).toBe(raw);
    expect(normalizeResultCode('nope')).toBeNull();
  });
});
