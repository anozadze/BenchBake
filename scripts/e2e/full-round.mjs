#!/usr/bin/env node
/**
 * BenchBake — reusable e2e harness (M05, DECISIONS.md "turbo-clock + e2e
 * harness" speedup). Drives the REAL UI in a 400×850 phone viewport with
 * puppeteer and plays full campaign paths, parameterized by:
 *
 *   --turbo=N        the ?turbo=N clock speedup (default 10). turbo=1 runs
 *                    real-time durations — use it for the pacing measurement.
 *   --scenario=NAME  win | gambler | champion | crowded   (default: win)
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
 *   win      — 2 qualifiers + final, tuned toward the ideal blend, Test +
 *              Service + Competition each round → campaign won.
 *   gambler  — Competition-only rounds → "Competition Gambler" insight.
 *   champion — near-perfect Test piece, then a cold/humid big oven →
 *              "Test Oven Champion" insight.
 *   crowded  — empty Qualifier 1, then a rushed, untuned Service run in
 *              Qualifier 2 → "Crowded Tray" insight.
 *
 * Examples:
 *   node scripts/e2e/full-round.mjs --turbo=10 --scenario=win
 *   node scripts/e2e/full-round.mjs --turbo=1 --scenario=win --dwell=1   # pacing
 */

import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import puppeteer from 'puppeteer';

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

const VALID = ['win', 'gambler', 'champion', 'crowded'];
if (!VALID.includes(SCENARIO)) {
  console.error(`Unknown scenario "${SCENARIO}". Valid: ${VALID.join(', ')}`);
  process.exit(2);
}

/* ------------------------------------------------------- human-dwell model */

/**
 * Modeled human cadence (seconds), the same methodology as the M04 timing
 * measure: reading a tray, nudging sliders, reading the jury. Scaled by
 * --dwell and by the turbo factor (a fast clock must not multiply reading
 * time away — reading is human, not clocked).
 */
const DWELL_MODEL = {
  tuneSlider: 1.5, // per slider nudge
  readTray: 8, // read a landed tray's map/notes
  readJury: 14, // read the jury tasting screen
  readInsight: 12, // read a failure insight screen
  readEvent: 3, // read the round event banner
  navigate: 1, // scene tab navigation
};

function dwell(seconds) {
  const scaled = seconds * DWELL * (TURBO > 1 ? 1 / Math.sqrt(TURBO) : 1);
  if (scaled <= 0) return sleep(0);
  return sleep(scaled * 1000);
}

/* ----------------------------------------------------------------- server */

async function startServer() {
  const child = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], {
    cwd: process.cwd(),
    shell: process.platform === 'win32',
    stdio: 'pipe',
  });
  const started = new Promise((resolve, reject) => {
    child.stdout.on('data', (d) => {
      if (String(d).includes('Local:')) resolve();
    });
    child.on('exit', (code) => reject(new Error(`vite exited early (${code})`)));
  });
  await Promise.race([
    started,
    sleep(30000).then(() => {
      throw new Error('vite did not report ready within 30s');
    }),
  ]);
  return child;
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
      const el = labels.find((n) => n.textContent?.trim() === l);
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

async function gotoScene(page, scene) {
  await clickButtonByText(page, scene);
  await dwell(DWELL_MODEL.navigate);
}

/** Wait until every in-flight run has landed ("Serve to the jury" reappears). */
async function waitForBakesToFinish(page, timeoutMs = 120000) {
  const start = Date.now();
  for (;;) {
    const serving = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some(
        (b) => b.textContent?.includes('Serve to the jury') && !b.disabled,
      ),
    );
    if (serving) return;
    if (Date.now() - start > timeoutMs) {
      throw new Error('waitForBakesToFinish timed out');
    }
    await sleep(150);
  }
}

/* --------------------------------------------------------------- scenarios */

const IDEAL = { chocolate: 40, flour: 35, binder: 25, evenness: 100 };
const STARTING = { chocolate: 60, flour: 25, binder: 15, evenness: 60 };

/**
 * One tuned round: batter to the ideal blend, quick Test run, tuned Service
 * + Competition runs in parallel, then serve to the jury and continue.
 * Returns the jury score shown for the round.
 */
async function playTunedRound(page, roundIdx) {
  const t0 = Date.now();
  await gotoScene(page, 'Bakery');
  for (const [label, value] of Object.entries(IDEAL)) {
    await setSlider(page, label, value);
  }
  await dwell(DWELL_MODEL.readEvent);

  // Test Oven: the cheap diagnostic run.
  await gotoScene(page, 'Test Oven');
  await clickButtonByText(page, 'Bake!');
  await dwell(DWELL_MODEL.readTray);

  // Service Oven: tuned dials for a controlled bake.
  await gotoScene(page, 'Service Oven');
  await setSlider(page, 'Heat', 50);
  await setSlider(page, 'Humidity', 0);
  await setSlider(page, 'Fan', 100);
  await clickButtonByText(page, 'Bake a tray');
  await dwell(DWELL_MODEL.readTray);

  // Competition Kitchen: same tuned dials for the official tray.
  await gotoScene(page, 'Competition Kitchen');
  await setSlider(page, 'Heat', 50);
  await setSlider(page, 'Humidity', 0);
  await setSlider(page, 'Fan', 100);
  await clickButtonByText(page, 'Bake the official tray');

  await waitForBakesToFinish(page);
  await clickButtonByText(page, 'Serve to the jury');
  await page.waitForSelector('[data-testid="jury-stage"]', { timeout: 30000 });
  await dwell(DWELL_MODEL.readJury);
  const score = await page.$eval('[data-testid="jury-score"]', (el) =>
    parseInt(el.textContent ?? '0', 10),
  );
  if (roundIdx < 2) {
    await clickButtonByText(page, 'Continue');
  }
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

/** One Competition-only round → the Gambler insight. */
async function runGambler(page) {
  const t0 = Date.now();
  await gotoScene(page, 'Competition Kitchen');
  await clickButtonByText(page, 'Bake the official tray');
  await waitForBakesToFinish(page);
  await clickButtonByText(page, 'Serve to the jury');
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
  for (const [label, value] of Object.entries(IDEAL)) {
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
  await waitForBakesToFinish(page);
  await clickButtonByText(page, 'Serve to the jury');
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

/* ------------------------------------------------------------------- main */

async function main() {
  let server = null;
  let browser = null;
  const summary = { scenario: SCENARIO, turbo: TURBO, dwell: DWELL, ok: false };

  try {
    server = BASE_URL ? null : await startServer();
    const url = BASE_URL ?? `http://localhost:${PORT}/?turbo=${TURBO}`;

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

    const runner = { win: runWin, gambler: runGambler, champion: runChampion, crowded: runCrowded }[SCENARIO];
    const result = await runner(page);

    Object.assign(summary, result, { ok: true });
  } catch (err) {
    summary.ok = false;
    summary.error = String(err && err.message ? err.message : err);
  } finally {
    summary.consoleErrors = errors;
    if (errors.length > 0) summary.ok = false;
    if (browser) await browser.close();
    if (server) server.kill();
  }

  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.ok ? 0 : 1);
}

main();
