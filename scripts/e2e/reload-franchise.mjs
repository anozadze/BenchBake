#!/usr/bin/env node
/**
 * BenchBake — M12 QA: reload-mid-franchise regression (scripts/e2e/reload-franchise.mjs).
 *
 * The SaveSync fix (M14 coordinator note) moved save sync out of the Phase 1
 * shell so Phase 2 saves too; the queued dedicated test for it lives here:
 *
 *   1. Play a full win campaign at turbo=10 and enter Phase 2 (franchise).
 *   2. Reload at turbo=1, Continue → the card editor is restored (Phase 2
 *      resume works at all).
 *   3. Send the cards → the four kitchens start baking in parallel.
 *   4. RELOAD MID-BAKING, Continue → the baking stage is restored with the
 *      SAME state (phase, stage, iteration, cards, in-flight runs).
 *   5. The bake completes after the reload and the comparison opens with all
 *      five maps — the resumed run lands exactly where it would have.
 *
 * Cloud: no Supabase env (the local autosave is the continue path); the
 * owner's .env is never read.
 *
 * Usage:  node scripts/e2e/reload-franchise.mjs [--turbo=10]
 * Output: JSON summary on stdout; exit 0/1.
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

/* ------------------------------------------------------- small utilities */

const errors = [];

function killTree(child) {
  if (!child) return;
  if (process.platform === 'win32' && child.pid) {
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

async function startVite() {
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
    env: { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  });
  const started = new Promise((resolve, reject) => {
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

async function clickButtonByText(page, text, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const clicked = await page.evaluate((t) => {
      const btn = [...document.querySelectorAll('button')].find(
        (b) => b.textContent?.trim().includes(t) && !b.disabled,
      );
      if (!btn) return false;
      btn.click();
      return true;
    }, text);
    if (clicked) return;
    await sleep(100);
  }
  throw new Error(`clickButtonByText timed out: "${text}"`);
}

async function setSlider(page, label, value) {
  await page.evaluate(
    ({ label: l, value: v }) => {
      const labels = [...document.querySelectorAll('label')];
      const el = labels.find((n) => n.textContent?.trim().endsWith(l));
      if (!el) throw new Error(`slider label not found: ${l}`);
      const input = document.getElementById(el.htmlFor);
      if (!input || input.type !== 'range') throw new Error(`range input not found for ${l}`);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, String(v));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    { label, value },
  );
}

const OVEN_SCENES = ['Test Oven', 'Service Oven', 'Competition Kitchen'];

async function gotoScene(page, scene) {
  if (OVEN_SCENES.includes(scene)) await clickButtonByText(page, 'Ovens');
  await clickButtonByText(page, scene);
}

async function waitBakeDone(page, timeoutMs = 120000) {
  const start = Date.now();
  for (;;) {
    const baking = await page.evaluate(() => document.body?.innerText.includes('Baking') ?? false);
    if (!baking) return;
    if (Date.now() - start > timeoutMs) throw new Error('waitBakeDone timed out');
    await sleep(150);
  }
}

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

const IDEAL_SLIDERS = [
  ['Chocolate', 40],
  ['Flour', 35],
  ['Eggs', 12],
  ['Butter', 13],
  ['Spreading evenness', 100],
];

/** One tuned round (sequential feedback loop, the normal cadence). */
async function playTunedRound(page) {
  await gotoScene(page, 'Bakery');
  for (const [label, value] of IDEAL_SLIDERS) await setSlider(page, label, value);
  await gotoScene(page, 'Test Oven');
  await clickButtonByText(page, 'Bake!');
  await waitBakeDone(page);
  await gotoScene(page, 'Service Oven');
  await setSlider(page, 'Heat', 50);
  await setSlider(page, 'Fan', 100); // no Humidity dial on the Service Oven anymore
  await clickButtonByText(page, 'Bake a tray');
  await waitBakeDone(page);
  await gotoScene(page, 'Competition Kitchen');
  await setSlider(page, 'Heat', 50);
  await setSlider(page, 'Humidity', 0);
  await setSlider(page, 'Fan', 100);
  await clickButtonByText(page, 'Bake the official tray');
  await waitBakeDone(page);
  await serveToJury(page);
  await page.waitForSelector('[data-testid="jury-stage"]', { timeout: 30000 });
  await clickButtonByText(page, 'Continue');
}

/** Read the local autosave's GameState from the page. */
async function readSavedState(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('benchbake-save-v1');
    if (!raw) return null;
    const payload = JSON.parse(raw);
    return payload.state ?? null;
  });
}

function summarize(state) {
  if (!state) return null;
  const f = state.franchise ?? null;
  return {
    phase: state.phase,
    stage: f?.stage ?? null,
    iteration: f?.iteration ?? null,
    cards: f ? JSON.stringify(f.cards) : null,
    results: f?.results?.length ?? null,
    runs: f
      ? Object.fromEntries(Object.entries(f.runs).map(([k, r]) => [k, r?.secondsLeft ?? null]))
      : null,
    certified: state.certified,
  };
}

/* ------------------------------------------------------------------- main */

async function main() {
  let server = null;
  let browser = null;
  const summary = { suite: 'reload-franchise', turbo: TURBO, ok: false };

  try {
    const spawned = await startVite();
    server = spawned.child;
    const base = spawned.url;

    browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 400, height: 850 } });
    const page = await browser.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    // Phase 1 win at turbo — fast.
    await page.goto(`${base}?turbo=${TURBO}&tour=off`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="start-screen"]', { timeout: 30000 });
    await clickButtonByText(page, 'Start a new campaign');
    for (let i = 0; i < 3; i++) await playTunedRound(page);
    await page.waitForSelector('[data-testid="campaign-end"]', { timeout: 30000 });
    const outcome = await page.$eval('[data-testid="campaign-outcome"]', (el) =>
      (el.textContent ?? '').toLowerCase().includes('won') ? 'won' : 'lost',
    );
    if (outcome !== 'won') throw new Error(`expected a won campaign, got "${outcome}"`);

    // Enter Phase 2 and open the card editor.
    await page.click('[data-testid="franchise-enter"]');
    await page.waitForSelector('[data-testid="franchise-handover"]', { timeout: 15000 });
    await page.click('[data-testid="franchise-open-editor"]');
    await page.waitForSelector('[data-testid="franchise-editor"]', { timeout: 15000 });

    // Reload at REAL TIME (turbo=1) so the franchise bake has a wall-clock
    // window; Continue must restore the card editor exactly.
    await page.goto(`${base}?turbo=1&tour=off`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="start-screen"]', { timeout: 30000 });
    await page.click('[data-testid="start-continue"]');
    await page.waitForSelector('[data-testid="franchise-editor"]', { timeout: 15000 });
    const resumedEditor = summarize(await readSavedState(page));
    if (resumedEditor?.phase !== 'franchise' || resumedEditor?.stage !== 'cardEditor') {
      throw new Error(`after reload+continue expected franchise/cardEditor, got ${JSON.stringify(resumedEditor)}`);
    }

    // Send the cards → all four kitchens bake in parallel.
    await page.click('[data-testid="franchise-send"]');
    await page.waitForSelector('[data-testid="franchise-baking"]', { timeout: 15000 });
    const before = summarize(await readSavedState(page));
    if (before?.stage !== 'baking') throw new Error(`expected baking stage, got ${JSON.stringify(before)}`);

    // RELOAD MID-BAKING → Continue → the same state must be back.
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="start-screen"]', { timeout: 30000 });
    await page.click('[data-testid="start-continue"]');
    await page.waitForSelector('[data-testid="franchise-baking"]', { timeout: 15000 });
    const after = summarize(await readSavedState(page));

    const same =
      before && after &&
      before.phase === after.phase &&
      before.stage === after.stage &&
      before.iteration === after.iteration &&
      before.cards === after.cards &&
      before.results === after.results &&
      before.certified === after.certified &&
      JSON.stringify(Object.keys(before.runs ?? {}).sort()) ===
        JSON.stringify(Object.keys(after.runs ?? {}).sort());
    if (!same) {
      throw new Error(`mid-baking reload changed state:\nbefore=${JSON.stringify(before)}\nafter=${JSON.stringify(after)}`);
    }
    // Countdowns may have ticked during the reload — allow wall-clock drift only.
    for (const [k, v] of Object.entries(before.runs ?? {})) {
      const w = after.runs?.[k];
      if (typeof v === 'number' && typeof w === 'number' && Math.abs(v - w) > 10) {
        throw new Error(`run ${k} jumped ${v} → ${w} across the reload (only ticks allowed)`);
      }
    }

    // The resumed bake lands: the comparison opens with all five maps.
    await page.waitForSelector('[data-testid="franchise-comparison"]', { timeout: 90000 });
    const maps = await page.evaluate(() => document.querySelectorAll('[data-testid^="compare-"]').length);
    if (maps !== 5) throw new Error(`comparison shows ${maps} maps, expected 5`);
    const afterComparison = summarize(await readSavedState(page));
    if (afterComparison?.stage !== 'comparison' || afterComparison?.results !== 1) {
      throw new Error(`after the resumed bake, expected comparison/results=1, got ${JSON.stringify(afterComparison)}`);
    }

    Object.assign(summary, {
      ok: true,
      resumedEditorStage: resumedEditor.stage,
      midBakeReload: { before, after, sameState: true },
      comparisonMaps: maps,
    });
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
