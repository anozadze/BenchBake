#!/usr/bin/env node
/**
 * BenchBake — reusable e2e harness (M05, DECISIONS.md "turbo-clock + e2e
 * harness" speedup). Drives the REAL UI in a 400×850 phone viewport with
 * puppeteer and plays full campaign paths, parameterized by:
 *
 *   --turbo=N        the ?turbo=N clock speedup (default 10). turbo=1 runs
 *                    real-time durations — use it for the pacing measurement.
 *   --scenario=NAME  win | gambler | champion | crowded | franchise
 *                                                                    (default: win)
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
 *   franchise — win Phase 1, hand the recipe over, then play up to 3 full
 *              Phase 2 card/compare iterations (write cards → kitchens bake
 *              → comparison). Reports per-iteration wall seconds — at
 *              turbo=1 + dwell=1 that is the pacing acceptance number.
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

const VALID = ['win', 'gambler', 'champion', 'crowded', 'franchise'];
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

async function startServer() {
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
    // Force the Supabase env EMPTY: a project .env must not make harness runs
    // depend on the owner's cloud (empty string wins over .env in Vite).
    env: { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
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

async function gotoScene(page, scene) {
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

/** Bakery slider labels → target values for the ideal blend. */
const IDEAL_SLIDERS = [
  ['Chocolate', 40],
  ['Flour', 35],
  ['Butter & eggs', 25],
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
 * normal cadence. Returns the jury score shown for the round.
 */
async function playTunedRound(page, roundIdx) {
  const t0 = Date.now();
  await gotoScene(page, 'Bakery');
  for (const [label, value] of IDEAL_SLIDERS) {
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
  await clickButtonByText(page, 'Bake the official tray');
  await waitBakeDone(page);

  await serveToJury(page);
  await page.waitForSelector('[data-testid="jury-stage"]', { timeout: 30000 });
  await dwell(DWELL_MODEL.readJury);
  const score = await page.$eval('[data-testid="jury-score"]', (el) =>
    parseInt(el.textContent ?? '0', 10),
  );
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

/** Wait for the comparison screen; return the number of maps shown (5 expected). */
async function waitForComparison(page, timeoutMs = 120000) {
  await page.waitForSelector('[data-testid="franchise-comparison"]', { timeout: timeoutMs });
  return page.evaluate(
    () => ({
      maps:
        document.querySelectorAll('[data-testid^="compare-"]').length,
      seasonSpent: document.body.innerText.includes("season's cards are spent") ||
        document.body.innerText.includes('season’s cards are spent'),
      refine: !!document.querySelector('[data-testid="franchise-refine"]'),
    }),
  );
}

/**
 * One full Phase 2 card/compare iteration: write cards (exercise the
 * mechanics — pin an oven + sliders + a freedom on one kitchen), send, wait
 * for the parallel bake, read the comparison. Returns the iteration's wall
 * seconds — at turbo=1 + dwell=1, the pacing acceptance number.
 */
async function playFranchiseIteration(page, iteration) {
  const t0 = Date.now();
  await page.waitForSelector('[data-testid="franchise-editor"]', { timeout: 30000 });
  await dwell(DWELL_MODEL.writeCards);

  if (iteration === 1) {
    // Exercise the card mechanics: pin Butter & Bell's oven, tune it
    // transferably, and pin the mix — the rest stay fully free.
    await clickInKitchen(page, 'butter', 'My oven settings');
    await setSliderIn(page, 'butter', 'Oven heat', 45);
    await setSliderIn(page, 'butter', 'Steam', 10);
    await setSliderIn(page, 'butter', 'Fan', 60);
    await clickInKitchen(page, 'butter', 'Follow my recipe card');
  }

  await page.click('[data-testid="franchise-send"]');
  await page.waitForSelector('[data-testid="franchise-baking"]', { timeout: 30000 });
  const compare = await waitForComparison(page);
  if (compare.maps !== 5) {
    throw new Error(`comparison shows ${compare.maps} maps, expected 5`);
  }
  await dwell(DWELL_MODEL.readComparison);
  return { wallSeconds: (Date.now() - t0) / 1000, ...compare };
}

/** Win Phase 1, then play the 3-iteration franchise season. */
async function runFranchise(page) {
  // Phase 1: the tuned win path (the recipe that gets handed over).
  for (let i = 0; i < 3; i++) await playTunedRound(page, i);
  await page.waitForSelector('[data-testid="campaign-end"]', { timeout: 30000 });
  const outcome = await page.$eval('[data-testid="campaign-outcome"]', (el) =>
    (el.textContent ?? '').toLowerCase().includes('won') ? 'won' : 'lost',
  );
  if (outcome !== 'won') throw new Error('expected to WIN the campaign before the franchise');

  // The handover: recipe card + winning map carried over.
  await page.click('[data-testid="franchise-enter"]');
  await page.waitForSelector('[data-testid="franchise-handover"]', { timeout: 30000 });
  await dwell(DWELL_MODEL.readHandover);
  await page.click('[data-testid="franchise-open-editor"]');

  // Up to 3 card/compare iterations (the season's hard budget).
  const iterations = [];
  for (let i = 1; i <= 3; i++) {
    const result = await playFranchiseIteration(page, i);
    iterations.push({ iteration: i, ...result });
    if (i < 3) {
      if (!result.refine) throw new Error(`iteration ${i}: refine button missing`);
      await page.click('[data-testid="franchise-refine"]');
    } else if (!result.seasonSpent) {
      throw new Error('iteration 3: the season-end note is missing');
    }
  }

  // Distinctness check: the four kitchens' tray means must differ under the
  // same round of cards (read the DOM's aria-labels from the last comparison).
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
    throw new Error(`kitchen maps too similar under identical-ish cards: spread ${distinct}`);
  }

  return {
    outcome: 'franchise:3-iterations',
    iterations,
    kitchenSpread: distinct,
  };
}

/* ------------------------------------------------------------------- main */

async function main() {
  let server = null;
  let browser = null;
  const summary = { scenario: SCENARIO, turbo: TURBO, dwell: DWELL, ok: false };

  try {
    let spawned = null;
    if (BASE_URL) {
      spawned = { child: null, url: BASE_URL };
    } else {
      spawned = await startServer();
    }
    server = spawned.child;
    const url = `${spawned.url}?turbo=${TURBO}`;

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

    const runner = { win: runWin, gambler: runGambler, champion: runChampion, crowded: runCrowded, franchise: runFranchise }[SCENARIO];
    const result = await runner(page);

    Object.assign(summary, result, { ok: true });
  } catch (err) {
    summary.ok = false;
    summary.error = String(err && err.message ? err.message : err);
  } finally {
    summary.consoleErrors = errors;
    if (errors.length > 0) summary.ok = false;
    if (browser) await browser.close();
    if (server) killTree(server);
  }

  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.ok ? 0 : 1);
}

main();
