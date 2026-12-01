#!/usr/bin/env node
/**
 * BenchBake — social-preview image generator (M13 launch hardening: og:image).
 *
 * Deterministically renders public/og-image.png (1200x630) in the locked Warm
 * Bakery palette: cream page, faint warm tiles, amber top bar, the 5x5
 * brownie "tasting map" in the heat-map gradient, and a blocky pixel-font
 * "BenchBake" wordmark. No third-party assets; pngjs is already a devDep.
 *
 *   node scripts/og-image-gen.cjs
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

const W = 1200;
const H = 630;

/* Locked palette (STYLE.md §3 / §12). */
const BG = [0xf6, 0xe8, 0xd2];
const TILE_A = [0xf3, 0xe3, 0xc6];
const TILE_B = [0xf0, 0xdf, 0xbf];
const TOP_A = [0xfb, 0xe3, 0xb7];
const TOP_B = [0xf8, 0xd9, 0xa0];
const INK = [0x20, 0x20, 0x20]; // --wb-ink
const CHOC = [0x4a, 0x2c, 0x1a]; // --choc
const BAD = [0xc8, 0x5a, 0x4a];
const MID = [0xe8, 0x83, 0x3a];
const GOOD = [0x7a, 0xa0, 0x5a];
const PANEL = [0xff, 0xfa, 0xf0];

/* 5x7 pixel font for the letters in "BenchBake" (1 = ink). */
const FONT = {
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  n: ['00000', '00000', '10110', '11001', '10001', '10001', '10001'],
  c: ['00000', '00000', '01110', '10000', '10000', '10001', '01110'],
  h: ['10000', '10000', '10110', '11001', '10001', '10001', '10001'],
  a: ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
  k: ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
};

const png = new PNG({ width: W, height: H });
const px = png.data;

function set(x, y, [r, g, b]) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
}
function fill(x0, y0, w, h, c) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, c);
}
function lerp(a, b, t) {
  return [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
}

/* Page: cream with faint warm tiles. */
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, BG);
const T = 60;
for (let ty = 0; ty * T < H; ty++)
  for (let tx = 0; tx * T < W; tx++)
    fill(tx * T, ty * T, T, T, (tx + ty) % 2 ? TILE_A : TILE_B);

/* Amber top bar (game TopBar language). */
for (let y = 0; y < 96; y++)
  for (let x = 0; x < W; x++) set(x, y, lerp(TOP_A, TOP_B, y / 96));
fill(0, 94, W, 4, [0xee, 0xd9, 0xae]);

/* Blocky "BenchBake" wordmark in the top bar. */
const word = 'BenchBake';
const scale = 7;
const cw = 5 * scale + scale;
let tx0 = 56;
const ty0 = 20;
for (const ch of word) {
  const g = FONT[ch];
  if (!g) { tx0 += cw; continue; }
  for (let r = 0; r < 7; r++)
    for (let c = 0; c < 5; c++)
      if (g[r][c] === '1') fill(tx0 + c * scale, ty0 + r * scale, scale, scale, CHOC);
  tx0 += cw;
}

/* The 5x5 tasting-map tray, centered lower-right, heat-map gradient cells. */
const cell = 84;
const gap = 12;
const tray = cell * 5 + gap * 6;
const ox = Math.round((W - tray) / 2 + 60);
const oy = 150;
fill(ox - gap, oy - gap, tray, tray, PANEL); // paper tray
fill(ox - gap, oy - gap, tray, 10, [0xf0, 0xe2, 0xc2]); // hairline hint
for (let r = 0; r < 5; r++) {
  for (let c = 0; c < 5; c++) {
    /* gradient bad -> mid -> good across the diagonal, like a real map */
    const t = (r + c) / 8;
    const col = t < 0.5 ? lerp(BAD, MID, t * 2) : lerp(MID, GOOD, (t - 0.5) * 2);
    const x0 = ox + gap + c * (cell + gap);
    const y0 = oy + gap + r * (cell + gap);
    fill(x0, y0, cell, cell, col);
    fill(x0, y0, cell, 8, lerp(col, [255, 255, 255], 0.18)); // top highlight
    for (let i = 0; i < 4; i++) { // --wb-ink outline
      fill(x0 + i, y0, 1, cell, INK); fill(x0 + cell - 1 - i, y0, 1, cell, INK);
      fill(x0, y0 + i, cell, 1, INK); fill(x0, y0 + cell - 1 - i, cell, 1, INK);
    }
  }
}

/* A chocolate-bar logo mark left of the tray. */
const bx = 120, by = 260, bs = 26;
for (let r = 0; r < 4; r++)
  for (let c = 0; c < 3; c++)
    fill(bx + c * (bs + 6), by + r * (bs + 6), bs, bs, CHOC);

const out = path.join(__dirname, '..', 'public', 'og-image.png');
fs.writeFileSync(out, PNG.sync.write(png));
console.log('wrote', out, `${W}x${H}`);
