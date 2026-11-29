#!/usr/bin/env node
/**
 * BenchBake — guided tour + read-aloud e2e (M14).
 *
 * Drives the REAL UI in a 375×750 phone viewport (the M14 spec's no-overflow
 * width) and verifies, in order:
 *
 *   1. Fresh visit → new campaign → the Phase 1 tour opens over the real
 *      scenes; focus sits on the step card; the spotlight hole tracks the
 *      target; skip works at step 1; the dismissal flag persists across a
 *      reload (continue → no tour).
 *   2. Keyboard: ArrowRight advances, ArrowLeft goes back, Esc skips; every
 *      step change lands in the aria-live region; all controls ≥ 44px.
 *   3. Full walk: Next through all 7 steps → Done → never re-shows; the
 *      StartScreen "Show me around" replays it on demand.
 *   4. ?tour=off → the tour never appears (the standing harness's dismissal).
 *   5. Read-aloud (stubbed speechSynthesis): off by default; toggling reads
 *      the scene; navigation cancels + reads the new scene; the preference
 *      persists across a reload but the app NEVER autoplays on load.
 *   6. No horizontal overflow at 375px on the start screen and all scenes.
 *
 * Output: JSON summary on stdout; exit 0/1.
 *
 * Usage: node scripts/e2e/tour.mjs [--turbo=10]
 */

import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([a-zA-Z]+)=(.*)$/);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), true];
  }),
);
const TURBO = Math.max(1, parseInt(args.turbo ?? '10', 10) || 10);

const errors = [];
const checks = [];

function check(name, ok, detail = '') {
  checks.push({ name, ok, detail });
  if (!ok) errors.push(`check failed: ${name} ${detail}`);
}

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
    stdio: ['ignore', 'pipe', 'pipe'],
    // Empty supabase env: the owner's .env must never leak into a harness run
    // (M07 precedent) — the tour/read-aloud run fully offline.
    env: { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  });
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('vite did not start')), 30000);
    // Vite's banner carries ANSI codes (even around the port number) and
    // prints `localhost`, not `127.0.0.1` — strip + match like full-round,
    // then re-resolve onto the vite.config base (/BenchBake/).
    child.stdout.on('data', (d) => {
      const plain = String(d).replace(/\x1b\[[0-9;]*m/g, '');
      const m = plain.match(/http:\/\/localhost:(\d+)\//);
      if (m) {
        clearTimeout(timer);
        resolve(`http://localhost:${m[1]}/BenchBake/`);
      }
    });
    child.stderr.on('data', (d) => process.stderr.write(`[vite] ${d}`));
  });
  return { child, url };
}

async function clickButtonByText(page, text) {
  await page.waitForFunction(
    (t) =>
      [...document.querySelectorAll('button')].some(
        (b) => b.textContent?.trim().includes(t) && !b.disabled,
      ),
    { timeout: 15000 },
    text,
  );
  await page.evaluate((t) => {
    const btn = [...document.querySelectorAll('button')].find(
      (b) => b.textContent?.trim().includes(t) && !b.disabled,
    );
    btn?.click();
  }, text);
}

async function assertNoHorizontalOverflow(page, label) {
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  check(`no horizontal overflow at ${label}`, over <= 1, `${over}px`);
}

async function minSize(page, selector, label) {
  const box = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { w: r.width, h: r.height };
  }, selector);
  check(`${label} ≥ 44px`, box !== null && box.h >= 43.5 && box.w >= 43.5, JSON.stringify(box));
}

/** Poll until the tour live region starts with `prefix`, then until the step
 *  card holds focus again (focus returns via the placed-effect; key presses
 *  only reach the card's onKeyDown while the card is focused). */
async function liveBecomes(page, prefix, timeoutMs = 4000) {
  try {
    await page.waitForFunction(
      (p) =>
        (document.querySelector('[data-testid="tour-live"]')?.textContent ?? '').startsWith(p),
      { timeout: timeoutMs },
      prefix,
    );
    await page.waitForFunction(
      () => document.activeElement?.classList.contains('tour-card'),
      { timeout: 2000 },
    );
    return true;
  } catch {
    return false;
  }
}

/** Wait until the step card holds focus (deterministic keyboard entry). */
async function focusOnCard(page) {
  await page.waitForFunction(
    () => document.activeElement?.classList.contains('tour-card'),
    { timeout: 5000 },
  );
}

/** Click a tour control deterministically: wait until it exists AND is
 *  visible (the card re-hides for a frame on every step change), then fire
 *  the click from the element itself — immune to the re-render race. */
async function clickTestId(page, testId) {
  await page.waitForFunction(
    (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return false;
      const st = getComputedStyle(el);
      return st.visibility !== 'hidden' && st.display !== 'none';
    },
    { timeout: 10000 },
    testId,
  );
  await page.evaluate((id) => document.querySelector(`[data-testid="${id}"]`)?.click(), testId);
}

/** Install a recording speechSynthesis stub BEFORE any app script runs. */
async function stubSpeech(page) {
  await page.evaluateOnNewDocument(() => {
    const calls = { speak: [], cancel: 0 };
    const fake = {
      speak: (u) => calls.speak.push(String(u && u.text ? u.text : '')),
      cancel: () => {
        calls.cancel += 1;
      },
      paused: false,
      speaking: false,
      pending: [],
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
      getVoices: () => [],
    };
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      get: () => fake,
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class {
        constructor(text) {
          this.text = text;
        }
      },
    });
    window.__speechCalls = calls;
  });
}

const speech = (page) => page.evaluate(() => window.__speechCalls);
const tourOpen = (page) => page.$('[data-testid="guided-tour"]');
const liveText = (page) =>
  page.$eval('[data-testid="tour-live"]', (el) => el.textContent ?? '');

async function main() {
  let server = null;
  let browser = null;
  const summary = { script: 'tour', turbo: TURBO, ok: false };

  try {
    server = await startServer();

    browser = await puppeteer.launch({
      headless: true,
      defaultViewport: { width: 375, height: 750 }, // M14 spec: no breakage at 375px
    });

    /* ================= 1. fresh visit: the tour opens, skip persists ===== */
    {
      const page = await browser.newPage();
      page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      await stubSpeech(page);
      await assertNoHorizontalOverflow(page, 'start screen');
      await page.goto(`${server.url}?turbo=${TURBO}`, { waitUntil: 'networkidle0' });
      // Informational (not a gate): did the Google-Fonts Lexend face load?
      // Offline the Quicksand/system fallback renders (graceful by design).
      summary.lexendLoaded = await page.evaluate(() =>
        typeof document.fonts !== 'undefined' && document.fonts.check('16px Lexend'),
      );
      await clickButtonByText(page, 'Start a new campaign');

      // The tour auto-opens on the Bakery (fresh visit, no save flag).
      await page.waitForSelector('[data-testid="guided-tour"]', { timeout: 15000 });
      check('tour opens on a fresh visit', true);
      check('tour opens at step 1 of 7', (await liveText(page)).startsWith('Step 1 of 7'));
      const focusedIsCard = await page
        .waitForFunction(
          () => document.activeElement?.classList.contains('tour-card'),
          { timeout: 5000 },
        )
        .then(() => true)
        .catch(() => false);
      check('focus moved to the step card', focusedIsCard === true);
      // Spotlight: the hole exists over the first step's target panel.
      await page.waitForSelector('.tour-hole', { timeout: 5000 });
      check('spotlight hole rendered', true);
      await minSize(page, '[data-testid="tour-next"]', 'tour Next button');
      await minSize(page, '[data-testid="tour-skip"]', 'tour Skip button');

      // Skip at step 1 → gone, and it never comes back.
      await clickTestId(page, "tour-skip");
      await page.waitForSelector('[data-testid="guided-tour"]', { hidden: true, timeout: 5000 });
      check('skip closes the tour', true);
      const seen = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('benchbake-save-v1') ?? '{}')?.state?.tourSeen,
      );
      check('skip persisted the tourSeen flag in the local save', seen === true, String(seen));

      // Reload → continue → still no tour (flag survives).
      await page.reload({ waitUntil: 'networkidle0' });
      await clickButtonByText(page, 'Continue where you left off');
      await page.waitForSelector('input[type="range"]', { timeout: 15000 });
      await new Promise((r) => setTimeout(r, 600));
      check('flag survives reload: tour never re-shows', !(await tourOpen(page)));
      await assertNoHorizontalOverflow(page, 'Bakery');

      /* ================= 2. keyboard + aria-live ======================== */
      // Replay via the StartScreen affordance ("Show me around").
      await page.reload({ waitUntil: 'networkidle0' });
      await page.waitForSelector('[data-testid="start-tour"]', { timeout: 15000 });
      await page.click('[data-testid="start-tour"]');
      await page.waitForSelector('[data-testid="guided-tour"]', { timeout: 15000 });
      check('"Show me around" replays the tour', true);
      await focusOnCard(page);

      await page.keyboard.press('ArrowRight');
      check('ArrowRight → step 2', await liveBecomes(page, 'Step 2 of 7'));
      await page.keyboard.press('ArrowRight');
      check('ArrowRight → step 3 (Test Oven)', await liveBecomes(page, 'Step 3 of 7'));
      check(
        'step change announced with step number + title (aria-live)',
        (await liveText(page)).startsWith('Step 3 of 7. The Test Oven'),
        await liveText(page),
      );
      await page.waitForFunction(
        () => document.querySelector('[data-tour="test-window"]') !== null,
        { timeout: 5000 },
      );
      check('tour navigated to the REAL Test Oven scene', true);
      await focusOnCard(page);
      await page.keyboard.press('ArrowLeft');
      check('ArrowLeft → back to step 2', await liveBecomes(page, 'Step 2 of 7'));
      await focusOnCard(page);
      await page.keyboard.press('ArrowRight');
      await liveBecomes(page, 'Step 3 of 7');
      await focusOnCard(page);
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-testid="guided-tour"]', { hidden: true, timeout: 5000 });
      check('Esc skips from any step', true);

      /* ================= 3. full walk → done → never re-shows =========== */
      await page.reload({ waitUntil: 'networkidle0' });
      await page.click('[data-testid="start-tour"]');
      await page.waitForSelector('[data-testid="guided-tour"]', { timeout: 15000 });
      for (let i = 0; i < 6; i++) await clickTestId(page, "tour-next");
      check('Next ×6 reaches the final step', await liveBecomes(page, 'Step 7 of 7'));
      await assertNoHorizontalOverflow(page, 'tour final step (375px)');
      await clickTestId(page, "tour-next");
      await page.waitForSelector('[data-testid="guided-tour"]', { hidden: true, timeout: 5000 });
      check('Done closes the tour', true);
      await page.reload({ waitUntil: 'networkidle0' });
      await clickButtonByText(page, 'Continue where you left off');
      await page.waitForSelector('input[type="range"]', { timeout: 15000 });
      await new Promise((r) => setTimeout(r, 600));
      check('completed tour never re-shows after reload', !(await tourOpen(page)));

      /* ================= 5. read-aloud (stubbed speech) ================== */
      // Off by default.
      let pressed = await page.$eval('[data-testid="read-aloud-toggle"]', (el) =>
        el.getAttribute('aria-pressed'),
      );
      check('read-aloud off by default', pressed === 'false', String(pressed));
      await minSize(page, '[data-testid="read-aloud-toggle"]', 'read-aloud toggle');
      // Toggle ON → speaks the current scene.
      await page.click('[data-testid="read-aloud-toggle"]');
      await new Promise((r) => setTimeout(r, 400));
      let calls = await speech(page);
      check('toggling ON speaks the current scene', calls.speak.length > 0, JSON.stringify(calls.speak));
      check(
        'spoken text is the Bakery scene',
        calls.speak.join(' ').includes('Bakery'),
        calls.speak.join(' | ').slice(0, 120),
      );
      pressed = await page.$eval('[data-testid="read-aloud-toggle"]', (el) => el.getAttribute('aria-pressed'));
      check('aria-pressed flips to true', pressed === 'true');
      // Navigation while ON: cancel + speak the new scene. (The top tab is
      // "Ovens"; it lands on the Test Oven sub-scene by default. The Test
      // Oven has fixed settings — no sliders — so wait for its window.)
      await clickButtonByText(page, 'Ovens');
      await page.waitForSelector('[data-tour="test-window"]', { timeout: 15000 });
      await new Promise((r) => setTimeout(r, 400));
      calls = await speech(page);
      check('navigation cancels the current speech', calls.cancel >= 1, String(calls.cancel));
      check(
        'navigation speaks the new scene',
        calls.speak.some((t) => t.includes('Test Oven')),
        calls.speak.join(' | ').slice(0, 160),
      );
      // Persisted ON, but NEVER autoplayed on load. (Continue lands on the
      // last active scene — Test Oven here — so wait for the TopBar toggle,
      // not for the Bakery's mixer sliders.)
      await page.reload({ waitUntil: 'networkidle0' });
      await clickButtonByText(page, 'Continue where you left off');
      await page.waitForSelector('[data-testid="read-aloud-toggle"]', { timeout: 15000 });
      await new Promise((r) => setTimeout(r, 700));
      calls = await speech(page);
      pressed = await page.$eval('[data-testid="read-aloud-toggle"]', (el) => el.getAttribute('aria-pressed'));
      check('persisted: aria-pressed true after reload', pressed === 'true', String(pressed));
      check('NEVER autoplays on load', calls.speak.length === 0, JSON.stringify(calls.speak));
      // The next user navigation speaks again (continue lands on the Bakery,
      // so navigate to an oven — a real scope change).
      await clickButtonByText(page, 'Ovens');
      await new Promise((r) => setTimeout(r, 400));
      calls = await speech(page);
      check('speaks after the first user navigation post-reload', calls.speak.some((t) => t.includes('Test Oven')));
      // Toggle OFF → cancels, stays off.
      await page.click('[data-testid="read-aloud-toggle"]');
      await new Promise((r) => setTimeout(r, 300));
      calls = await speech(page);
      pressed = await page.$eval('[data-testid="read-aloud-toggle"]', (el) => el.getAttribute('aria-pressed'));
      check('toggle OFF cancels speech', calls.cancel >= 2, String(calls.cancel));
      check('toggle OFF flips aria-pressed', pressed === 'false');
      await page.close();
    }

    /* ================= 4. ?tour=off: deterministically silent =========== */
    {
      // Fresh context = clean storage (the default context carries section
      // 1–3's save, which would trip the two-step "really start over?").
      const ctx = await browser.createBrowserContext();
      const page = await ctx.newPage();
      page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      await page.goto(`${server.url}?turbo=${TURBO}&tour=off`, { waitUntil: 'networkidle0' });
      await clickButtonByText(page, 'Start a new campaign');
      await page.waitForSelector('input[type="range"]', { timeout: 15000 });
      await new Promise((r) => setTimeout(r, 800));
      check('?tour=off: tour never appears', !(await tourOpen(page)));
      // The harness scenarios (fresh pages) are unaffected end to end.
      await assertNoHorizontalOverflow(page, 'Bakery with ?tour=off');
      // Scene sweep at 375px: every kitchen scene + the map. ("Ovens" is a
      // grouped tab — it lands on the Test Oven sub-scene.)
      for (const tab of ['Ovens', 'Service Oven', 'Competition Kitchen', 'Tasting Map', 'Bakery']) {
        await clickButtonByText(page, tab);
        await new Promise((r) => setTimeout(r, 350));
        await assertNoHorizontalOverflow(page, tab === 'Ovens' ? 'Test Oven (via Ovens tab)' : tab);
      }
      await page.close();
    }

    summary.checks = checks.length;
    summary.failed = checks.filter((c) => !c.ok).length;
    summary.results = checks.map((c) => `${c.ok ? 'ok' : 'FAIL'}  ${c.name}${c.ok ? '' : ` — ${c.detail}`}`);
    summary.ok = errors.length === 0;
  } catch (err) {
    summary.ok = false;
    summary.error = String(err && err.message ? err.message : err);
    // Dump where every open page actually was — makes timeout failures
    // diagnosable without a rerun.
    try {
      if (browser) {
        for (const pg of await browser.pages()) {
          const url = pg.url();
          if (url === 'about:blank') continue;
          summary[`failedAt:${url.slice(-40)}`] = await pg.evaluate(() => ({
            body: document.body.innerText.slice(0, 240).replace(/\n/g, ' | '),
            tourOpen: !!document.querySelector('[data-testid="guided-tour"]'),
            save: localStorage.getItem('benchbake-save-v1')?.slice(0, 160) ?? null,
          }));
        }
      }
    } catch { /* dump best-effort */ }
  } finally {
    summary.consoleErrors = errors;
    if (browser) await browser.close();
    if (server) killTree(server.child);
  }

  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.ok ? 0 : 1);
}

main();
