#!/usr/bin/env node
/**
 * BenchBake audio generator — synthesizes every SFX + ambient loop for the game
 * (see docs/audio-design.md for the event→file inventory and conventions).
 *
 * Zero dependencies: Node builtins only. Writes 16-bit PCM mono WAV, 48 kHz,
 * peak-normalized to −6 dBFS, into public/audio/. Deterministic: every sample
 * is a pure function of the recipes below (noise comes from a seeded PRNG),
 * so re-runs are byte-identical — same spirit as the deterministic simulation.
 *
 * Run:  node scripts/audio-gen.cjs
 */

'use strict';

const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 48000;
const OUT_DIR = path.join(__dirname, '..', 'public', 'audio');
const PEAK = 0.5; // ≈ −6 dBFS target for every file

// ---------------------------------------------------------------- synth kit

/** Deterministic PRNG (mulberry32, same family as src/game). */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const buf = (sec) => new Float32Array(Math.round(sec * SAMPLE_RATE));

/** Soft attack + exponential decay envelope; linear fade guarantees 0 at both ends. */
function env(n, attackSec, tauSec) {
  const e = new Float32Array(n);
  const a = Math.max(1, Math.round(attackSec * SAMPLE_RATE));
  const fade = Math.round(0.005 * SAMPLE_RATE); // 5 ms anti-click fade
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    let v = i < a ? i / a : Math.exp(-(i - a) / (tauSec * SAMPLE_RATE));
    if (i < fade) v *= i / fade;
    if (i > n - fade) v *= (n - i) / fade;
    e[i] = v;
  }
  return e;
}

function sine(freq, dur, opts = {}) {
  const { attack = 0.005, tau = 0.12, gain = 1, bendTo = null, phase = 0 } = opts;
  const n = Math.round(dur * SAMPLE_RATE), e = env(n, attack, tau), out = new Float32Array(n);
  // bendTo: glide end-frequency (phase-integral so the pitch slides, not jumps)
  let ph = phase * 2 * Math.PI;
  const w0 = 2 * Math.PI * freq / SAMPLE_RATE;
  const w1 = bendTo ? 2 * Math.PI * bendTo / SAMPLE_RATE : w0;
  for (let i = 0; i < n; i++) {
    const w = w0 + (w1 - w0) * (i / n);
    ph += w;
    out[i] = Math.sin(ph) * e[i] * gain;
  }
  return out;
}

function triangle(freq, dur, opts = {}) {
  const { attack = 0.004, tau = 0.1, gain = 1 } = opts;
  const n = Math.round(dur * SAMPLE_RATE), e = env(n, attack, tau), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = (freq * i / SAMPLE_RATE) % 1;
    out[i] = (4 * Math.abs(p - 0.5) - 1) * e[i] * gain; // triangle, 0-phase
  }
  return out;
}

/** Low-passed noise puff (one-pole filter); attack/tau shape the swell. */
function noise(dur, opts = {}) {
  const { lpHz = 1200, attack = 0.005, tau = 0.08, gain = 1, seed = 1 } = opts;
  const n = Math.round(dur * SAMPLE_RATE), e = env(n, attack, tau), out = new Float32Array(n);
  const rnd = mulberry32(seed);
  const alpha = Math.exp(-2 * Math.PI * lpHz / SAMPLE_RATE);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp = alpha * lp + (1 - alpha) * (rnd() * 2 - 1);
    out[i] = lp * e[i] * gain;
  }
  return out;
}

/** Overlay `src` into `dst` starting at `atSec` (additive mix). */
function mix(dst, src, atSec = 0) {
  const off = Math.round(atSec * SAMPLE_RATE);
  for (let i = 0; i < src.length && off + i < dst.length; i++) dst[off + i] += src[i];
  return dst;
}

// ---- Recipes (frequencies in Hz; A4 = 440)
const F4 = 349.23, G4 = 392.0, A3 = 220.0, A4 = 440.0, C5 = 523.25, D5 = 587.33,
      E5 = 659.25, G5 = 783.99, A5 = 880.0;

/** Build one mono buffer; recipes return the raw mixed samples. */
const RECIPES = {
  // ---- Phase 1: UI, ovens, trays, timer
  'ui-tick': () => sine(1300, 0.02, { attack: 0.001, tau: 0.006 }),
  'ui-click': () => {
    const b = buf(0.06);
    mix(b, triangle(260, 0.035, { tau: 0.015 }));
    mix(b, noise(0.03, { lpHz: 900, tau: 0.01, gain: 0.25, seed: 11 }));
    return b;
  },
  'oven-start': () => {
    const b = buf(0.4);
    mix(b, sine(110, 0.12, { attack: 0.004, tau: 0.04, gain: 0.9 }));
    mix(b, noise(0.35, { lpHz: 500, attack: 0.18, tau: 0.1, gain: 0.5, seed: 21 }));
    return b;
  },
  'oven-ding': () => {
    const b = buf(0.7);
    mix(b, sine(659.25, 0.3, { attack: 0.004, tau: 0.09 }));
    mix(b, sine(1318.5, 0.25, { attack: 0.004, tau: 0.05, gain: 0.25 })); // soft overtone
    mix(b, sine(A5, 0.45, { attack: 0.004, tau: 0.15 }), 0.2);
    mix(b, sine(A5 * 2, 0.35, { attack: 0.004, tau: 0.08, gain: 0.2 }), 0.2);
    return b;
  },
  'oven-door': () => {
    const b = buf(0.25);
    mix(b, noise(0.18, { lpHz: 700, attack: 0.03, tau: 0.06, gain: 0.7, seed: 31 }));
    mix(b, sine(180, 0.14, { attack: 0.004, tau: 0.05, gain: 0.5 }));
    return b;
  },
  'tray-land': () => {
    const b = buf(0.22);
    mix(b, sine(90, 0.1, { attack: 0.003, tau: 0.03, gain: 0.9 }));
    mix(b, sine(85, 0.09, { attack: 0.003, tau: 0.03, gain: 0.65 }), 0.09);
    return b;
  },
  'timer-warning': () => {
    const b = buf(0.4);
    mix(b, sine(330, 0.13, { attack: 0.006, tau: 0.045 }));
    mix(b, sine(330, 0.13, { attack: 0.006, tau: 0.045 }), 0.22);
    return b;
  },
  'times-up': () => {
    const b = buf(0.9);
    mix(b, sine(A4, 0.26, { attack: 0.008, tau: 0.07 }));
    mix(b, sine(F4, 0.26, { attack: 0.008, tau: 0.07 }), 0.3);
    mix(b, sine(293.66, 0.3, { attack: 0.008, tau: 0.1 }), 0.58); // D4, warm landing
    return b;
  },

  // ---- Jury & outcomes
  'jury-reveal': () => sine(660, 0.15, { attack: 0.004, tau: 0.05 }),
  'jury-score': () => {
    const b = buf(0.6);
    mix(b, sine(A4, 0.18, { tau: 0.05 }));
    mix(b, sine(554.37, 0.18, { tau: 0.05 }), 0.2);  // C#5
    mix(b, sine(E5, 0.22, { tau: 0.07 }), 0.4);
    return b;
  },
  'win': () => {
    const b = buf(1.2);
    mix(b, triangle(130.81, 1.0, { attack: 0.02, tau: 0.3, gain: 0.4 })); // C3 bass
    mix(b, sine(C5, 0.22, { tau: 0.06 }));
    mix(b, sine(D5, 0.22, { tau: 0.06 }), 0.22);
    mix(b, sine(E5, 0.22, { tau: 0.06 }), 0.44);
    mix(b, sine(G5, 0.6, { tau: 0.2 }), 0.66);
    return b;
  },
  'loss': () => {
    const b = buf(1.0);
    mix(b, sine(E5, 0.26, { tau: 0.07 }));
    mix(b, sine(C5, 0.26, { tau: 0.07 }), 0.3);
    mix(b, sine(A4, 0.42, { tau: 0.12 }), 0.58);
    mix(b, sine(A3, 0.42, { tau: 0.12, gain: 0.6 }), 0.58);
    return b;
  },

  // ---- Failure-state insight stings (friendly-diagnostic, never red-alarm)
  'insight-champion': () => {
    const b = buf(0.9);
    mix(b, sine(G4, 0.14, { tau: 0.04 }));
    mix(b, sine(C5, 0.14, { tau: 0.04 }), 0.15);
    mix(b, sine(E5, 0.14, { tau: 0.04 }), 0.3);
    mix(b, sine(196, 0.34, { attack: 0.01, tau: 0.1, gain: 0.8 }), 0.52); // soft low landing
    return b;
  },
  'insight-gambler': () => {
    const b = buf(1.0);
    mix(b, sine(1200, 0.015, { attack: 0.001, tau: 0.006, gain: 0.5 }));
    mix(b, sine(1200, 0.015, { attack: 0.001, tau: 0.006, gain: 0.5 }), 0.18);
    mix(b, sine(180, 0.7, { attack: 0.08, tau: 0.2, bendTo: 150, gain: 0.7 }), 0.3);
    return b;
  },
  'insight-crowded': () => {
    const b = buf(0.8);
    const blip = (at) => {
      mix(b, sine(440, 0.32, { attack: 0.01, tau: 0.1, gain: 0.7 }), at);
      mix(b, sine(445, 0.32, { attack: 0.01, tau: 0.1, gain: 0.7 }), at); // 5 Hz wobble
    };
    blip(0);
    blip(0.38);
    return b;
  },

  // ---- Phase 2: franchise, drift, certification
  'card-sent': () => {
    const b = buf(0.4);
    mix(b, noise(0.22, { lpHz: 1800, attack: 0.02, tau: 0.07, gain: 0.5, seed: 41 }));
    mix(b, sine(880, 0.12, { tau: 0.04, gain: 0.5 }), 0.18);
    return b;
  },
  'map-arrives': () => {
    const b = buf(0.5);
    mix(b, sine(C5, 0.2, { tau: 0.06 }));
    mix(b, sine(G4, 0.26, { tau: 0.08 }), 0.22);
    return b;
  },
  'drift-found': () => {
    const b = buf(0.8);
    mix(b, sine(C5, 0.12, { tau: 0.035 }));
    mix(b, sine(E5, 0.14, { tau: 0.04 }), 0.12);
    mix(b, sine(1760, 0.45, { attack: 0.02, tau: 0.13, gain: 0.22 }), 0.28); // sparkle tail
    return b;
  },
  'drift-miss': () => sine(220, 0.6, { attack: 0.02, tau: 0.18, bendTo: 180 }),
  'rule-unlock': () => {
    const b = buf(1.0);
    for (const [f, g] of [[261.63, 0.8], [329.63, 0.7], [392, 0.6]])
      mix(b, sine(f, 0.95, { attack: 0.3, tau: 0.25, gain: g }));
    return b;
  },
  'certify': () => {
    const b = buf(0.5);
    mix(b, sine(90, 0.09, { attack: 0.003, tau: 0.03, gain: 0.9 }));
    mix(b, triangle(150, 0.14, { attack: 0.003, tau: 0.04, gain: 0.8 }), 0.24);
    return b;
  },
  'grand-final': () => {
    const b = buf(1.2);
    mix(b, sine(261.63, 0.18, { tau: 0.05 }));
    mix(b, sine(329.63, 0.18, { tau: 0.05 }), 0.18);
    mix(b, sine(392, 0.18, { tau: 0.05 }), 0.36);
    mix(b, sine(C5, 0.5, { tau: 0.15 }), 0.54);
    mix(b, sine(E5, 0.55, { tau: 0.18, gain: 0.8 }), 0.6);
    return b;
  },
};

// Ambient pads: every partial is snapped to an integer number of cycles over the
// loop length, so the junction is sample-continuous (true seamless looping).
const LOOP_SEC = 8;
function ambientPad(partialHz, opts) {
  const { gain = 1, swayHz = 0.125, swayPhase = 0 } = opts;
  const n = Math.round(LOOP_SEC * SAMPLE_RATE), out = new Float32Array(n);
  const f = Math.round(partialHz * LOOP_SEC) / LOOP_SEC; // snap → seamless
  const s = Math.round(swayHz * LOOP_SEC) / LOOP_SEC;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const sway = 0.75 + 0.25 * Math.sin(2 * Math.PI * s * t + swayPhase);
    out[i] = Math.sin(2 * Math.PI * f * t) * gain * sway;
  }
  return out;
}
function ambientNoise(seed, gain) {
  // Very quiet oven-hum hiss, faded fully in/out across the loop so the
  // junction carries no discontinuity.
  const n = Math.round(LOOP_SEC * SAMPLE_RATE), out = new Float32Array(n);
  const rnd = mulberry32(seed);
  const alpha = Math.exp(-2 * Math.PI * 220 / SAMPLE_RATE);
  let lp = 0;
  const fadeN = Math.round(1.0 * SAMPLE_RATE);
  for (let i = 0; i < n; i++) {
    lp = alpha * lp + (1 - alpha) * (rnd() * 2 - 1);
    const edge = Math.min(1, i / fadeN, (n - i) / fadeN);
    out[i] = lp * gain * edge;
  }
  return out;
}
const AMBIENT = {
  'ambient-bakery': () => {
    const b = buf(LOOP_SEC);
    mix(b, ambientPad(130.81, { gain: 0.9, swayPhase: 0 }));
    mix(b, ambientPad(196.0, { gain: 0.6, swayPhase: 2.1 }));
    mix(b, ambientPad(329.63, { gain: 0.4, swayPhase: 4.2 }));
    mix(b, ambientPad(587.33, { gain: 0.15, swayPhase: 1.0 }));
    mix(b, ambientNoise(101, 0.06));
    return b;
  },
  'ambient-tense': () => {
    const b = buf(LOOP_SEC);
    mix(b, ambientPad(123.47, { gain: 0.85, swayHz: 0.25 })); // B2-ish, darker
    mix(b, ambientPad(185.0, { gain: 0.55, swayHz: 0.25, swayPhase: 2.5 }));
    mix(b, ambientPad(311.13, { gain: 0.4, swayHz: 0.25, swayPhase: 4.5 }));
    mix(b, ambientNoise(103, 0.09));
    // subtle 2 s pressure pulse
    for (let i = 0; i < b.length; i++)
      b[i] *= 0.9 + 0.1 * Math.sin(2 * Math.PI * (i / SAMPLE_RATE) / 2) ** 2;
    return b;
  },
  'ambient-final': () => {
    const b = buf(LOOP_SEC);
    mix(b, ambientPad(174.61, { gain: 0.8 }));  // F3
    mix(b, ambientPad(220.0, { gain: 0.6, swayPhase: 1.9 })); // A3
    mix(b, ambientPad(261.63, { gain: 0.5, swayPhase: 3.7 })); // C4
    mix(b, ambientPad(329.63, { gain: 0.3, swayPhase: 5.1 })); // E4
    mix(b, ambientNoise(107, 0.04));
    return b;
  },
};

// ---------------------------------------------------------------- WAV writer

function writeWav(file, samples) {
  // Peak-normalize, then hard-guarantee no DC clip.
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  const g = peak > 0 ? PEAK / peak : 1;
  const n = samples.length;
  const pcm = Buffer.alloc(44 + n * 2);
  pcm.write('RIFF', 0);
  pcm.writeUInt32LE(36 + n * 2, 4);
  pcm.write('WAVE', 8);
  pcm.write('fmt ', 12);
  pcm.writeUInt32LE(16, 16);          // fmt chunk size
  pcm.writeUInt16LE(1, 20);           // PCM
  pcm.writeUInt16LE(1, 22);           // mono
  pcm.writeUInt32LE(SAMPLE_RATE, 24);
  pcm.writeUInt32LE(SAMPLE_RATE * 2, 28); // byte rate
  pcm.writeUInt16LE(2, 32);           // block align
  pcm.writeUInt16LE(16, 34);          // bits per sample
  pcm.write('data', 36);
  pcm.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i] * g));
    pcm.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(file, pcm);
  return pcm;
}

// ---------------------------------------------------------------- run + self-verify

fs.mkdirSync(OUT_DIR, { recursive: true });

let written = 0;
for (const [name, recipe] of Object.entries(RECIPES)) {
  const file = path.join(OUT_DIR, `${name}.wav`);
  writeWav(file, recipe());
  written++;
}
for (const [name, recipe] of Object.entries(AMBIENT)) {
  const file = path.join(OUT_DIR, `${name}.wav`);
  writeWav(file, recipe());
  written++;
}

// Self-verify: re-read every file, assert a valid 48 kHz 16-bit mono PCM header
// AND a healthy peak (files are peak-normalized to PEAK = 0.5 ≈ −6 dBFS, so a
// silent/near-silent file is a synthesis bug — the M11 hotfix added this after
// a `const n = buf(dur)` bug shipped all-zero WAVs that header checks missed).
let failures = 0;
for (const name of [...Object.keys(RECIPES), ...Object.keys(AMBIENT)]) {
  const file = path.join(OUT_DIR, `${name}.wav`);
  const p = fs.readFileSync(file);
  let peak = 0;
  for (let i = 44; i + 1 < p.length; i += 2) {
    peak = Math.max(peak, Math.abs(p.readInt16LE(i)) / 32768);
  }
  const ok =
    p.toString('ascii', 0, 4) === 'RIFF' &&
    p.toString('ascii', 8, 12) === 'WAVE' &&
    p.toString('ascii', 12, 16) === 'fmt ' &&
    p.readUInt16LE(20) === 1 &&           // PCM
    p.readUInt16LE(22) === 1 &&           // mono
    p.readUInt32LE(24) === SAMPLE_RATE &&
    p.readUInt16LE(34) === 16 &&          // bits
    p.toString('ascii', 36, 40) === 'data' &&
    p.readUInt32LE(40) === p.length - 44 &&
    peak > 0.4;                           // NOT silent (peak-normalized to 0.5)
  const dur = (p.readUInt32LE(40) / 2 / SAMPLE_RATE).toFixed(2);
  const kb = (p.length / 1024).toFixed(0);
  if (!ok) failures++;
  console.log(`${ok ? 'ok ' : 'FAIL'}  ${name}.wav  ${dur}s  ${kb} KB  peak=${peak.toFixed(3)}`);
}

if (failures) {
  console.error(`\n${failures} file(s) failed verification (header or silent-peak).`);
  process.exit(1);
}
console.log(`\n${written} WAV files written to public/audio/ and header-verified.`);
