/**
 * mapColors — THE shared tasting-map color helper (STYLE.md §5).
 *
 * Every map-like surface in BenchBake (Test Oven result, jury tray, Phase 2
 * franchise comparison grids) interpolates scores through this ONE function.
 * Never restyle a map per-screen; never hardcode map colors anywhere else.
 *
 * Plain TypeScript, no React.
 *
 * Score → color (continuous heat-map):
 *   0   → #c85a4a  (--bad,  "burnt/raw" end)
 *   50  → #e8833a  (--mid,  halfway)
 *   100 → #7aa05a  (--good, "just right" end)
 *
 * Null/undefined (a cell that was never baked) → the neutral --panel-soft
 * color, mirroring the token in tokens.css (#f9f0de).
 */

/** Locked palette endpoints, mirrored from tokens.css / STYLE.md §3. */
const BAD: RGB = { r: 0xc8, g: 0x5a, b: 0x4a }; // #c85a4a  score 0
const MID: RGB = { r: 0xe8, g: 0x83, b: 0x3a }; // #e8833a  score 50
const GOOD: RGB = { r: 0x7a, g: 0xa0, b: 0x5a }; // #7aa05a  score 100

/** Neutral fill for cells with no score (mirrors --panel-soft). */
export const EMPTY_CELL_COLOR = '#f9f0de';

interface RGB {
  r: number;
  g: number;
  b: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mix(from: RGB, to: RGB, t: number): RGB {
  return {
    r: Math.round(lerp(from.r, to.r, t)),
    g: Math.round(lerp(from.g, to.g, t)),
    b: Math.round(lerp(from.b, to.b, t)),
  };
}

function toHex({ r, g, b }: RGB): string {
  const h = (n: number) => n.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/**
 * Continuous score→color interpolation, 0–100.
 *
 * - score 0–50:   --bad → --mid
 * - score 50–100: --mid → --good
 * - Values outside 0–100 are clamped; null/undefined/NaN → EMPTY_CELL_COLOR.
 *
 * Returns a hex string so it can be used as an SVG `fill` or CSS color alike.
 */
export function scoreToColor(score: number | null | undefined): string {
  if (score === null || score === undefined || !Number.isFinite(score)) {
    return EMPTY_CELL_COLOR;
  }
  const s = Math.min(100, Math.max(0, score));
  return toHex(s <= 50 ? mix(BAD, MID, s / 50) : mix(MID, GOOD, (s - 50) / 50));
}
