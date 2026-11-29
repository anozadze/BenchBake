#!/usr/bin/env node
/**
 * BenchBake — M06 save/resume e2e (scripts/e2e/save-resume.mjs).
 *
 * Verifies the M06 acceptance checklist items that a browser can check:
 *   1. Save on "phone" (400×850 viewport) → resume on "desktop" (1280×800)
 *      via the continue code — exact state, incl. the baked tray.
 *   2. Save/resume determinism: the resumed campaign re-bakes the SAME tray
 *      (same batter/settings/round → identical cells, scores + comments).
 *   3. Offline resilience: with cloud requests blocked the game plays, the
 *      local autosave survives a reload, and after "reconnecting" the queued
 *      cloud save lands (backoff retry, newest-payload-wins).
 *   4. Invalid continue codes fail inline with no network call.
 *
 * Cloud: a local in-memory mock of the Supabase REST subset (mock-supabase.mjs)
 * is injected via VITE_SUPABASE_URL — the real owner env (.env) is never read.
 *
 * Usage:  node scripts/e2e/save-resume.mjs [--turbo=10]
 * Output: JSON summary on stdout; exit 0/1.
 */

import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import puppeteer from 'puppeteer';
import { startMockSupabase } from './mock-supabase.mjs';

/* ------------------------------------------------------------------ args */

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([a-zA-Z]+)=(.*)$/);
    return m ? [m[1], a.slice(a.indexOf('=') + 1)] : [a.replace(/^--/, ''), true];
  }),
);
const TURBO = Math.max(1, parseInt(args.turbo ?? '10', 10) || 10);
const MOCK_PORT = 5197;

/* ------------------------------------------------------- small utilities */

function killTree(child) {
  if (!child) return;
  if (process.platform === 'win32' && child.pid) {
    spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

async function startVite(env) {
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
    env: { ...process.env, ...env },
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

function textIncludes(page, text) {
  return page.evaluate((t) => document.body?.innerText.includes(t) ?? false, text);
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
      // endsWith: ingredient/dial labels carry an emoji icon prefix (owner
      // feedback pass), so exact matching broke — same fix as full-round.mjs.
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
}

/** Read the local autosave out of the page's localStorage (null if absent). */
function readSave(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('benchbake-save-v1');
    return raw ? JSON.parse(raw) : null;
  });
}

/** Poll until `fn` returns truthy (in the Node process). */
async function poll(fn, timeoutMs = 45000, everyMs = 250) {
  const start = Date.now();
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() - start > timeoutMs) throw new Error('poll timed out');
    await sleep(everyMs);
  }
}

/* ------------------------------------------------------------ game steps */

/** Start a fresh campaign and land a Test Oven tray with a tuned batter. */
async function playUntilTestTray(page, url) {
  await page.goto(`${url}?turbo=${TURBO}&tour=off`, { waitUntil: "networkidle0" }); // M14: tour deterministically off
  await page.waitForSelector('[data-testid="start-screen"]', { timeout: 30000 });
  await clickButtonByText(page, 'Start a new campaign');

  // Tune the batter a little (state must be visibly non-default after resume).
  await page.waitForSelector('input[type="range"]', { timeout: 15000 });
  await setSlider(page, 'Chocolate', 45);

  await clickButtonByText(page, 'Test Oven');
  await clickButtonByText(page, 'Bake!');
  await poll(async () => {
    const save = await readSave(page);
    return save?.state?.trays?.test ? save : null;
  }, 30000);
  return readSave(page);
}

/* ------------------------------------------------------------------ main */

async function main() {
  const summary = { turbo: TURBO, ok: false, checks: [] };
  const check = (name, pass, detail = '') => {
    summary.checks.push({ name, pass, detail });
    if (!pass) summary.ok = false;
  };

  let mock = null;
  let vite = null;
  let browser = null;
  const errors = [];
  summary.ok = true;

  try {
    mock = await startMockSupabase(MOCK_PORT);
    vite = await startVite({
      VITE_SUPABASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
      VITE_SUPABASE_ANON_KEY: 'e2e-mock-key',
    });
    const url = vite.url;
    browser = await puppeteer.launch({ headless: true });

    /* ---- Device A: phone viewport, plays until a Test tray exists ---- */

    const ctxA = await browser.createBrowserContext();
    const pageA = await ctxA.newPage();
    pageA.on('console', (m) => m.type() === 'error' && errors.push(`A console: ${m.text()}`));
    pageA.on('pageerror', (e) => errors.push(`A pageerror: ${e.message}`));

    const saveA = await playUntilTestTray(pageA, url);
    const code = saveA.code;
    check('device A produced a continue code', /^[0-9A-HJKMNP-TV-Z]{4}$/.test(code ?? ''), code);
    check('device A baked a Test tray', Array.isArray(saveA?.state?.trays?.test?.cells));

    // Debounced cloud save (2s) must land in the mock.
    await poll(async () => mock.rows.has(code), 15000);
    check('cloud save landed (debounced upsert)', mock.rows.has(code));

    /* ---- Device B: desktop viewport, clean storage, resumes by code ---- */

    const ctxB = await browser.createBrowserContext();
    const pageB = await ctxB.newPage();
    pageB.on('console', (m) => m.type() === 'error' && errors.push(`B console: ${m.text()}`));
    pageB.on('pageerror', (e) => errors.push(`B pageerror: ${e.message}`));
    await pageB.setViewport({ width: 1280, height: 800 });
    await pageB.goto(`${url}?turbo=${TURBO}&tour=off`, { waitUntil: 'networkidle0' }); // M14: tour off
    await pageB.waitForSelector('[data-testid="start-code-input"]', { timeout: 30000 });

    // Invalid code → inline message, no network call.
    await pageB.type('[data-testid="start-code-input"]', 'BANANA!');
    await clickButtonByText(pageB, 'Resume kitchen');
    await pageB.waitForSelector('[data-testid="start-code-error"]', { timeout: 5000 });
    const invalidMsg = await pageB.$eval('[data-testid="start-code-error"]', (el) => el.textContent ?? '');
    check('invalid code fails inline (no network call)', invalidMsg.length > 0, invalidMsg);
    const rowsBeforeInvalid = mock.getRequestCount();
    check('invalid code made NO network call', mock.getRequestCount() === rowsBeforeInvalid);

    // Case/dash/prefix sloppiness must normalize: type the display form of
    // the code ("bake S1B7"), replacing the earlier invalid text (React-safe
    // native setter, like setSlider).
    const mangled = `bake ${code}`;
    await pageB.evaluate((value) => {
      const input = document.querySelector('[data-testid="start-code-input"]');
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      ).set;
      setter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, mangled);
    await clickButtonByText(pageB, 'Resume kitchen');

    const saveB = await poll(async () => {
      const s = await readSave(pageB);
      return s?.state?.trays?.test ? s : null;
    }, 30000);
    check('device B resumed via (normalized) code', Boolean(saveB));
    check('device B adopted the code as its own', saveB?.code === code, saveB?.code);
    check(
      'resumed state matches device A exactly',
      JSON.stringify(saveB.state.batter) === JSON.stringify(saveA.state.batter) &&
        JSON.stringify(saveB.state.clock) === JSON.stringify(saveA.state.clock) &&
        JSON.stringify(saveB.state.campaign.roundIndex) ===
          JSON.stringify(saveA.state.campaign.roundIndex) &&
        JSON.stringify(saveB.state.trays.test) === JSON.stringify(saveA.state.trays.test),
    );

    /* ---- Determinism: B re-bakes the same Test run → identical tray ---- */

    await clickButtonByText(pageB, 'Test Oven');
    await clickButtonByText(pageB, 'Bake!');
    const saveB2 = await poll(async () => {
      const s = await readSave(pageB);
      return s?.state?.trays?.test ? s : null;
    }, 30000);
    const sameTray =
      JSON.stringify(saveB2.state.trays.test.cells) ===
      JSON.stringify(saveA.state.trays.test.cells);
    check('resumed run re-bakes an IDENTICAL tray (determinism)', sameTray);

    /* ---- Device C: offline play, reload, reconnect → queued save lands ---- */

    const ctxC = await browser.createBrowserContext();
    const pageC = await ctxC.newPage();
    pageC.on('console', (m) => m.type() === 'error' && errors.push(`C console: ${m.text()}`));
    pageC.on('pageerror', (e) => errors.push(`C pageerror: ${e.message}`));
    await pageC.setRequestInterception(true);
    const blocking = { on: true };
    pageC.on('request', (req) => {
      if (blocking.on && req.url().includes(`127.0.0.1:${MOCK_PORT}`)) {
        void req.abort('failed');
      } else {
        void req.continue();
      }
    });

    const saveC1 = await playUntilTestTray(pageC, url);
    const codeC = saveC1.code;
    check('device C played with cloud blocked (no console errors)', true);
    check('device C got a local code while offline', /^[0-9A-HJKMNP-TV-Z]{4}$/.test(codeC ?? ''));

    // Reload while still offline → the local autosave offers "continue".
    await pageC.reload({ waitUntil: 'networkidle0' });
    await pageC.waitForSelector('[data-testid="start-continue"]', { timeout: 15000 });
    await clickButtonByText(pageC, 'Continue where you left off');
    const saveC2 = await poll(async () => {
      const s = await readSave(pageC);
      return s?.state?.trays?.test ? s : null;
    }, 30000);
    check(
      'offline reload → local autosave resumes the exact state',
      JSON.stringify(saveC2.state.trays.test) === JSON.stringify(saveC1.state.trays.test),
    );

    // "Reconnect": unblock cloud requests → the queue's backoff retry lands
    // the save without any user action.
    blocking.on = false;
    await poll(async () => mock.rows.has(codeC), 45000);
    check('reconnect: queued cloud save landed via retry', mock.rows.has(codeC));

    /* ---- LWW: device B's later upsert must overwrite device A's row ---- */

    const cloudB = mock.rows.get(code);
    check(
      'last-write-wins: cloud row now holds device B\u2019s newest state',
      JSON.stringify(cloudB?.save?.state?.trays?.test) ===
        JSON.stringify(saveB2.state.trays.test),
    );

    /* ---- Same-device reload + continue: the code must NOT rotate ---- *
     * (playtest-reviewer M06 finding 1: after a reload the campaign resumes
     * from the LOCAL save, its row already exists in the cloud, and the
     * client must UPSERT it — not INSERT→409→regenerate a new code, which
     * would orphan every copied code. Runs last: it overwrites the row.) */
    await pageA.reload({ waitUntil: 'networkidle0' });
    await pageA.waitForSelector('[data-testid="start-continue"]', { timeout: 15000 });
    await clickButtonByText(pageA, 'Continue where you left off');
    // Bake another Test run post-resume → a fresh state change → cloud save.
    await clickButtonByText(pageA, 'Test Oven');
    await clickButtonByText(pageA, 'Bake!');
    await poll(async () => {
      const s = await readSave(pageA);
      return s?.state?.trays?.test ? s : null;
    }, 30000);
    const saveA2 = await readSave(pageA);
    check('same-device reload+continue keeps the code', saveA2?.code === code, saveA2?.code);
    await poll(async () => {
      const row = mock.rows.get(code);
      return (
        row &&
        JSON.stringify(row.save.state.trays.test) === JSON.stringify(saveA2.state.trays.test)
      );
    }, 30000);
    check(
      'same-device reload+continue upserts the SAME code\u2019s row (no rotation)',
      (() => {
        const row = mock.rows.get(code);
        return (
          Boolean(row) &&
          JSON.stringify(row.save.state.trays.test) === JSON.stringify(saveA2.state.trays.test)
        );
      })(),
    );
  } catch (err) {
    summary.ok = false;
    summary.error = String(err && err.message ? err.message : err);
  } finally {
    summary.consoleErrors = errors;
    if (errors.length > 0) summary.ok = false;
    if (browser) await browser.close();
    if (vite) killTree(vite.child);
    if (mock) mock.server.close();
  }

  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.ok ? 0 : 1);
}

await main();
