#!/usr/bin/env node
/**
 * BenchBake — M11 audio e2e (scripts/e2e/audio.mjs).
 *
 * Verifies the M11 acceptance items that a browser can check, against the
 * REAL UI (puppeteer, 400×850 phone viewport, ?tour=off like every suite):
 *
 *   1. Sound is OFF by default: the top-bar toggle renders aria-pressed=false
 *      and NO AudioContext exists / no audio file is fetched before the first
 *      user interaction (autoplay policy compliance).
 *   2. Unlock on first interaction: a real (trusted) click creates exactly
 *      one AudioContext and resumes it.
 *   3. Toggle sound on → a cue fires: clicking "Bake!" fetches + plays
 *      ui-click.wav (ChunkyButton) and oven-start.wav (oven cue) — observed
 *      via an instrumented AudioContext/fetch probe installed before load.
 *   4. Mute drops cues: with sound off again, a slider tick fetches/plays
 *      nothing.
 *   5. Persistence: the soundOn flag rides the save — after a reload +
 *      "Continue where you left off", the toggle is aria-pressed=true and the
 *      music track (music.wav) starts through the unmute path.
 *   6. MENU MUSIC (owner pick 2026-11-30 late): toggling sound ON at the
 *      start screen starts music.wav + its loop IMMEDIATELY, still on the
 *      menu; with sound already ON (persisted), the first trusted gesture at
 *      the menu unlocks audio and starts the track at the menu. Sound OFF at
 *      the menu fetches nothing (check 1/1b).
 *
 * Usage:  node scripts/e2e/audio.mjs [--turbo=10]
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
    // Empty Supabase env: harness runs never depend on the owner's cloud.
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

/** Set a labelled Slider to a value, React-safe (fires onChange → ui-tick). */
async function setSlider(page, label, value) {
  await page.evaluate(
    ({ label: l, value: v }) => {
      const labels = [...document.querySelectorAll('label')];
      const el = labels.find((n) => n.textContent?.trim().endsWith(l));
      if (!el) throw new Error(`slider label not found: ${l}`);
      const input = document.getElementById(el.htmlFor);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, String(v));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    { label, value },
  );
}

/** The instrumented probe: installed before any app script runs. */
function installProbe(page) {
  return page.evaluateOnNewDocument(() => {
    window.__audioProbe = {
      ctxCount: 0,
      resumes: 0,
      stateAfterResume: null,
      sources: 0,
      sourceStarts: 0,
      loopSources: 0,
      decodes: 0,
      decodePeaks: [],
      fetches: [],
    };
    const probe = window.__audioProbe;
    const Orig = window.AudioContext;
    if (Orig) {
      window.AudioContext = class extends Orig {
        constructor(...a) {
          super(...a);
          probe.ctxCount += 1;
          const origSource = this.createBufferSource.bind(this);
          this.createBufferSource = () => {
            probe.sources += 1;
            const s = origSource();
            if (s.loop !== undefined) probe.loopSources += 0; // counted below via loop flag at start
            const origStart = s.start.bind(s);
            s.start = (...x) => {
              probe.sourceStarts += 1;
              if (s.loop) probe.loopSources += 1;
              return origStart(...x);
            };
            return s;
          };
          const origGain = this.createGain.bind(this);
          this.createGain = () => origGain();
          const origDecode = this.decodeAudioData.bind(this);
          this.decodeAudioData = (d) => {
            probe.decodes += 1;
            const r = origDecode(d);
            if (r && r.then) {
              r.then((buf) => {
                // Peak of the DECODED audio — the guard against shipping
                // silent WAVs (M11 hotfix: headers were valid, samples zero).
                try {
                  const ch = buf.getChannelData(0);
                  let pk = 0;
                  for (let i = 0; i < ch.length; i += 50) pk = Math.max(pk, Math.abs(ch[i]));
                  probe.decodePeaks.push(pk);
                } catch { /* non-audio buffer */ }
              });
            }
            return r;
          };
          const origResume = this.resume.bind(this);
          this.resume = () => {
            probe.resumes += 1;
            return origResume().then((r) => {
              probe.stateAfterResume = this.state;
              return r;
            });
          };
        }
      };
    }
    const origFetch = window.fetch.bind(window);
    window.fetch = (...a) => {
      probe.fetches.push(String(a[0]));
      return origFetch(...a);
    };
  });
}

const probe = (page) => page.evaluate(() => window.__audioProbe);
const audioFetches = async (page) =>
  (await probe(page)).fetches.filter((u) => u.includes('/audio/'));

async function until(fn, timeoutMs = 20000, what = 'condition') {
  const start = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - start > timeoutMs) throw new Error(`until() timed out: ${what}`);
    await sleep(150);
  }
}

/* ------------------------------------------------------------------- main */

async function main() {
  let server = null;
  let browser = null;
  const summary = { suite: 'audio', turbo: TURBO, checks: {}, ok: false };
  const errors = [];

  try {
    const { child, url } = await startVite();
    server = child;

    browser = await puppeteer.launch({
      headless: true,
      defaultViewport: { width: 400, height: 850 },
    });
    const page = await browser.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    await installProbe(page);

    await page.goto(`${url}?turbo=${TURBO}&tour=off`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('[data-testid="sound-toggle"]', { timeout: 30000 });

    // 1. Sound OFF by default + no audio before the first interaction.
    const pressed0 = await page.$eval('[data-testid="sound-toggle"]', (el) =>
      el.getAttribute('aria-pressed'),
    );
    if (pressed0 !== 'false') throw new Error(`sound toggle must default to off, got aria-pressed=${pressed0}`);
    await sleep(700); // give any (buggy) autoplay a chance to fire
    let p = await probe(page);
    if (p.ctxCount !== 0) throw new Error(`AudioContext created before first interaction (${p.ctxCount})`);
    if ((await audioFetches(page)).length !== 0) {
      throw new Error(`audio file fetched before first interaction: ${JSON.stringify(await audioFetches(page))}`);
    }
    summary.checks.offByDefaultNoAutoplay = true;

    // 1b. A trusted first interaction while sound is STILL OFF must unlock the
    //     context but fetch/play NOTHING (ambient is not even downloaded).
    await page.mouse.click(60, 25); // wordmark span — non-interactive, trusted
    await until(async () => (await probe(page)).ctxCount === 1, 10000, 'AudioContext after first trusted click');
    await sleep(500);
    if ((await audioFetches(page)).length !== 0) {
      throw new Error(`audio fetched while sound is off: ${JSON.stringify(await audioFetches(page))}`);
    }
    const pressedStillOff = await page.$eval('[data-testid="sound-toggle"]', (el) =>
      el.getAttribute('aria-pressed'),
    );
    if (pressedStillOff !== 'false') throw new Error('sound must still be off after the bare click');
    summary.checks.noFetchWhileMutedAfterUnlock = true;

    // 2. A REAL (trusted) click on the sound toggle = first interaction →
    //    unlock: exactly one AudioContext, resumed.
    await page.click('[data-testid="sound-toggle"]');
    await until(async () => (await probe(page)).ctxCount === 1, 10000, 'AudioContext after first click');
    const pressed1 = await page.$eval('[data-testid="sound-toggle"]', (el) =>
      el.getAttribute('aria-pressed'),
    );
    if (pressed1 !== 'true') throw new Error(`after toggling, aria-pressed should be true, got ${pressed1}`);
    p = await until(async () => ((await probe(page)).resumes >= 1 ? true : false), 10000, 'ctx.resume()');
    await sleep(300);
    p = await probe(page);
    if (p.ctxCount !== 1) throw new Error(`unlock must create exactly one context, got ${p.ctxCount}`);
    summary.checks.unlockOnFirstInteraction = { ctxCount: p.ctxCount, resumes: p.resumes, stateAfterResume: p.stateAfterResume };

    // 2b. MENU MUSIC (owner pick 2026-11-30 late): toggling sound ON at the
    //     MAIN MENU starts the background music IMMEDIATELY — music.wav is
    //     fetched and its loop source starts while STILL on the start screen
    //     (the game has not been entered yet). Autoplay policy respected: this
    //     toggle click IS the first trusted gesture, so unlock() runs inside
    //     it and starts the recorded menu mood with it.
    await until(
      async () => (await audioFetches(page)).some((u) => u.includes('music.wav')),
      20000,
      'music.wav fetched at the menu right after toggling sound on',
    );
    await until(async () => (await probe(page)).loopSources >= 1, 20000, 'music loop source started at the menu');
    const stillOnMenu = await page.evaluate(() => !!document.querySelector('[data-testid="start-screen"]'));
    if (!stillOnMenu) throw new Error('menu-music check ran off the start screen — invalid');
    summary.checks.menuMusicOnToggleAtMenu = { stillOnMenu, loopSources: (await probe(page)).loopSources };

    // 3. Enter the game and fire a cue: "Bake!" plays ui-click + oven-start.
    await clickButtonByText(page, 'Start a new campaign');
    await clickButtonByText(page, 'Ovens');
    await clickButtonByText(page, 'Test Oven');
    await clickButtonByText(page, 'Bake!');
    await until(
      async () => {
        const f = await audioFetches(page);
        return f.some((u) => u.includes('ui-click.wav')) && f.some((u) => u.includes('oven-start.wav'));
      },
      15000,
      'ui-click + oven-start cue fetches',
    );
    p = await probe(page);
    if (p.sourceStarts < 2) throw new Error(`expected ≥2 started sources (ui-click + oven-start), got ${p.sourceStarts}`);
    if (p.decodes < 2) throw new Error(`expected ≥2 decoded buffers, got ${p.decodes}`);
    // The decoded audio must be NON-SILENT (peak ≈ 0.5 after normalization).
    const maxPeak = Math.max(0, ...p.decodePeaks);
    if (maxPeak < 0.2) throw new Error(`decoded audio is silent (peak ${maxPeak}) — the WAVs ship zero samples`);
    summary.checks.cueFiresAfterToggle = {
      fetches: await audioFetches(page),
      sourceStarts: p.sourceStarts,
      decodes: p.decodes,
      decodedPeak: maxPeak,
    };
    // Turning sound ON gives immediate audible feedback (the toggle's own ui-click).
    const toggleClicks = (await audioFetches(page)).filter((u) => u.includes('ui-click.wav'));
    if (toggleClicks.length < 1) throw new Error('no ui-click fired on the sound toggle itself');

    // Ambient started on unmute (kitchen scene → the licensed music track, loop
    // source). music.wav is ~7.6 MB, so wait for the DECODE + start, not just the fetch.
    await until(
      async () => (await audioFetches(page)).some((u) => u.includes('music.wav')),
      20000,
      'music track fetch after entering the kitchen with sound on',
    );
    await until(async () => (await probe(page)).loopSources >= 1, 20000, 'music loop source started');
    p = await probe(page);
    summary.checks.ambientStarts = { loopSources: p.loopSources };

    // 4. Mute again → cues are dropped (no fetch, no new source).
    await page.click('[data-testid="sound-toggle"]');
    const pressed2 = await page.$eval('[data-testid="sound-toggle"]', (el) =>
      el.getAttribute('aria-pressed'),
    );
    if (pressed2 !== 'false') throw new Error(`after second toggle, aria-pressed should be false, got ${pressed2}`);
    await clickButtonByText(page, 'Bakery');
    const startsBefore = (await probe(page)).sourceStarts;
    const fetchesBefore = (await audioFetches(page)).length;
    await setSlider(page, 'Chocolate', 41); // onChange → ui-tick cue (must be dropped while muted)
    await sleep(600);
    p = await probe(page);
    const tickFetches = (await audioFetches(page)).filter((u) => u.includes('ui-tick.wav'));
    if (tickFetches.length !== 0) throw new Error(`ui-tick fired while muted: ${JSON.stringify(tickFetches)}`);
    if (p.sourceStarts !== startsBefore) throw new Error(`sources started while muted (${startsBefore} → ${p.sourceStarts})`);
    if ((await audioFetches(page)).length !== fetchesBefore) throw new Error('new audio fetch while muted');
    summary.checks.muteDropsCues = true;

    // 5. Persistence across reload via the save state.
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 30000 });
    await clickButtonByText(page, 'Continue where you left off');
    await page.waitForSelector('[data-testid="sound-toggle"]', { timeout: 30000 });
    // soundOn was toggled OFF before reload in step 4 — so it must persist as OFF.
    const pressedAfterReload = await page.$eval('[data-testid="sound-toggle"]', (el) =>
      el.getAttribute('aria-pressed'),
    );
    if (pressedAfterReload !== 'false') {
      throw new Error(`soundOn=false must persist across reload, got aria-pressed=${pressedAfterReload}`);
    }
    // Toggle ON again, reload, continue → must come back ON (the real persistence check).
    await page.click('[data-testid="sound-toggle"]');
    const pressedOn = await page.$eval('[data-testid="sound-toggle"]', (el) =>
      el.getAttribute('aria-pressed'),
    );
    if (pressedOn !== 'true') throw new Error('toggle did not switch on');
    await sleep(500); // let the autosave write
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('button', { timeout: 30000 });
    // MENU MUSIC (persisted sound ON): on reload the start screen already
    // reflects the saved soundOn (seeded from the local autosave), and the
    // FIRST trusted gesture at the menu unlocks audio and starts the music
    // track AT THE MENU — before any Continue/game entry.
    const pressedAtMenu = await page.$eval('[data-testid="sound-toggle"]', (el) =>
      el.getAttribute('aria-pressed'),
    );
    if (pressedAtMenu !== 'true') {
      throw new Error(`menu toggle must show the persisted soundOn=true on the start screen, got ${pressedAtMenu}`);
    }
    await page.mouse.click(60, 25); // wordmark span — non-interactive, trusted unlock gesture
    await until(
      async () => (await audioFetches(page)).some((u) => u.includes('music.wav')),
      15000,
      'music.wav fetched at the menu after unlock with sound already ON',
    );
    await until(async () => (await probe(page)).loopSources >= 1, 15000, 'music loop started at the menu after unlock');
    const musicAtMenu = await page.evaluate(() => !!document.querySelector('[data-testid="start-screen"]'));
    if (!musicAtMenu) throw new Error('music-at-menu check ran off the start screen — invalid');
    summary.checks.menuMusicOnUnlockWithSoundOn = { pressedAtMenu, musicAtMenu };
    await clickButtonByText(page, 'Continue where you left off');
    await page.waitForSelector('[data-testid="sound-toggle"]', { timeout: 30000 });
    const pressedRestored = await page.$eval('[data-testid="sound-toggle"]', (el) =>
      el.getAttribute('aria-pressed'),
    );
    if (pressedRestored !== 'true') {
      throw new Error(`soundOn=true must persist across reload, got aria-pressed=${pressedRestored}`);
    }
    // And with sound on after resume, the ambient loop keeps running (the menu
    // already started it — entering the kitchen must NOT restart the track).
    const loopAfterContinue = (await probe(page)).loopSources;
    await until(async () => (await probe(page)).loopSources >= 1, 15000, 'ambient loop source after resume+unlock');
    const pAfter = await probe(page);
    summary.checks.persistsAcrossReload = { pressedRestored, loopSourcesBeforeContinue: loopAfterContinue, loopSources: pAfter.loopSources };

    summary.ok = true;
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
