#!/usr/bin/env node
/**
 * BenchBake — reusable e2e harness (M05, DECISIONS.md "turbo-clock + e2e
 * harness" speedup). Drives the REAL UI in a 400×850 phone viewport with
 * puppeteer and plays full campaign paths, parameterized by:
 *
 *   --turbo=N        the ?turbo=N clock speedup (default 10). turbo=1 runs
 *                    real-time durations — use it for the pacing measurement.
 *   --scenario=NAME  win | gambler | champion | crowded | franchise |
 *                    franchise-fragile | mea      (default: win)
 *   --url=URL        reuse an already-running server instead of spawning one
 *                    (default: spawn `vite --port 5199` in this repo)
 *   --dwell=F        human-cadence dwell multiplier for the pacing model
 *                    (0 = as fast as the UI allows; pacing runs use 1 — the
 *                    same modeled reading/tuning cadence as the M04 measure)
 *
 * Output: a JSON summary on stdout (scenario, turbo, per-round oven+wall
 * times, jury scores, outcome, console errors) and exit code 0/1.
 *
 * Scenarios:
 *   win      — 2 qualifiers + final, tuned toward the ideal blend, Test + *
 *              Service + Competition each round → campaign won.
 *   gambler  — Competition-only rounds → "Competition Gambler" insight.
 *   champion — near-perfect Test piece, then a cold/humid big oven →
 *              "Test Oven Champion" insight.
 *   crowded  — empty Qualifier 1, then a rushed, untuned Service run in
 *              Qualifier 2 → "Crowded Tray" insight.
 *   franchise — win Phase 1, hand the recipe over, then play the certification
 *              loop (M09): free cards first (see the divergence), then pin +
 *              per-kitchen compensation → certified → grand final. Reports
 *              the handover→certification wall seconds — at turbo=1 + dwell=1
 *              that is the M09 pacing acceptance number.
 *   franchise-fragile — win Phase 1 with a LUCKY recipe (just past the bar,
 *              mediocre spreading), then play the best possible cards for all
 *              three iterations → the season must end WITHOUT the stamp
 *              (the fragile-recipe payoff, verified through the real UI).
 *
 * Examples:
 *   node scripts/e2e/full-round.mjs --turbo=10 --scenario=win
 *   node scripts/e2e/full-round.mjs --turbo=1 --scenario=win --dwell=1   # pacing
 */

import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import puppeteer from 'puppeteer';
import { startMockSupabase } from './mock-supabase.mjs';

/* ------------------------------------------------------------------ args */

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([a-zA-Z]+)=(.*)$/);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), true];
  }),
);
const TURBO = Math.max(1, parseInt(args.turbo ?? '10', 10) || 10);
const SCENARIO = args.scenario ?? 'win';
const DWELL = parseFloat(args.dwell ?? '0') || 0;
const BASE_URL = args.url ?? null;
const PORT = 5199;

const VALID = ['win', 'gambler', 'champion', 'crowded', 'franchise', 'franchise-fragile', 'mea'];
if (!VALID.includes(SCENARIO)) {
  console.error(`Unknown scenario "${SCENARIO}". Valid: ${VALID.join(', ')}`);
  process.exit(2);
}

/* ------------------------------------------------------- human-dwell model */

/**
 * Modeled human cadence (seconds), matching the M04 accepted methodology
 * (≈259s/round = 150s of sequential oven durations under the owner's 2026-11-29
 * 1:3:10 / 02:30 budget + ≈109s reading/tuning dwell; DECISIONS.md M04 timing
 * row). Reading is human time and is NOT scaled by turbo; it scales with
 * --dwell only.
 */
const DWELL_MODEL = {
  tuneSlider: 2, // per slider nudge (read, drag, check)
  readTray: 12, // read a landed tray's map/notes before the next bake
  readJury: 25, // read the jury tasting screen (map + comments)
  readInsight: 20, // read a failure insight screen
  readEvent: 5, // read the round event banner
  navigate: 2, // scene tab navigation
  readHandover: 20, // read the Phase 2 handover screen (recipe card + map)
  writeCards: 30, // write/adjust one iteration's four instruction cards
  readComparison: 25, // read the comparison screen (5 maps + staff comments)
  // M10 drift episodes (contract: ≈2 min deduction each, ≈3–4 min together).
  readEpisodeIntro: 15, // read the case story screen
  readEpisodeEvidence: 50, // read 5 calibration maps + staff comments + accuse
  readEpisodeWrong: 15, // read the friendly wrong-answer response, re-check maps
  readEpisodeResolve: 20, // read the reveal + the best-practice rule
  // M18: writing the MEA protocol note / post-bake justification (one line).
  writeMeaLine: 10,
};

function dwell(seconds) {
  const scaled = seconds * DWELL * (TURBO > 1 ? 1 / Math.sqrt(TURBO) : 1);
  if (scaled <= 0) return sleep(0);
  return sleep(scaled * 1000);
}

/* ----------------------------------------------------------------- server */

/** Kill a spawn(...) child INCLUDING its tree (Windows spawns via cmd.exe). */
function killTree(child) {
  if (!child) return;
  if (process.platform === 'win32' && child.pid) {
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

async function startServer(supabaseEnv = {}) {
  // Find a free port first: a leftover server must not fail the run.
  const net = await import('node:net');
  const port = await new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolve(p));
    });
    srv.on('error', reject);
  });
  const child = spawn('npx', ['vite', '--port', String(port), '--strictPort'], {
    cwd: process.cwd(),
    shell: process.platform === 'win32',
    stdio: 'pipe',
    // Force the Supabase env EMPTY by default (a project .env must not make
    // harness runs depend on the owner's cloud — empty string wins over .env
    // in Vite). The franchise scenarios inject the MOCK Supabase instead, to
    // assert the board POSTs (campaignEnd row + M09 certification repost).
    env: {
      ...process.env,
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_ANON_KEY: '',
      ...supabaseEnv,
    },
  });
  const started = new Promise((resolve, reject) => {
    // Vite's banner carries ANSI codes (even around the port number), so
    // strip them before matching the URL the app serves under the
    // vite.config base (/BenchBake/).
    child.stdout.on('data', (d) => {
      const plain = String(d).replace(/\x1b\[[0-9;]*m/g, '');
      const m = plain.match(/http:\/\/localhost:(\d+)\//);
      if (m) resolve(`http://localhost:${m[1]}/BenchBake/`);
    });
    child.on('exit', (code) => reject(new Error(`vite exited early (${code})`)));
  });
  const url = await Promise.race([
    started,
    sleep(30000).then(() => {
      throw new Error('vite did not report ready within 30s');
    }),
  ]);
  return { child, url };
}

/* ------------------------------------------------------------ page helpers */

const errors = [];

function textIncludes(page, text) {
  return page.evaluate(
    (t) => document.body?.innerText.includes(t) ?? false,
    text,
  );
}

async function waitForText(page, text, timeoutMs = 30000) {
  const start = Date.now();
  while (!(await textIncludes(page, text))) {
    if (Date.now() - start > timeoutMs) {
      throw new Error(`waitForText timed out after ${timeoutMs}ms: "${text}"`);
    }
    await sleep(100);
  }
}

/** Poll fn until it returns a truthy value (score-log assertions). */
async function until(fn, timeoutMs = 20000, what = 'condition') {
  const start = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - start > timeoutMs) throw new Error(`until() timed out: ${what}`);
    await sleep(150);
  }
}

async function clickButtonByText(page, text, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const clicked = await page.evaluate((t) => {
      const buttons = [...document.querySelectorAll('button')];
      const btn = buttons.find((b) => b.textContent?.trim().includes(t) && !b.disabled);
      if (!btn) return false;
      btn.click();
      return true;
    }, text);
    if (clicked) return;
    await sleep(100);
  }
  throw new Error(`clickButtonByText timed out: "${text}"`);
}

/** Set a labelled Slider (label element → input[for]) to a value, React-safe. */
async function setSlider(page, label, value) {
  await page.evaluate(
    ({ label: l, value: v }) => {
      const labels = [...document.querySelectorAll('label')];
      // endsWith: scene sliders may prefix an emoji icon to the label text.
      const el = labels.find((n) => n.textContent?.trim().endsWith(l));
      if (!el) throw new Error(`slider label not found: ${l}`);
      const input = document.getElementById(el.htmlFor);
      if (!input || input.type !== 'range') throw new Error(`range input not found for ${l}`);
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      ).set;
      setter.call(input, String(v));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    { label, value },
  );
  await dwell(DWELL_MODEL.tuneSlider);
}

/** Set a text input by data-testid to a value, React-safe (native setter). */
async function setInput(page, testId, value) {
  await page.evaluate(
    ({ testId: id, value: v }) => {
      const input = document.querySelector(`[data-testid="${id}"]`);
      if (!input || input.tagName !== 'INPUT') throw new Error(`input not found: ${id}`);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, String(v));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    { testId, value },
  );
}

/** Scenes grouped under the Ovens tab (owner feedback fold-in): reaching them
 *  needs the parent tab click first, then the sub-tab. */
const OVEN_SCENES = ['Test Oven', 'Service Oven', 'Competition Kitchen'];

async function gotoScene(page, scene) {
  if (OVEN_SCENES.includes(scene)) {
    await clickButtonByText(page, 'Ovens');
    await dwell(DWELL_MODEL.navigate);
  }
  await clickButtonByText(page, scene);
  await dwell(DWELL_MODEL.navigate);
}

/**
 * Wait until every in-flight run has landed and the round end is up. Two
 * possible endings: the shell's auto end-round (budget fully spent → the
 * jury takes over by itself) or the Serve button becoming clickable.
 * Returns 'auto' when the jury stage appeared by itself.
 */
async function waitForBakesToFinish(page, timeoutMs = 120000) {
  const start = Date.now();
  for (;;) {
    const state = await page.evaluate(() => {
      if (document.querySelector('[data-testid="jury-stage"]')) return 'auto';
      if (document.querySelector('[data-testid="insight-screen"]')) return 'insight';
      const serve = [...document.querySelectorAll('button')].find(
        (b) => b.textContent?.includes('Serve to the jury') && !b.disabled,
      );
      return serve ? 'serve' : null;
    });
    if (state === 'serve' || state === 'auto') return state;
    if (Date.now() - start > timeoutMs) {
      throw new Error('waitForBakesToFinish timed out');
    }
    await sleep(150);
  }
}

/**
 * End the round: click "Serve to the jury" as soon as it is clickable — the
 * click happens inside the same DOM evaluation that finds the button, so the
 * auto-end can't race it away — or until the round ends by itself.
 */
async function serveToJury(page, timeoutMs = 120000) {
  const start = Date.now();
  for (;;) {
    const state = await page.evaluate(() => {
      if (document.querySelector('[data-testid="jury-stage"]')) return 'auto';
      if (document.querySelector('[data-testid="insight-screen"]')) return 'insight';
      const serve = [...document.querySelectorAll('button')].find(
        (b) => b.textContent?.includes('Serve to the jury') && !b.disabled,
      );
      if (serve) {
        serve.click();
        return 'clicked';
      }
      return null;
    });
    if (state === 'auto' || state === 'insight' || state === 'clicked') return state;
    if (Date.now() - start > timeoutMs) throw new Error('serveToJury timed out');
    await sleep(150);
  }
}

/* --------------------------------------------------------------- scenarios */

/** Bakery slider labels → target values for the ideal blend. M17: eggs and
 *  butter are separate sliders now (the old ideal binder 25 = 12 eggs + 13
 *  butter, the save-migration split). */
const IDEAL_SLIDERS = [
  ['Chocolate', 40],
  ['Flour', 35],
  ['Eggs', 12],
  ['Butter', 13],
  ['Spreading evenness', 100],
];

/** Whether any oven is currently mid-bake (its "Baking…" copy is visible). */
async function anyBakeInFlight(page) {
  return page.evaluate(() => document.body?.innerText.includes('Baking') ?? false);
}

/** Wait until the oven showing `bakingText` has landed its tray. */
async function waitBakeDone(page, timeoutMs = 120000) {
  const start = Date.now();
  while (await anyBakeInFlight(page)) {
    if (Date.now() - start > timeoutMs) {
      throw new Error('waitBakeDone timed out');
    }
    await sleep(150);
  }
}

/**
 * One tuned round, played the way the loop intends — SEQUENTIALLY, feedback
 * first (test → read → tune → service → read → competition): the game's
 * teaching loop makes parallel-everything a speed-run outlier, not the
 * normal cadence. `sliders` defaults to the ideal blend; the fragile
 * franchise path passes a lucky-but-legal winning mix instead. Returns the
 * jury score shown for the round.
 */
async function playTunedRound(page, roundIdx, sliders = IDEAL_SLIDERS, opts = {}) {
  const t0 = Date.now();
  await gotoScene(page, 'Bakery');
  for (const [label, value] of sliders) {
    await setSlider(page, label, value);
  }
  await dwell(DWELL_MODEL.readEvent);

  // Test Oven: the cheap diagnostic run — wait, then read before tuning on.
  await gotoScene(page, 'Test Oven');
  await clickButtonByText(page, 'Bake!');
  await waitBakeDone(page);
  await dwell(DWELL_MODEL.readTray);

  // Service Oven: tuned dials for a controlled bake, wait, read the peek.
  await gotoScene(page, 'Service Oven');
  await setSlider(page, 'Heat', 50);
  await setSlider(page, 'Humidity', 0);
  await setSlider(page, 'Fan', 100);
  await clickButtonByText(page, 'Bake a tray');
  await waitBakeDone(page);
  await dwell(DWELL_MODEL.readTray);

  // Competition Kitchen: same tuned dials for the official tray.
  await gotoScene(page, 'Competition Kitchen');
  await setSlider(page, 'Heat', 50);
  await setSlider(page, 'Humidity', 0);
  await setSlider(page, 'Fan', 100);
  // M18 mea scenario: the protocol sheet panel is there in the prep, and the
  // note is written BEFORE the blind bake.
  if (opts.mea) {
    await page.waitForSelector('[data-testid="protocol-sheet"]', { timeout: 15000 });
    await setInput(page, 'protocol-note-input', 'Even spread, fan full — my usual protocol.');
    await dwell(DWELL_MODEL.writeMeaLine);
  }
  await clickButtonByText(page, 'Bake the official tray'); // files the sheet (M18)
  // M18 mea scenario: the post-bake justification input appears once the tray
  // has landed (the competition scene's countdown copy has no "Baking" text,
  // so wait for the input itself rather than anyBakeInFlight).
  if (opts.mea) {
    await page.waitForSelector('[data-testid="justification-input"]', { timeout: 60000 });
    await setInput(page, 'justification-input', 'The fan evens the heat, so the big tray should match the Service one.');
    await dwell(DWELL_MODEL.writeMeaLine);
  }
  await waitBakeDone(page);

  await serveToJury(page);
  await page.waitForSelector('[data-testid="jury-stage"]', { timeout: 30000 });
  // M18 mea scenario: the jury reveal shows the filed artifact next to the map.
  if (opts.mea) {
    await page.waitForSelector('[data-testid="mea-artifact"]', { timeout: 15000 });
    const artifact = await page.$eval('[data-testid="mea-artifact"]', (el) => el.textContent ?? '');
    if (!artifact.includes('Even spread, fan full')) {
      throw new Error('MEA artifact missing the filed protocol note');
    }
    if (!artifact.includes('The fan evens the heat')) {
      throw new Error('MEA artifact missing the post-bake justification');
    }
    if (!artifact.includes('heat 50') || !artifact.includes('00:50')) {
      throw new Error(`MEA artifact missing the filed dials/time: ${artifact.slice(0, 200)}`);
    }
  }
  await dwell(DWELL_MODEL.readJury);
  // The jury score counts up over ~1s (M14 juice): read only when it has
  // stopped changing, so we never catch an intermediate frame.
  let score = 0;
  for (let i = 0; i < 30; i++) {
    const current = await page.$eval('[data-testid="jury-score"]', (el) =>
      parseInt(el.textContent ?? '0', 10),
    );
    if (current === score && current > 0) break;
    score = current;
    await new Promise((r) => setTimeout(r, 200));
  }
  // The tasting's Continue button advances a qualifier OR reveals the
  // final's campaign verdict.
  await page.waitForSelector('[data-testid="jury-continue"]', { timeout: 30000 });
  await clickButtonByText(page, 'Continue');
  return { roundIdx, juryScore: score, wallSeconds: (Date.now() - t0) / 1000 };
}

async function runWin(page) {
  const rounds = [];
  for (let i = 0; i < 3; i++) rounds.push(await playTunedRound(page, i));
  // After the final, the campaign conclusion is up.
  await page.waitForSelector('[data-testid="campaign-end"]', { timeout: 30000 });
  const outcome = await page.$eval('[data-testid="campaign-outcome"]', (el) =>
    (el.textContent ?? '').toLowerCase().includes('won') ? 'won' : 'lost',
  );
  if (outcome !== 'won') throw new Error(`expected to WIN the campaign, outcome was "${outcome}"`);
  return { rounds, outcome };
}

/**
 * M18 — the MEA flow + deeper progression, through the real UI:
 * round 1 files a protocol sheet (note written pre-bake) and a post-bake
 * justification, both asserted at the jury reveal next to the map; the
 * campaign end shows the baker profile; "next tier" starts a tier-2 replay
 * whose round label + rush event are asserted, and one tier-2 round is
 * played end to end.
 */
async function runMea(page) {
  const rounds = [];
  rounds.push(await playTunedRound(page, 0, IDEAL_SLIDERS, { mea: true }));
  for (let i = 1; i < 3; i++) rounds.push(await playTunedRound(page, i));
  await page.waitForSelector('[data-testid="campaign-end"]', { timeout: 30000 });
  const outcome = await page.$eval('[data-testid="campaign-outcome"]', (el) =>
    (el.textContent ?? '').toLowerCase().includes('won') ? 'won' : 'lost',
  );
  if (outcome !== 'won') throw new Error(`mea scenario: expected a won campaign, got "${outcome}"`);

  // The final's jury reveal carried the artifact (asserted in playTunedRound
  // for round 1; the campaign end re-shows the final's record).
  await page.waitForSelector('[data-testid="baker-profile"]', { timeout: 15000 });
  const profile = await page.$eval('[data-testid="baker-profile"]', (el) => el.textContent ?? '');
  if (!profile.includes('Finals Winner')) throw new Error(`baker profile rank wrong: ${profile}`);
  if (!profile.includes('1 won of 1 played')) throw new Error(`baker profile counts wrong: ${profile}`);
  if (!profile.includes('Tier 1 · Corner Bakery')) throw new Error(`baker profile tier wrong: ${profile}`);

  // Replay tier: start tier 2 from the campaign end.
  await page.click('[data-testid="next-tier"]');
  await waitForText(page, 'Tier 2');
  await waitForText(page, 'On edge'); // tier-2 Qualifier-1 rush event chip

  // One full tier-2 round is playable end to end (test bake → serve → jury).
  await gotoScene(page, 'Test Oven');
  await clickButtonByText(page, 'Bake!');
  await waitBakeDone(page);
  await serveToJury(page);
  await page.waitForSelector('[data-testid="jury-stage"]', { timeout: 30000 });
  await clickButtonByText(page, 'Continue');
  await waitForText(page, 'Packed!'); // tier-2 Qualifier-2 rush event chip
  await waitForText(page, 'Qualifier 2 · Tier 2');

  return { rounds, outcome, meaArtifact: 'asserted at jury reveal', tier2: 'asserted (label + events + playable round)' };
}

/** Two Competition-only rounds' worth of blind runs → the Gambler insight. */
async function runGambler(page) {
  const t0 = Date.now();
  await gotoScene(page, 'Competition Kitchen');
  // Two blind runs = 20 of the 30 budget units (≥ 60% spent, ≥ 60% of it in
  // the big oven) with zero diagnostic runs — the flag threshold under the
  // owner's 1:3:10 / 30-unit budget (one run no longer trips it).
  await clickButtonByText(page, 'Bake the official tray');
  await waitBakeDone(page);
  await clickButtonByText(page, 'Bake the official tray');
  await waitBakeDone(page);
  await serveToJury(page);
  await page.waitForSelector('[data-testid="insight-screen"]', { timeout: 30000 });
  const title = await page.$eval('[data-testid="insight-title"]', (el) =>
    (el.textContent ?? '').trim(),
  );
  if (title !== 'Competition Gambler') {
    throw new Error(`expected "Competition Gambler" insight, got "${title}"`);
  }
  await dwell(DWELL_MODEL.readInsight);
  return { outcome: 'lost:competitionGambler', wallSeconds: (Date.now() - t0) / 1000 };
}

/** Perfect miniature in the Test Oven, collapsed tray in the big oven. */
async function runChampion(page) {
  const t0 = Date.now();
  await gotoScene(page, 'Bakery');
  for (const [label, value] of IDEAL_SLIDERS) {
    await setSlider(page, label, value);
  }
  await gotoScene(page, 'Test Oven');
  await clickButtonByText(page, 'Bake!');
  await waitForBakesToFinish(page);

  await gotoScene(page, 'Competition Kitchen');
  await setSlider(page, 'Heat', 0);
  await setSlider(page, 'Humidity', 100);
  await setSlider(page, 'Fan', 0);
  await clickButtonByText(page, 'Bake the official tray');
  await serveToJury(page);
  await page.waitForSelector('[data-testid="insight-screen"]', { timeout: 30000 });
  const title = await page.$eval('[data-testid="insight-title"]', (el) =>
    (el.textContent ?? '').trim(),
  );
  if (title !== 'Test Oven Champion') {
    throw new Error(`expected "Test Oven Champion" insight, got "${title}"`);
  }
  await dwell(DWELL_MODEL.readInsight);
  return { outcome: 'lost:testOvenChampion', wallSeconds: (Date.now() - t0) / 1000 };
}

/** Empty Qualifier 1, then a rushed, untuned Service run in Qualifier 2. */
async function runCrowded(page) {
  const t0 = Date.now();
  // Qualifier 1: serve immediately (empty table, friendly jury).
  await clickButtonByText(page, 'Serve to the jury');
  await page.waitForSelector('[data-testid="jury-stage"]', { timeout: 30000 });
  await clickButtonByText(page, 'Continue');
  await dwell(DWELL_MODEL.readEvent);

  // Qualifier 2: the rush. Bake a cold, dense, untuned Service tray.
  await gotoScene(page, 'Service Oven');
  await setSlider(page, 'Heat', 0);
  await setSlider(page, 'Humidity', 0);
  await setSlider(page, 'Fan', 0);
  await clickButtonByText(page, 'Bake a tray');
  await page.waitForSelector('[data-testid="insight-screen"]', { timeout: 60000 });
  const title = await page.$eval('[data-testid="insight-title"]', (el) =>
    (el.textContent ?? '').trim(),
  );
  if (title !== 'Crowded Tray') {
    throw new Error(`expected "Crowded Tray" insight, got "${title}"`);
  }
  await dwell(DWELL_MODEL.readInsight);
  return { outcome: 'lost:crowdedTray', wallSeconds: (Date.now() - t0) / 1000 };
}

/* --------------------------------------------------- Phase 2: franchise */

const KITCHEN_IDS = ['corner', 'butter', 'mill', 'sunny'];

/** Click a button by text WITHIN one kitchen's card panel. */
async function clickInKitchen(page, kitchen, text, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const clicked = await page.evaluate(
      ({ kitchen: k, text: t }) => {
        const panel = document.querySelector(`[data-kitchen="${k}"]`);
        if (!panel) return false;
        const btn = [...panel.querySelectorAll('button')].find(
          (b) => b.textContent?.trim().includes(t) && !b.disabled,
        );
        if (!btn) return false;
        btn.click();
        return true;
      },
      { kitchen, text },
    );
    if (clicked) return;
    await sleep(100);
  }
  throw new Error(`clickInKitchen timed out: ${kitchen} "${text}"`);
}

/** Set a slider by label WITHIN one kitchen's card panel (React-safe). */
async function setSliderIn(page, kitchen, label, value) {
  await page.evaluate(
    ({ kitchen: k, label: l, value: v }) => {
      const panel = document.querySelector(`[data-kitchen="${k}"]`);
      if (!panel) throw new Error(`kitchen panel not found: ${k}`);
      const labels = [...panel.querySelectorAll('label')];
      const el = labels.find((n) => n.textContent?.trim() === l);
      if (!el) throw new Error(`slider label not found in ${k}: ${l}`);
      const input = document.getElementById(el.htmlFor);
      if (!input || input.type !== 'range') throw new Error(`range input not found for ${l}`);
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      ).set;
      setter.call(input, String(v));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    { kitchen, label, value },
  );
  await dwell(DWELL_MODEL.tuneSlider);
}

/**
 * Pin + compensate one kitchen's card (M09's winning play): pin the oven to
 * the recipe card's settings MINUS that kitchen's equipment bias (Butter &
 * Bell runs hot, the Mill's air is damp, Sunny's fan is strong), pin the mix
 * and the spread. The compensation values mirror certification.test.ts.
 */
const COMPENSATED = {
  corner: { heat: 50, steam: 0, fan: 100 },
  butter: { heat: 40, steam: 0, fan: 100 },
  mill: { heat: 50, steam: 0, fan: 100 },
  sunny: { heat: 55, steam: 0, fan: 85 },
};

async function pinAndCompensate(page, kitchen) {
  const c = COMPENSATED[kitchen];
  await clickInKitchen(page, kitchen, 'My oven settings');
  await setSliderIn(page, kitchen, 'Oven heat', c.heat);
  await setSliderIn(page, kitchen, 'Steam', c.steam);
  await setSliderIn(page, kitchen, 'Fan', c.fan);
  await clickInKitchen(page, kitchen, 'Follow my recipe card');
  await clickInKitchen(page, kitchen, 'Spread like my card');
}

/** Read the comparison's scores + certification state off the real UI. */
async function readComparisonScores(page) {
  return page.evaluate(() => {
    const text = (sel) => document.querySelector(sel)?.textContent ?? '';
    const stamp = !!document.querySelector('[data-testid="certified-stamp"]');
    const panel = [...document.querySelectorAll('section')].find((s) =>
      s.textContent?.includes('Reproducibility'),
    );
    const nums = panel
      ? [...panel.querySelectorAll('span')]
          .map((s) => parseInt(s.textContent ?? '', 10))
          .filter((n) => Number.isInteger(n))
      : [];
    return {
      stamp,
      grandFinalButton: !!document.querySelector('[data-testid="franchise-grand-final"]'),
      restartButton: !!document.querySelector('[data-testid="franchise-restart"]'),
      refine: !!document.querySelector('[data-testid="franchise-refine"]'),
      seasonSpent: document.body.innerText.includes("season ends without the stamp"),
      // first two big integers in the scores panel = reproducibility, fidelity
      reproducibility: nums[0] ?? null,
      fidelity: nums[1] ?? null,
    };
  });
}

/** Wait for the comparison screen; assert the five maps are shown. */
async function waitForComparison(page, timeoutMs = 120000) {
  await page.waitForSelector('[data-testid="franchise-comparison"]', { timeout: timeoutMs });
  const maps = await page.evaluate(
    () => document.querySelectorAll('[data-testid^="compare-"]').length,
  );
  if (maps !== 5) {
    throw new Error(`comparison shows ${maps} maps, expected 5`);
  }
  return readComparisonScores(page);
}

/**
 * M10 — walk one "Find the drift" episode through the REAL UI. `wrong`
 * (optional) makes a deliberate wrong accusation first and asserts the
 * friendly, diagnostic response appears WITHOUT closing the case.
 * The correct `suspect` + `cause` are the episodes' answers (unit-pinned).
 */
async function solveDriftEpisode(page, { suspect, cause, wrong = null } = {}) {
  const t0 = Date.now();
  await page.waitForSelector('[data-testid="drift-episode"]', { timeout: 30000 });
  await dwell(DWELL_MODEL.readEpisodeIntro);
  const begin = await page.$('[data-testid="drift-begin"]');
  if (begin) await page.click('[data-testid="drift-begin"]');
  await page.waitForSelector('[data-testid="drift-kitchen-corner"]', { timeout: 15000 });
  await dwell(DWELL_MODEL.readEpisodeEvidence);

  if (wrong) {
    await page.click(`[data-testid="drift-kitchen-${wrong.kitchen}"]`);
    await page.click(`[data-testid="drift-cause-${wrong.cause}"]`);
    await page.click('[data-testid="drift-accuse"]');
    await page.waitForSelector('[data-testid="drift-wrong"]', { timeout: 15000 });
    const copy = await page.$eval('[data-testid="drift-wrong"]', (el) => el.textContent ?? '');
    if (copy.length < 30) throw new Error('wrong-answer response is too thin to be diagnostic');
    await dwell(DWELL_MODEL.readEpisodeWrong);
    // No dead ends: the deduction must still be open for a second try.
    if (!(await page.$('[data-testid="drift-kitchen-corner"]'))) {
      throw new Error('the wrong accusation closed the episode (dead end)');
    }
  }

  await page.click(`[data-testid="drift-kitchen-${suspect}"]`);
  await page.click(`[data-testid="drift-cause-${cause}"]`);
  await page.click('[data-testid="drift-accuse"]');
  await page.waitForSelector('[data-testid="drift-continue"]', { timeout: 15000 });
  await dwell(DWELL_MODEL.readEpisodeResolve);
  await page.click('[data-testid="drift-continue"]');
  await page.waitForFunction(
    () => !document.querySelector('[data-testid="drift-episode"]'),
    { timeout: 15000 },
  );
  return { wallSeconds: (Date.now() - t0) / 1000, solved: true, wrongFirst: !!wrong };
}

/** Skip a drift episode if one is open (the skip path: rule stays locked). */
async function skipDriftEpisodeIfOpen(page) {
  if (!(await page.$('[data-testid="drift-episode"]'))) return false;
  const t0 = Date.now();
  await dwell(DWELL_MODEL.readEpisodeIntro);
  await page.click('[data-testid="drift-skip"]');
  await page.waitForFunction(
    () => !document.querySelector('[data-testid="drift-episode"]'),
    { timeout: 15000 },
  );
  return { wallSeconds: (Date.now() - t0) / 1000, solved: false, skipped: true };
}

/**
 * One full Phase 2 card/compare iteration: write cards, send, wait for the
 * parallel bake, read the comparison (scores included, M09). Returns the
 * iteration's wall seconds — at turbo=1 + dwell=1, a pacing component.
 */
async function playFranchiseIteration(page, iteration, { compensate = false, pinButter = false } = {}) {
  const t0 = Date.now();
  await page.waitForSelector('[data-testid="franchise-editor"]', { timeout: 30000 });
  await dwell(DWELL_MODEL.writeCards);

  if (compensate) {
    // The certification play: pin everything, compensate every oven.
    for (const kitchen of KITCHEN_IDS) await pinAndCompensate(page, kitchen);
  } else if (pinButter) {
    // Exercise the card mechanics on one kitchen only (the M08 teaching beat).
    await clickInKitchen(page, 'butter', 'My oven settings');
    await setSliderIn(page, 'butter', 'Oven heat', 45);
    await setSliderIn(page, 'butter', 'Steam', 10);
    await setSliderIn(page, 'butter', 'Fan', 60);
    await clickInKitchen(page, 'butter', 'Follow my recipe card');
  }

  await page.click('[data-testid="franchise-send"]');
  await page.waitForSelector('[data-testid="franchise-baking"]', { timeout: 30000 });
  const scores = await waitForComparison(page);
  await dwell(DWELL_MODEL.readComparison);
  return { wallSeconds: (Date.now() - t0) / 1000, ...scores };
}

/** Enter the franchise after a won campaign; returns when the editor is open. */
async function enterFranchise(page) {
  await page.waitForSelector('[data-testid="campaign-end"]', { timeout: 30000 });
  const outcome = await page.$eval('[data-testid="campaign-outcome"]', (el) =>
    (el.textContent ?? '').toLowerCase().includes('won') ? 'won' : 'lost',
  );
  if (outcome !== 'won') throw new Error('expected to WIN the campaign before the franchise');
  await page.click('[data-testid="franchise-enter"]');
  await page.waitForSelector('[data-testid="franchise-handover"]', { timeout: 30000 });
}

/**
 * The M09 certification loop, ROBUST path: free cards first (see the
 * divergence and the thin scores), then pin + compensate → certified →
 * the grand final. `handoverToCertifySeconds` is the pacing number.
 */
async function runFranchise(page, mock) {
  const t0 = Date.now();
  // Phase 1: the tuned win path (the recipe that gets handed over).
  for (let i = 0; i < 3; i++) await playTunedRound(page, i);
  await enterFranchise(page);
  const tHandover = Date.now();
  await dwell(DWELL_MODEL.readHandover);
  await page.click('[data-testid="franchise-open-editor"]');

  // Iteration 1: the default free cards — divergence, no stamp.
  const iter1 = await playFranchiseIteration(page, 1);
  if (iter1.stamp) throw new Error('free cards must not certify on iteration 1');
  if (iter1.reproducibility === null) throw new Error('scores missing on the comparison');

  // M08 distinctness (still true under M09): free cards → distinct kitchen maps.
  const distinct = await page.evaluate(() => {
    const ids = ['corner', 'butter', 'mill', 'sunny'];
    const means = ids.map((id) => {
      const panel = document.querySelector(`[data-testid="compare-${id}"]`);
      const scores = [...panel.querySelectorAll('text')].map((t) =>
        parseFloat(t.textContent ?? ''),
      );
      return scores.reduce((a, b) => a + b, 0) / scores.length;
    });
    return Math.max(...means) - Math.min(...means);
  });
  if (distinct < 3) {
    throw new Error(`kitchen maps too similar under free cards: spread ${distinct}`);
  }

  // Iteration 2: pin + compensate → the stamp.
  if (!iter1.refine) throw new Error('iteration 1: refine button missing');
  await page.click('[data-testid="franchise-refine"]');
  // M10: leaving comparison 1 interposes the THERMOSTAT episode — solved here
  // WITH a deliberate wrong accusation first (the friendly-response check).
  const tEp1 = Date.now();
  const ep1 = await solveDriftEpisode(page, {
    suspect: 'corner',
    cause: 'ovenHot',
    wrong: { kitchen: 'butter', cause: 'ovenHot' },
  });
  const episode1 = { id: 'thermostat', ...ep1, wallSeconds: (Date.now() - tEp1) / 1000 };

  // The solved rule persists: the card editor's best-practices board lists it.
  await page.waitForSelector('[data-testid="franchise-editor"]', { timeout: 30000 });
  const practice1 = await page.$eval(
    '[data-testid="best-practice-thermostat"]',
    (el) => el.textContent ?? '',
  );
  if (!practice1.includes('Calibrate your equipment') || !practice1.includes('✓')) {
    throw new Error(`best-practices board missing the solved rule: ${practice1}`);
  }

  const iter2 = await playFranchiseIteration(page, 2, { compensate: true });
  if (!iter2.stamp) {
    throw new Error(`pin+compensate did not certify (repro ${iter2.reproducibility}, fidelity ${iter2.fidelity})`);
  }
  const handoverToCertifySeconds = (Date.now() - tHandover) / 1000;

  // The grand final: reachable, and it concludes Phase 2 — but M10: a season
  // that has not heard BOTH episodes is stopped at the door: the pending
  // TRAY-COATING episode interposes first.
  if (!iter2.grandFinalButton) throw new Error('certified but no grand-final button');
  await page.click('[data-testid="franchise-grand-final"]');
  const tEp2 = Date.now();
  const ep2 = await solveDriftEpisode(page, { suspect: 'mill', cause: 'spread' });
  const episode2 = { id: 'trayCoating', ...ep2, wallSeconds: (Date.now() - tEp2) / 1000 };
  await page.waitForSelector('[data-testid="grand-final"]', { timeout: 30000 });
  if (!(await page.$('[data-testid="grand-final-restart"]'))) {
    throw new Error('grand final is missing its conclusion button');
  }
  await dwell(DWELL_MODEL.readJury);

  // M09 acceptance item 4, against the mock board: the campaignEnd row posts
  // with certification false, and reaching the grand final appends the
  // certification repost (append-only board; the view prefers it on ties).
  if (mock) {
    let log = null;
    try {
      log = await until(
        async () => ((await mock.getScoreLog()).length === 2 ? await mock.getScoreLog() : null),
        20000,
        'campaignEnd row + certification repost',
      );
    } catch (err) {
      throw new Error(`${err.message} — score log: ${JSON.stringify(await mock.getScoreLog())}`);
    }
    if (log[0].certification !== false) throw new Error('campaignEnd row must carry certification false');
    if (log[1].certification !== true) throw new Error('grand-final repost must carry certification true');
    if (log[0].code !== log[1].code || log[0].final_score !== log[1].final_score) {
      throw new Error('the certification repost must be the same result under the same code');
    }
  }

  return {
    outcome: 'franchise:certified',
    iterations: [
      { iteration: 1, ...iter1 },
      { iteration: 2, ...iter2 },
    ],
    episodes: [episode1, episode2],
    handoverToCertifySeconds,
    totalPhase2WallSeconds: (Date.now() - t0) / 1000,
  };
}

/**
 * The M09 fragile path: win Phase 1 with a LUCKY recipe (the ideal egg/butter
 * split — 12 + 13, the save-migration split — with evenness 70: a legal win
 * just past the bar; M17 sweep: mean 73.3, certification reproducibility 60),
 * then play the BEST possible cards for all three iterations. The season must
 * end WITHOUT the stamp: the fragile-recipe payoff, verified through the real UI.
 */
async function runFranchiseFragile(page, mock) {
  const FRAGILE_SLIDERS = [
    ['Chocolate', 40],
    ['Flour', 35],
    ['Eggs', 12],
    ['Butter', 13],
    ['Spreading evenness', 70],
  ];
  for (let i = 0; i < 3; i++) await playTunedRound(page, i, FRAGILE_SLIDERS);
  await enterFranchise(page);
  await dwell(DWELL_MODEL.readHandover);
  await page.click('[data-testid="franchise-open-editor"]');

  const iterations = [];
  const episodes = [];
  for (let i = 1; i <= 3; i++) {
    const result = await playFranchiseIteration(page, i, { compensate: true });
    iterations.push({ iteration: i, ...result });
    if (result.stamp) {
      throw new Error(`a fragile recipe certified (iteration ${i}) — the payoff broke`);
    }
    if (i < 3) {
      if (!result.refine) throw new Error(`iteration ${i}: refine button missing`);
      await page.click('[data-testid="franchise-refine"]');
      // M10: leaving a comparison may interpose a drift episode; the fragile
      // path exercises the SKIP branch (rule stays locked).
      const skipped = await skipDriftEpisodeIfOpen(page);
      if (skipped) episodes.push({ episode: episodes.length === 0 ? 'thermostat' : 'trayCoating', ...skipped });
    } else if (!result.seasonSpent || !result.restartButton) {
      throw new Error('iteration 3: the honest season-end ending is missing');
    }
  }
  // A fragile season never earns the stamp → no certification repost on the
  // board: exactly the campaignEnd row, certification false.
  if (mock) {
    await sleep(2000); // any stray repost would have to land by now
    const log = await mock.getScoreLog();
    if (log.length !== 1 || log[0].certification !== false) {
      throw new Error(`fragile season board rows: ${JSON.stringify(log.map((r) => r.certification))}`);
    }
  }
  return { outcome: 'franchise-fragile:never-certified', iterations, episodes };
}

/* ------------------------------------------------------------------- main */

async function main() {
  let server = null;
  let browser = null;
  let mock = null;
  const summary = { scenario: SCENARIO, turbo: TURBO, dwell: DWELL, ok: false };

  try {
    let spawned = null;
    if (BASE_URL) {
      spawned = { child: null, url: BASE_URL };
    } else {
      // The franchise scenarios run against the MOCK Supabase so the board
      // POSTs (campaignEnd row + M09 certification repost) are assertable.
      if (SCENARIO.startsWith('franchise')) {
        const net = await import('node:net');
        const mockPort = await new Promise((resolve) => {
          const srv = net.createServer();
          srv.listen(0, '127.0.0.1', () => {
            const p = srv.address().port;
            srv.close(() => resolve(p));
          });
        });
        mock = await startMockSupabase(mockPort);
        spawned = await startServer({
          VITE_SUPABASE_URL: `http://127.0.0.1:${mockPort}`,
          VITE_SUPABASE_ANON_KEY: 'mock-anon-key-for-e2e',
        });
      } else {
        spawned = await startServer();
      }
    }
    server = spawned.child;
    // M14: `tour=off` deterministically dismisses the guided tour on every
    // fresh harness page (the tour would otherwise block scenario clicks).
    const url = `${spawned.url}?turbo=${TURBO}&tour=off`;

    browser = await puppeteer.launch({
      headless: true,
      defaultViewport: { width: 400, height: 850 },
    });
    const page = await browser.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await page.goto(url, { waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 30000 });

    // M06: the app opens on the start screen (resume flow). A fresh harness
    // run always starts a new campaign.
    if (await page.$('[data-testid="start-screen"]')) {
      await clickButtonByText(page, 'Start a new campaign');
    }

    const runner = { win: runWin, gambler: runGambler, champion: runChampion, crowded: runCrowded, franchise: runFranchise, 'franchise-fragile': runFranchiseFragile, mea: runMea }[SCENARIO];
    const result = await runner(page, mock);

    Object.assign(summary, result, { ok: true });
  } catch (err) {
    summary.ok = false;
    summary.error = String(err && err.message ? err.message : err);
  } finally {
    summary.consoleErrors = errors;
    if (errors.length > 0) summary.ok = false;
    if (browser) await browser.close();
    if (server) killTree(server);
    if (mock) mock.server.close();
  }

  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.ok ? 0 : 1);
}

main();
