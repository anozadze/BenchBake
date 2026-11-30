/**
 * BenchBake — self-contained result code (M15 classroom fallback).
 *
 * The greenhouse benchmark's rule: "If the relay cannot be reached, every team
 * still gets a result code. Type the codes into the leaderboard." The code is
 * not an identity — it CARRIES the result, so the teacher's board can decode
 * it with no network at all. BenchBake mirrors that exactly, in the
 * continue-code style (docs/continue-code-design.md §2–§4):
 *
 *   display form   BAKE-XXXXX-XXXXX
 *   payload        10 Crockford Base32 chars = 9 data chars + 1 checksum char
 *
 * Data payload (39 bits, packed MSB-first, top 6 of the 45 bits zero):
 *   continue code  20 bits (4 chars × 5 bits — the player identity)
 *   final score     7 bits (0–100)
 *   duration / 5s   7 bits (clamped to 600 s — the SQL check's cap)
 *   rounds won      2 bits (0–3)
 *   rounds lost     2 bits (0–3)
 *   certification   1 bit
 * Checksum (greenhouse): cs = (cs·7 + charValue) mod 32 over the 9 data chars;
 * the 10th char encodes it — one mistyped symbol is caught inline.
 *
 * Pure functions only (src/game/ is JSX-free, sim-style determinism): no
 * Date, no random, no DOM. The name is NOT in the code — the teacher types it
 * beside the code, exactly like the greenhouse's "Add a result code" form.
 */

/** Same Crockford Base32 alphabet as the continue code (no I/L/O/U). */
export const RESULT_CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** What one finished campaign carries, in code form. */
export interface ResultCodePayload {
  /** Canonical 4-char continue code (the player identity). */
  code: string;
  /** Final jury score 0–100. */
  finalScore: number;
  /** Oven-budget seconds consumed (rounded to 5 s in the code). */
  durationSeconds: number;
  roundsWon: number;
  roundsLost: number;
  certification: boolean;
}

const FIELD_BITS = [20, 7, 7, 2, 2, 1] as const;
const DATA_CHARS = 9; // ceil(39 / 5) — the top 6 bits stay zero
const CODE_CHARS = 10; // data + 1 checksum char
const MAX_DURATION_UNITS = 120; // 5 s units → 600 s, matching the room_events/scores SQL check (real cap ≈ 330 s)

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

/** Encode a campaign result into the raw 10-char payload (no BAKE- prefix). */
export function encodeResultCode(payload: ResultCodePayload): string {
  // Fields packed MSB-first, each clamped to its field's range.
  const fields: number[] = [
    Math.max(0, Math.min(0xfffff, codeToBits(payload.code))),
    clamp(Math.round(payload.finalScore), 0, 100),
    clamp(Math.round(payload.durationSeconds / 5), 0, MAX_DURATION_UNITS),
    clamp(Math.round(payload.roundsWon), 0, 3),
    clamp(Math.round(payload.roundsLost), 0, 3),
    payload.certification ? 1 : 0,
  ];
  let big = 0;
  fields.forEach((value, i) => {
    big = big * (1 << FIELD_BITS[i]) + value;
  });
  let chars = '';
  for (let i = 0; i < DATA_CHARS; i++) {
    chars = RESULT_CODE_ALPHABET[big % 32] + chars;
    big = Math.floor(big / 32);
  }
  return chars + checksumChar(chars);
}

/** "BAKE-" + grouped display form (the continue-code prefix style). */
export function formatResultCode(raw10: string): string {
  return `BAKE-${raw10.slice(0, 5)}-${raw10.slice(5)}`;
}

function checksumChar(data9: string): string {
  let cs = 0;
  for (const ch of data9) {
    const v = RESULT_CODE_ALPHABET.indexOf(ch);
    if (v < 0) return RESULT_CODE_ALPHABET[0];
    cs = (cs * 7 + v) % 32;
  }
  return RESULT_CODE_ALPHABET[cs];
}

function codeToBits(code: string): number {
  let bits = 0;
  for (const ch of code) {
    const v = RESULT_CODE_ALPHABET.indexOf(ch);
    if (v < 0) return 0; // malformed identity — encodes as 0 rather than throwing
    bits = bits * 32 + v;
  }
  return bits;
}

function bitsToCode(bits: number): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code = RESULT_CODE_ALPHABET[bits % 32] + code;
    bits = Math.floor(bits / 32);
  }
  return code;
}

/**
 * Canonicalize typed input: uppercase, strip everything non-alphanumeric,
 * drop a pasted display-form prefix (BAKE…), map look-alikes (O→0, I/L→1,
 * U→V) — the continue-code normalization rules (§4) at the 10-char size.
 * Returns the canonical 10 chars, or null when the shape is wrong.
 */
export function normalizeResultCode(input: string): string | null {
  let s = String(input).toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (s.length === CODE_CHARS + 4 && s.startsWith('BAKE')) s = s.slice(4);
  s = s.replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
  if (s.length !== CODE_CHARS) return null;
  for (const ch of s) {
    if (!RESULT_CODE_ALPHABET.includes(ch)) return null;
  }
  return s;
}

/** Decode a typed result code; null when invalid (bad shape or checksum). */
export function decodeResultCode(input: string): ResultCodePayload | null {
  const s = normalizeResultCode(input);
  if (!s) return null;
  if (checksumChar(s.slice(0, DATA_CHARS)) !== s[DATA_CHARS]) return null;
  let big = 0;
  for (const ch of s.slice(0, DATA_CHARS)) {
    big = big * 32 + RESULT_CODE_ALPHABET.indexOf(ch);
  }
  // Extract the fields LSB-first (they were packed MSB-first).
  const out: number[] = [0, 0, 0, 0, 0, 0];
  for (let i = FIELD_BITS.length - 1; i >= 0; i--) {
    const mask = (1 << FIELD_BITS[i]) - 1;
    out[i] = big & mask;
    big = Math.floor(big / (1 << FIELD_BITS[i]));
  }
  const [codeBits, score, durUnits, won, lost, cert] = out;
  // Shape validation beyond the checksum (defense in depth for the board).
  if (score > 100 || won > 3 || lost > 3) return null;
  return {
    code: bitsToCode(codeBits),
    finalScore: score,
    durationSeconds: durUnits * 5,
    roundsWon: won,
    roundsLost: lost,
    certification: cert === 1,
  };
}
