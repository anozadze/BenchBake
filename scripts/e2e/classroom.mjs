#!/usr/bin/env node
/**
 * BenchBake — M15 classroom live mode e2e (scripts/e2e/classroom.mjs).
 *
 * Verifies the M15 acceptance checklist against the in-memory Supabase mock
 * (mock-supabase.mjs — the owner's .env is never read; env vars are injected
 * into throwaway vite instances). Greenhouse benchmark parity:
 *
 *   1. Two "devices" (separate incognito contexts) join ?room=monday; each
 *      round start posts ONE progress event ("playing · round N") — rare
 *      posts, one classroom shares one IP.
 *   2. The teacher board (/#board?room=monday) shows the live activity:
 *      playing rows + the finished row (name, score, certification flag),
 *      newest first, via the 10s poll (no reload).
 *   3. The finish is HELD until the name decision (ScorePoster pattern) —
 *      then exactly one finished event lands with the chosen name.
 *   4. Offline fallback: a device whose Supabase URL is unreachable still
 *      shows its result code ("give this code to your teacher"), and the
 *      teacher's manual entry decodes it into a board row with the SAME
 *      score (the code carries the result — decoded here in node too).
 *      A corrupted code is rejected inline.
 *   5. "Clear this screen" hides rows locally only — the mock keeps every
 *      row (append-only).
 *   6. Without ?room= the game is untouched: no room line, no class-board
 *      toggle; /#board without a room shows the honest no-room panel.
 *   7. Rate discipline: the whole run leaves exactly 5 room_events rows
 *      (A: 3 progress + 1 finished; B: 1 progress).
 *
 * Usage:  node scripts/e2e/classroom.mjs [--turbo=10]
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
  // The BigScore counts up in 8 frames over 0.5s — read only once it has
  // stopped changing (the coordinator's full-round fix, bfcf319).
  let score = 0;
  for (let i = 0; i < 30; i++) {
    const current = await page.$eval('[data-testid="jury-score"]', (el) =>
      parseInt(el.textContent ?? '0', 10),
    );
    if (current === score && current > 0) break;
    score = current;
    await sleep(200);
  }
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

/* ------------------------------------------------- result-code decoding */
/* Mirrors src/game/resultCode.ts (Crockford B32, MSB-first fields, cs·7). */

const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function decodeResultCode(display) {
  let s = display.toUpperCase().replace(/-/g, '');
  if (s.startsWith('BAKE')) s = s.slice(4);
  s = s.replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
  if (s.length !== 10) throw new Error(`code length ${s.length}`);
  const vals = [...s].map((c) => {
    const v = ALPHA.indexOf(c);
    if (v < 0) throw new Error(`bad char ${c}`);
    return v;
  });
  let cs = 0;
  for (let i = 0; i < 9; i++) cs = (cs * 7 + vals[i]) % 32;
  if (cs !== vals[9]) throw new Error('checksum mismatch');
  let num = 0;
  for (let i = 0; i < 9; i++) num = num * 32 + vals[i];
  const bits = (shift, width) => (num >> shift) & ((1 << width) - 1);
  return {
    code: [20, 15, 10, 5].map((sh) => ALPHA[bits(sh, 5)]).join(''),
    finalScore: bits(12, 7),
    roundsWon: bits(3, 2),
    roundsLost: bits(1, 2),
    certification: bits(0, 1) === 1,
  };
}

/** Corrupt one payload char (same alphabet) so the checksum fails. */
function corruptCode(display) {
  const raw = display.replace(/-/g, '').slice(4);
  for (let i = 0; i < 9; i++) {
    for (const delta of [1, 7, 13]) {
      const chars = [...raw];
      chars[i] = ALPHA[(ALPHA.indexOf(chars[i]) + delta) % 32];
      const candidate = `BAKE-${chars.slice(0, 5).join('')}-${chars.slice(5).join('')}`;
      try {
        decodeResultCode(candidate);
      } catch {
        return candidate;
      }
    }
  }
  throw new Error('could not corrupt the code');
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
    // A vite whose Supabase points at a dead port: the offline fallback path
    // (connection refused ≈ unreachable backend, never the owner's .env).
    const viteOffline = await startVite({
      VITE_SUPABASE_URL: 'http://127.0.0.1:9',
      VITE_SUPABASE_ANON_KEY: 'mock-anon-key-for-e2e',
    });
    servers.push(viteOffline.child);

    const roomUrl = `${vite.url}?room=monday&turbo=${TURBO}&tour=off`; // M14: tour off
    const boardUrl = `${vite.url}?room=monday&tour=off#board`;

    browser = await puppeteer.launch({
      headless: true,
      args: ['--disable-dev-shm-usage', '--disable-gpu'],
      defaultViewport: { width: 400, height: 850 },
    });
    const errorsFor = (page) => {
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
      });
      page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      return page;
    };

    /* -- 1) Two devices join ?room=monday; progress posts appear -------- */

    const ctxA = await browser.createBrowserContext();
    const pageA = errorsFor(await ctxA.newPage());
    await pageA.goto(roomUrl, { waitUntil: 'networkidle0' });
    await pageA.waitForSelector('[data-testid="start-screen"]', { timeout: 30000 });
    const roomLine = await pageA.$eval('[data-testid="start-room"]', (el) => el.textContent ?? '');
    if (!roomLine.includes('monday')) throw new Error(`start screen room line: "${roomLine}"`);

    const ctxB = await browser.createBrowserContext();
    const pageB = errorsFor(await ctxB.newPage());
    await pageB.goto(roomUrl, { waitUntil: 'networkidle0' });
    await pageB.waitForSelector('[data-testid="start-screen"]', { timeout: 30000 });

    const startDevice = async (page) => {
      await clickButtonByText(page, 'Start a new campaign');
      await waitForText(page, 'Qualifier 1', 30000); // round-1 kitchen mounted
    };
    await startDevice(pageA);
    await until(
      async () => ((await mock.getRoomLog()).length >= 1 ? true : null),
      20000,
      'device A progress post',
    );
    await startDevice(pageB);
    await until(
      async () => ((await mock.getRoomLog()).length >= 2 ? true : null),
      20000,
      'device B progress post',
    );

    const firstTwo = await mock.getRoomLog();
    for (const row of firstTwo) {
      if (row.kind !== 'progress' || row.room !== 'monday' || !row.round_label) {
        throw new Error(`unexpected first event: ${JSON.stringify(row)}`);
      }
    }
    if (firstTwo[0].player_code === firstTwo[1].player_code) {
      throw new Error('both devices posted under the same code');
    }
    summary.checks.progressPosts = firstTwo.map((r) => r.player_code);

    // Re-post suppression across reloads: B reloads and RESUMES its saved
    // kitchen — round 1's kitchen mounts again, but the localStorage marker
    // per code+event key must suppress the second post.
    await pageB.reload({ waitUntil: 'networkidle0' });
    await pageB.waitForSelector('[data-testid="start-screen"]', { timeout: 30000 });
    await clickButtonByText(pageB, 'Continue where you left off');
    await waitForText(pageB, 'Qualifier 1', 30000); // kitchen mounted again
    await sleep(3000);
    const afterReload = await mock.getRoomLog();
    if (afterReload.length !== 2) {
      throw new Error(`reload re-posted: ${afterReload.length} events (want 2)`);
    }
    summary.checks.reloadSuppression = true;

    // B must stay at exactly one event: park the page (the round timers stop)
    // so it can't wander into round 2 while A plays, then close its context.
    await pageB.goto('about:blank', { waitUntil: 'domcontentloaded' });
    await ctxB.close();

    /* -- 2) The teacher board shows the live activity ------------------- */

    // Teacher view: the projected laptop/phone (1280×800), standalone route.
    const teacher = errorsFor(await browser.newPage());
    await teacher.setViewport({ width: 1280, height: 800 });
    await teacher.goto(boardUrl, { waitUntil: 'networkidle0' });
    await teacher.waitForSelector('[data-testid="room-board"]', { timeout: 30000 });
    await until(
      async () => ((await teacher.$$('[data-testid="room-row-playing"]')).length === 2 ? true : null),
      20000,
      'two playing rows on the board',
    );
    const playingText = await teacher.$eval('[data-testid="room-rows"]', (el) => el.textContent ?? '');
    if (!playingText.includes('Qualifier 1')) throw new Error('playing rows miss the round label');
    if (!playingText.includes('Anonymous baker')) {
      throw new Error('playing rows should render unnamed players as Anonymous baker');
    }
    // "Back" flips the route to the game WITHOUT changing App's hook count
    // (regression: an early return above a hook crashed React here).
    await teacher.click('[data-testid="room-back"]');
    await teacher.waitForSelector('[data-testid="start-screen"]', { timeout: 30000 });
    // Back to the board for the rest of the run — via about:blank, because
    // the hash route boots once per page load (a fragment-only goto to
    // boardUrl would never remount it).
    await teacher.goto('about:blank', { waitUntil: 'domcontentloaded' });
    await teacher.goto(boardUrl, { waitUntil: 'networkidle0' });
    await teacher.waitForSelector('[data-testid="room-board"]', { timeout: 30000 });
    summary.checks.teacherBoardLive = true;
    summary.checks.boardBackToGame = true;

    /* -- 3) Device A wins the campaign; the finish lands (held on name) - */

    const rounds = await playWinCampaign(pageA);
    summary.checks.winPath = rounds.map((r) => r.juryScore);

    // The result code is already on the finish screen…
    await pageA.waitForSelector('[data-testid="room-result-code"]', { timeout: 30000 });
    const resultCodeA = await pageA.$eval('[data-testid="room-result-code"]', (el) =>
      (el.textContent ?? '').trim(),
    );
    if (!/^BAKE-[0-9A-Z]{5}-[0-9A-Z]{5}$/.test(resultCodeA)) {
      throw new Error(`result code shape: "${resultCodeA}"`);
    }
    // …but the finish event is HELD until the name decision (ScorePoster
    // pattern): only progress events so far (A: rounds 1–3, B: round 1).
    const heldLog = await mock.getRoomLog();
    if (heldLog.some((r) => r.kind === 'finished')) {
      throw new Error('finish posted before the name decision');
    }

    await pageA.waitForSelector('[data-testid="name-setup"]', { timeout: 30000 });
    await pageA.type('[data-testid="name-input"]', 'Flora');
    await clickButtonByText(pageA, 'Save name');

    const finishEvent = await until(
      async () => {
        const log = await mock.getRoomLog();
        return log.length >= 3 ? log.find((r) => r.kind === 'finished') : null;
      },
      20000,
      'finish event after the name decision',
    );
    if (finishEvent.player_name !== 'Flora') throw new Error(`finish name: ${finishEvent.player_name}`);
    if (finishEvent.certification !== false) throw new Error('campaignEnd certification must be false');
    if (!(finishEvent.final_score > 0)) throw new Error('finish has no score');

    // The 10s poll picks the finished row up WITHOUT a reload.
    await until(
      async () => ((await teacher.$$('[data-testid="room-row-finished"]')).length >= 1 ? true : null),
      13000,
      'finished row via the 10s poll',
    );
    const boardText = await teacher.$eval('[data-testid="room-rows"]', (el) => el.textContent ?? '');
    if (!boardText.includes('Flora')) throw new Error('board does not name the finished player');
    const firstRowTestid = await teacher.$eval(
      '[data-testid="room-rows"] [role="listitem"]',
      (el) => el.getAttribute('data-testid'),
    );
    if (firstRowTestid !== 'room-row-finished') {
      throw new Error(`newest row is ${firstRowTestid} — finished must sort first`);
    }
    summary.checks.finishOnBoard = { name: finishEvent.player_name, score: finishEvent.final_score };

    // The global scoreboard still received its own M07 row (one row).
    await until(
      async () => ((await mock.getScoreLog()).length === 1 ? true : null),
      20000,
      'M07 score row still posted',
    );
    // Device A's job is done too.
    await ctxA.close();

    /* -- 4) Offline fallback: result code → manual entry on the board --- */

    const ctxC = await browser.createBrowserContext();
    // Device C's Supabase URL is dead on purpose: the network failures land
    // in the console — filter exactly those (they ARE the offline path).
    const pageC = await ctxC.newPage().then((p) => {
      p.on('console', (msg) => {
        if (msg.type() === 'error' && !/ERR_CONNECTION_REFUSED|Failed to load resource/.test(msg.text())) {
          errors.push(`console: ${msg.text()}`);
        }
      });
      p.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
      return p;
    });
    await pageC.goto(`${viteOffline.url}?room=monday&turbo=${TURBO}&tour=off`, {
      waitUntil: 'networkidle0',
    });
    await pageC.waitForSelector('[data-testid="start-screen"]', { timeout: 30000 });
    await playWinCampaign(pageC);

    await pageC.waitForSelector('[data-testid="room-result-code"]', { timeout: 30000 });
    const codeC = await pageC.$eval('[data-testid="room-result-code"]', (el) =>
      (el.textContent ?? '').trim(),
    );
    const decoded = decodeResultCode(codeC);
    if (!(decoded.finalScore > 0)) throw new Error(`decoded score: ${decoded.finalScore}`);

    // The student finishes the flow (name decision) — the held finish posts,
    // the dead backend burns the 3-try ladder (~10s), and the panel turns to
    // the teacher line.
    await pageC.waitForSelector('[data-testid="name-setup"]', { timeout: 30000 });
    await pageC.type('[data-testid="name-input"]', 'Rex');
    await clickButtonByText(pageC, 'Save name');
    await waitForText(pageC, 'give this code to your teacher', 30000);
    summary.checks.offlineFinishPanel = { code: codeC, decodedScore: decoded.finalScore };
    // Device C's job is done.
    await ctxC.close();

    // The teacher types the code in (greenhouse "Add a result code").
    await teacher.type('[data-testid="room-manual-name"]', 'Cody');
    await teacher.type('[data-testid="room-manual-code"]', codeC);
    await clickButtonByText(teacher, 'Add');
    await teacher.waitForSelector('[data-testid="room-add-ok"]', { timeout: 15000 });
    const codyRow = await until(
      async () => {
        const rows = await teacher.$$('[data-testid="room-row-finished"]');
        for (const r of rows) {
          if ((await r.evaluate((el) => el.textContent ?? '')).includes('Cody')) return r;
        }
        return null;
      },
      15000,
      'manual row for Cody',
    );
    const codyScore = await codyRow.$eval('[data-testid="room-row-score"]', (el) =>
      parseInt(el.textContent ?? '0', 10),
    );
    if (codyScore !== decoded.finalScore) {
      throw new Error(`manual row score ${codyScore} != decoded ${decoded.finalScore}`);
    }

    // A mistyped code is rejected inline (checksum), no row added.
    await teacher.type('[data-testid="room-manual-name"]', 'Bug');
    await teacher.type('[data-testid="room-manual-code"]', corruptCode(codeC));
    await clickButtonByText(teacher, 'Add');
    await teacher.waitForSelector('[data-testid="room-add-error"]', { timeout: 15000 });
    summary.checks.manualFallback = { codyScore, badCodeRejected: true };

    /* -- 5) "Clear this screen" is LOCAL only --------------------------- */

    const rowsBefore = (await mock.getRoomRows()).length;
    await clickButtonByText(teacher, 'Clear this screen');
    await clickButtonByText(teacher, 'Yes, hide every row');
    await until(
      async () => ((await teacher.$$('[role="listitem"]')).length === 0 ? true : null),
      10000,
      'rows hidden after clear',
    );
    const rowsAfter = (await mock.getRoomRows()).length;
    if (rowsAfter !== rowsBefore) {
      throw new Error(`clear deleted server rows (${rowsBefore} → ${rowsAfter})`);
    }
    summary.checks.clearLocalOnly = { serverRowsKept: rowsAfter };

    /* -- 6) Without ?room= the game is untouched ------------------------ */

    const noRoom = errorsFor(await browser.newPage());
    await noRoom.goto(`${vite.url}?turbo=${TURBO}&tour=off`, { waitUntil: 'networkidle0' });
    await noRoom.waitForSelector('[data-testid="start-screen"]', { timeout: 30000 });
    if (await noRoom.$('[data-testid="start-room"]')) {
      throw new Error('start screen shows a room line without ?room=');
    }
    // The scene tabs (and the room toggle) live in the campaign shell.
    await clickButtonByText(noRoom, 'Start a new campaign');
    await waitForText(noRoom, 'Qualifier 1', 30000);
    await clickButtonByText(noRoom, 'Scoreboard');
    await noRoom.waitForSelector('[data-testid="board-rows"]', { timeout: 30000 });
    if (await noRoom.$('[data-testid="board-view-room"]')) {
      throw new Error('class-board toggle visible without a room');
    }
    await noRoom.goto(`${vite.url}?tour=off#board`, { waitUntil: 'networkidle0' });
    await waitForText(noRoom, 'no classroom room on it', 15000);
    summary.checks.noRoomUntouched = true;

    /* -- 7) Rate discipline: 5 events for the whole run ----------------- */

    const roomLog = await mock.getRoomLog();
    // Player posts stay rare: 5 for the whole run (A: 3 progress + 1 finish,
    // B: 1 progress). The teacher's manual add adds ONE source:'manual' row —
    // a teacher post, not a player post.
    const playerEvents = roomLog.filter((r) => (r.source ?? 'player') === 'player');
    const manualEvents = roomLog.filter((r) => r.source === 'manual');
    if (playerEvents.length !== 5) {
      summary.checks.roomLogDump = roomLog.map((r) => ({
        code: r.player_code,
        kind: r.kind,
        round: r.round_index,
        source: r.source,
      }));
      throw new Error(`expected exactly 5 player room events, got ${playerEvents.length}`);
    }
    if (manualEvents.length !== 1 || manualEvents[0].player_name !== 'Cody') {
      throw new Error(`expected 1 manual entry for Cody, got ${JSON.stringify(manualEvents)}`);
    }
    const kinds = playerEvents.map((r) => r.kind).sort().join(',');
    if (kinds !== 'finished,progress,progress,progress,progress') {
      throw new Error(`unexpected event mix: ${kinds}`);
    }
    summary.checks.rateDiscipline = { player: playerEvents.length, manual: manualEvents.length };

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
