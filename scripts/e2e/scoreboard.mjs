#!/usr/bin/env node
/**
 * BenchBake — M07 global scoreboard e2e (scripts/e2e/scoreboard.mjs).
 *
 * Verifies the M07 acceptance checklist items a browser can check, against
 * the in-memory Supabase mock (mock-supabase.mjs — the owner's .env is never
 * read; it is injected via VITE_SUPABASE_URL of throwaway vite instances):
 *
 *   1. Finishing Phase 1 posts EXACTLY ONE /scores row — and only at
 *      campaignEnd (nothing mid-run, nothing on failure states).
 *   2. The payload carries exactly name + code + scores (privacy).
 *   3. The board scene renders the row on phone (400×850) AND desktop
 *      (1280×800), with the player's own row highlighted.
 *   4. A "replay" (same code, second device via the continue code) appends a
 *      second raw row, but the board still shows ONE row per code — best
 *      kept (the `scoreboard` view dedupes).
 *   5. With no Supabase env, the board shows the warm offline panel with a
 *      working retry, and the game stays fully playable.
 *
 * Usage:  node scripts/e2e/scoreboard.mjs [--turbo=10]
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

/* ------------------------------------------------------- small utilities */

function killTree(child) {
  if (!child) return;
  if (typeof child.kill === 'function') {
    if (process.platform === 'win32' && child.pid) {
      spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  } else if (typeof child.close === 'function') {
    // A plain http.Server (the in-memory mock) — close it, not kill it.
    child.close();
  }
}

async function freePort() {
  const net = await import('node:net');
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolve(p));
    });
    srv.on('error', reject);
  });
}

/** Spawn a throwaway vite with extra env (mock Supabase url); resolve its URL. */
async function startVite(env) {
  const port = await freePort();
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
}

/** Whether any oven is currently mid-bake. */
async function anyBakeInFlight(page) {
  return page.evaluate(() => document.body?.innerText.includes('Baking') ?? false);
}

async function waitBakeDone(page, timeoutMs = 120000) {
  const start = Date.now();
  while (await anyBakeInFlight(page)) {
    if (Date.now() - start > timeoutMs) throw new Error('waitBakeDone timed out');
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

/** Bakery slider labels → target values for the ideal blend (full-round win path). */
const IDEAL_SLIDERS = [
  ['Chocolate', 40],
  ['Flour', 35],
  ['Eggs', 12],
  ['Butter', 13],
  ['Spreading evenness', 100],
];

/** One tuned round (test → read → tune → service → read → competition). */
async function playTunedRound(page, roundIdx) {
  await clickButtonByText(page, 'Bakery');
  for (const [label, value] of IDEAL_SLIDERS) {
    await setSlider(page, label, value);
  }

  await clickButtonByText(page, 'Test Oven');
  await clickButtonByText(page, 'Bake!');
  await waitBakeDone(page);

  await clickButtonByText(page, 'Service Oven');
  await setSlider(page, 'Heat', 50);
  await setSlider(page, 'Fan', 100); // no Humidity dial on the Service Oven anymore
  await clickButtonByText(page, 'Bake a tray');
  await waitBakeDone(page);

  await clickButtonByText(page, 'Competition Kitchen');
  await setSlider(page, 'Heat', 50);
  await setSlider(page, 'Humidity', 0);
  await setSlider(page, 'Fan', 100);
  await clickButtonByText(page, 'Bake the official tray');
  await waitBakeDone(page);

  await serveToJury(page);
  await page.waitForSelector('[data-testid="jury-stage"]', { timeout: 30000 });
  const score = await page.$eval('[data-testid="jury-score"]', (el) =>
    parseInt(el.textContent ?? '0', 10),
  );
  await page.waitForSelector('[data-testid="jury-continue"]', { timeout: 30000 });
  await clickButtonByText(page, 'Continue');
  return { roundIdx, juryScore: score };
}

/** Play the full win path; resolves at the campaign-end screen. */
async function playWinCampaign(page) {
  if (await page.$('[data-testid="start-screen"]')) {
    await clickButtonByText(page, 'Start a new campaign');
  }
  const rounds = [];
  for (let i = 0; i < 3; i++) rounds.push(await playTunedRound(page, i));
  await page.waitForSelector('[data-testid="campaign-end"]', { timeout: 30000 });
  const outcome = await page.$eval('[data-testid="campaign-outcome"]', (el) =>
    (el.textContent ?? '').toLowerCase().includes('won') ? 'won' : 'lost',
  );
  if (outcome !== 'won') throw new Error(`expected to WIN the campaign, outcome was "${outcome}"`);
  return rounds;
}

/** Poll the mock until `predicate` holds (or time out). */
async function until(fn, timeoutMs = 20000, what = 'condition') {
  const start = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - start > timeoutMs) throw new Error(`until() timed out: ${what}`);
    await sleep(150);
  }
}

/* ------------------------------------------------------------------ main */

async function main() {
  const servers = [];
  let browser = null;
  const errors = [];
  const summary = { turbo: TURBO, ok: false, checks: {} };

  try {
    const mockPort = await freePort();
    const mock = await startMockSupabase(mockPort);
    servers.push(mock.server);

    const vite = await startVite({
      VITE_SUPABASE_URL: `http://127.0.0.1:${mockPort}`,
      VITE_SUPABASE_ANON_KEY: 'mock-anon-key-for-e2e',
    });
    servers.push(vite.child);
    const url = `${vite.url}?turbo=${TURBO}&tour=off`; // M14: tour off

    browser = await puppeteer.launch({
      headless: true,
      defaultViewport: { width: 400, height: 850 },
    });
    const errorsFor = (page) => {
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
      });
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      return page;
    };

    /* -- 1) Phone: play a winning campaign ------------------------------ */

    const phone = errorsFor(await browser.newPage());
    await phone.goto(url, { waitUntil: 'networkidle0' });
    await phone.waitForSelector('button', { timeout: 30000 });

    const rounds = await playWinCampaign(phone);
    summary.checks.winPath = { rounds: rounds.map((r) => r.juryScore) };

    // Nothing may have been posted before the campaign ended (acceptance 3).
    const midRunPosts = (await mock.getScoreLog()).length;
    if (midRunPosts !== 0) throw new Error(`score POSTed before campaignEnd: ${midRunPosts}`);

    /* -- 2) Name decision on the campaign-end screen -------------------- */

    await phone.waitForSelector('[data-testid="name-setup"]', { timeout: 30000 });
    await phone.type('[data-testid="name-input"]', 'Flora');
    // Invalid names are rejected inline; fix to a valid one before saving.
    await clickButtonByText(phone, 'Save name');
    await phone.waitForSelector('[data-testid="board-open"]', { timeout: 30000 });

    // Exactly ONE row, and the payload is exactly name + code + scores + the
    // certification flag (M09 fills it; false at campaignEnd).
    const log = await until(
      async () => ((await mock.getScoreLog()).length === 1 ? await mock.getScoreLog() : null),
      20000,
      'one score row',
    );
    const keys = Object.keys(log[0]).sort();
    const expectedKeys = ['certification', 'code', 'duration_seconds', 'final_score', 'name', 'rounds_lost', 'rounds_won'];
    if (JSON.stringify(keys) !== JSON.stringify(expectedKeys)) {
      throw new Error(`score payload keys ${keys.join(',')} != ${expectedKeys.join(',')}`);
    }
    if (log[0].certification !== false) throw new Error(`campaignEnd certification should be false: ${log[0].certification}`);
    if (log[0].name !== 'Flora') throw new Error(`name not stored: ${log[0].name}`);
    summary.checks.firstPost = log[0];

    /* -- 3) The board reflects the run (phone + desktop) ---------------- */

    await clickButtonByText(phone, 'See the scoreboard');
    await phone.waitForSelector('[data-testid="board-rows"]', { timeout: 30000 });
    const ownRows = await phone.$$('[data-testid="board-row-own"]');
    const allRows = await phone.$$('[data-testid="board-row"], [data-testid="board-row-own"]');
    if (ownRows.length !== 1 || allRows.length !== 1) {
      throw new Error(`board shows ${allRows.length} rows (${ownRows.length} own) — expected 1/1`);
    }
    const rowText = await ownRows[0].evaluate((el) => el.textContent ?? '');
    const code = (rowText.match(/BAKE-([0-9A-Z]{4})/) ?? [])[1];
    if (!code) throw new Error(`own row does not show a BAKE- code: "${rowText}"`);
    if (!rowText.includes('Flora')) throw new Error('own row does not show the name');
    if (!rowText.includes('3 rounds won')) throw new Error('own row missing the rounds-won chip');
    summary.checks.boardPhone = { code, rowText };

    // Desktop viewport: same board renders (acceptance 2).
    await phone.setViewport({ width: 1280, height: 800 });
    await phone.waitForSelector('[data-testid="board-rows"]', { timeout: 30000 });
    if (!(await phone.$('[data-testid="board-row-own"]'))) {
      throw new Error('own row missing on the desktop viewport');
    }
    summary.checks.boardDesktop = true;

    /* -- 4) Replay via the continue code ("another device") ------------- */

    // Wait until the cloud autosave row exists, then resume the SAME code in
    // a fresh incognito context (separate localStorage = separate device).
    await until(
      async () => ((await mock.getSaveRows()).includes(code) ? true : null),
      30000,
      'cloud save row',
    );
    const ctx = await browser.createBrowserContext();
    const desktop = errorsFor(await ctx.newPage());
    await desktop.setViewport({ width: 1280, height: 800 });
    await desktop.goto(url, { waitUntil: 'networkidle0' });
    await desktop.waitForSelector('[data-testid="start-code-input"]', { timeout: 30000 });
    await desktop.type('[data-testid="start-code-input"]', `BAKE-${code}`);
    await clickButtonByText(desktop, 'Resume kitchen');
    await desktop.waitForSelector('[data-testid="campaign-end"]', { timeout: 30000 });

    // The resumed campaign end posts ITS row (same code) — row 2, same code.
    await until(
      async () => ((await mock.getScoreLog()).length === 2 ? true : null),
      20000,
      'replay score row',
    );
    const rowsAfterReplay = await mock.getScoreRows();
    if (rowsAfterReplay.filter((r) => r.code === code).length !== 2) {
      throw new Error('expected 2 raw score rows for the replayed code');
    }

    // The BOARD still shows one row per code (best kept).
    await desktop.click('[data-testid="board-open"]');
    await desktop.waitForSelector('[data-testid="board-rows"]', { timeout: 30000 });
    const boardRows = await desktop.$$('[data-testid="board-row"], [data-testid="board-row-own"]');
    if (boardRows.length !== 1) {
      throw new Error(`board shows ${boardRows.length} rows after the replay — expected 1 (best per code)`);
    }
    if (!(await desktop.$('[data-testid="board-row-own"]'))) {
      throw new Error('replayed board lost the own-row highlight');
    }
    summary.checks.replayBestPerCode = {
      rawRowsSameCode: 2,
      boardRows: 1,
    };

    /* -- 5) Offline: no env → warm offline panel, game stays playable --- */

    // Offline: force the env vars EMPTY — a project .env must not leak into
    // this instance (process env takes precedence over .env files in Vite).
    const viteOffline = await startVite({
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_ANON_KEY: '',
    });
    servers.push(viteOffline.child);
    const offline = errorsFor(await browser.newPage());
    await offline.goto(`${viteOffline.url}?turbo=${TURBO}&tour=off`, { waitUntil: "networkidle0" }); // M14: tour off
    await offline.waitForSelector('button', { timeout: 30000 });
    if (await offline.$('[data-testid="start-screen"]')) {
      await clickButtonByText(offline, 'Start a new campaign');
    }
    // Open the board tab mid-campaign: warm offline panel + retry.
    await clickButtonByText(offline, 'Scoreboard');
    await offline.waitForSelector('[data-testid="board-offline"]', { timeout: 30000 });
    if (!(await offline.$('[data-testid="board-retry"]'))) {
      throw new Error('offline board has no retry button');
    }
    // Retry stays warm (still offline), and the game remains playable.
    await clickButtonByText(offline, 'Try again');
    await offline.waitForSelector('[data-testid="board-offline"]', { timeout: 30000 });
    await clickButtonByText(offline, 'Bakery');
    await until(async () => (await textIncludes(offline, 'Chocolate')) ? true : null, 15000, 'bakery still playable');
    summary.checks.offlineBoard = true;

    summary.ok = true;
  } catch (err) {
    summary.ok = false;
    summary.error = String(err && err.message ? err.message : err);
  } finally {
    summary.consoleErrors = errors;
    if (errors.length > 0) summary.ok = false;
    if (browser) await browser.close();
    for (const s of servers) killTree(s);
  }

  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.ok ? 0 : 1);
}

main();
