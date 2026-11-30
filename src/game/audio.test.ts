/**
 * M11 tests — the audio module contract (docs/audio-design.md §3):
 * unlock gating (nothing before first interaction), sound OFF by default,
 * lazy loading (fetch on first cue only, cached), gains as constants,
 * ambient crossfades + idempotence, mute driving the master gain.
 *
 * The Web Audio API is mocked: a FakeAudioContext records every created
 * source/gain and every decode; fetch is stubbed and records URLs.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AMBIENT_GAIN,
  CUE_GAINS,
  CROSSFADE_SECONDS,
  playCue,
  resetAudioStateForTests,
  setAmbient,
  setMuted,
  unlock,
  type Cue,
} from './audio';

/* ------------------------------------------------------------- fake WebAudio */

class FakeParam {
  value = 0;
  ramps: Array<{ value: number; at: number; tc: number }> = [];
  setTargetAtTime(value: number, at: number, tc: number) {
    this.ramps.push({ value, at, tc });
    this.value = value;
  }
}

class FakeNode {
  connections: FakeNode[] = [];
  connect(dest: FakeNode) {
    this.connections.push(dest);
    return dest;
  }
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  loop = false;
  started = 0;
  stopped = 0;
  start() {
    this.started += 1;
  }
  stop() {
    this.stopped += 1;
  }
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeAudioContext {
  currentTime = 0;
  state = 'suspended';
  destination = new FakeNode();
  sources: FakeSource[] = [];
  gains: FakeGain[] = [];
  resumeCalls = 0;
  decoded = 0;
  resume() {
    this.resumeCalls += 1;
    this.state = 'running';
    return Promise.resolve();
  }
  createBufferSource() {
    const s = new FakeSource();
    this.sources.push(s);
    return s;
  }
  createGain() {
    const g = new FakeGain();
    this.gains.push(g);
    return g;
  }
  decodeAudioData(_raw: ArrayBuffer) {
    this.decoded += 1;
    return Promise.resolve({ fakeBuffer: true });
  }
}

/* ------------------------------------------------------------------- helpers */

let ctxInstance: FakeAudioContext;
const fetchedUrls: string[] = [];

/** Flush all pending microtasks (the lazy load + play promise chain). */
async function flush() {
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));
}

beforeEach(() => {
  resetAudioStateForTests();
  ctxInstance = new FakeAudioContext();
  vi.stubGlobal('AudioContext', function () {
    return ctxInstance;
  } as unknown as typeof AudioContext);
  fetchedUrls.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      fetchedUrls.push(String(url));
      return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(16) };
    }),
  );
});

afterEach(() => {
  resetAudioStateForTests();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const ALL_CUES = Object.keys(CUE_GAINS) as Cue[];

/* --------------------------------------------------------------------- tests */

describe('audio: autoplay gate (nothing before first interaction)', () => {
  it('drops cues and ambient before unlock() — no fetch, no AudioContext nodes', async () => {
    playCue('ui-click');
    setAmbient('bakery');
    await flush();
    expect(fetchedUrls).toEqual([]);
    expect(ctxInstance.sources).toEqual([]);
    // unlock() itself must not have happened implicitly: the context exists
    // only because the fake constructor is stubbed — the module must not have
    // constructed it before unlock.
    expect(ctxInstance.resumeCalls).toBe(0);
  });

  it('unlock() creates + resumes the context exactly once (idempotent)', () => {
    unlock();
    unlock();
    expect(ctxInstance.resumeCalls).toBe(1);
    expect(ctxInstance.state).toBe('running');
  });

  it('a mood requested before unlock starts on unlock — but only when sound is on', async () => {
    setAmbient('bakery');
    await flush();
    expect(fetchedUrls).toEqual([]); // still lazy: nothing fetched pre-unlock
    unlock(); // still muted (default) → no ambient fetch
    await flush();
    expect(fetchedUrls).toEqual([]);
    setMuted(false); // unmuting starts the desired mood
    await flush();
    expect(fetchedUrls.some((u) => u.includes('audio/music.wav'))).toBe(true);
    const loop = ctxInstance.sources.find((s) => s.loop);
    expect(loop).toBeTruthy();
    expect(loop!.started).toBe(1);
  });

  it('setAmbient after unlock but while MUTED does not fetch or start the loop (regression: reviewer finding 2)', async () => {
    unlock(); // unlocked but still muted (default)
    setAmbient('bakery');
    await flush();
    expect(fetchedUrls).toEqual([]);
    expect(ctxInstance.sources).toEqual([]);
    // unmuting starts the recorded mood
    setMuted(false);
    await flush();
    expect(fetchedUrls.some((u) => u.includes('audio/music.wav'))).toBe(true);
    expect(ctxInstance.sources.filter((s) => s.loop)).toHaveLength(1);
  });

  it('mood changed while muted with a running (silent) loop: unmute does NOT restart the single shared track', async () => {
    unlock();
    setMuted(false);
    setAmbient('bakery');
    await flush();
    setMuted(true); // mute: loop keeps running silently
    setAmbient('tense'); // mood changes while muted → no fetch yet
    await flush();
    expect(fetchedUrls.some((u) => u.includes('music.wav') && u.includes('tense'))).toBe(false);
    setMuted(false); // unmute → same file, so no restart needed
    await flush();
    const loops = ctxInstance.sources.filter((s) => s.loop);
    expect(loops.length).toBe(1); // one track, not restarted on mood change
    expect(fetchedUrls.filter((u) => u.includes('audio/music.wav'))).toHaveLength(1);
  });

  it('decodes via the CALLBACK form when the promise form is unavailable (older WebKit)', async () => {
    // Callback-only decodeAudioData: returns undefined, invokes the success cb.
    ctxInstance.decodeAudioData = ((_raw: ArrayBuffer, ok?: (b: unknown) => void) => {
      setTimeout(() => ok?.({ fakeBuffer: true }), 0);
      return undefined;
    }) as unknown as FakeAudioContext['decodeAudioData'];
    unlock();
    setMuted(false);
    playCue('ui-click');
    await flush();
    await flush();
    expect(ctxInstance.sources.filter((s) => !s.loop)).toHaveLength(1); // still played
  });

  it('degrades to a silent no-op when AudioContext is unavailable', async () => {
    vi.stubGlobal('AudioContext', undefined);
    unlock();
    setMuted(false);
    playCue('ui-click');
    setAmbient('bakery');
    await flush();
    expect(fetchedUrls).toEqual([]); // no context → nothing is ever fetched
  });
});

describe('audio: sound OFF by default + mute', () => {
  it('starts muted: even unlocked, cues are dropped while muted', async () => {
    unlock();
    playCue('ui-click'); // muted by default → dropped
    await flush();
    expect(fetchedUrls).toEqual([]);
    expect(ctxInstance.sources).toEqual([]);
  });

  it('setMuted(false) opens the master gain; setMuted(true) ramps it to 0', () => {
    unlock();
    const masterGain = ctxInstance.gains[0].gain; // first gain node = master
    expect(masterGain.value).toBe(0); // muted default
    setMuted(false);
    expect(masterGain.ramps.at(-1)?.value).toBe(1);
    setMuted(true);
    expect(masterGain.ramps.at(-1)?.value).toBe(0);
  });

  it('a cue requested while unmuted but muted mid-flight is dropped at play time', async () => {
    unlock();
    setMuted(false);
    playCue('ui-click');
    setMuted(true); // muted before the lazy fetch resolves
    await flush();
    expect(ctxInstance.sources).toEqual([]);
  });
});

describe('audio: lazy loading + gains', () => {
  it('fetches a cue file on first use only (cached afterwards) and plays it once per call', async () => {
    unlock();
    setMuted(false);
    playCue('ui-click');
    playCue('ui-click');
    await flush();
    playCue('ui-click');
    await flush();
    const clickFetches = fetchedUrls.filter((u) => u.includes('audio/ui-click.wav'));
    expect(clickFetches).toHaveLength(1); // lazy + cached
    expect(clickFetches[0]).toMatch(/audio\/ui-click\.wav$/);
    const sfxSources = ctxInstance.sources.filter((s) => !s.loop);
    expect(sfxSources).toHaveLength(3); // one source per playCue call
    for (const s of sfxSources) expect(s.started).toBe(1);
    // gain node per cue carries the constant from CUE_GAINS
    const cueGain = ctxInstance.gains[1]; // [0] = master
    expect(cueGain.gain.value).toBe(CUE_GAINS['ui-click']);
  });

  it('CUE_GAINS covers every cue with a sane soft gain, and every asset file exists in public/audio', () => {
    expect(ALL_CUES.length).toBe(22);
    for (const cue of ALL_CUES) {
      expect(CUE_GAINS[cue]).toBeGreaterThan(0);
      expect(CUE_GAINS[cue]).toBeLessThanOrEqual(1);
    }
    // import.meta.glob lists public/audio without node types (vite/client).
    const files = new Set(
      Object.keys(import.meta.glob('../../public/audio/*.wav')).map((p) => p.split('/').pop()!),
    );
    for (const cue of ALL_CUES) expect(files.has(`${cue}.wav`)).toBe(true);
    // M11 follow-up: the 3 ambient pads were replaced by one licensed track.
    expect(files.has('music.wav')).toBe(true);
    expect(files.has('ambient-bakery.wav')).toBe(false);
    expect(files.size).toBe(23); // 22 synthesized SFX + music.wav
    // The credit/license file ships next to the track.
    const others = Object.keys(import.meta.glob('../../public/audio/*.txt')).map((p) => p.split('/').pop()!);
    expect(others).toContain('MUSIC-CREDIT.txt');
  });
});

describe('audio: ambient moods + crossfade', () => {
  it('setAmbient is idempotent — the same mood twice does not restart the loop', async () => {
    unlock();
    setMuted(false);
    setAmbient('bakery');
    await flush();
    setAmbient('bakery');
    await flush();
    const loops = ctxInstance.sources.filter((s) => s.loop);
    expect(loops).toHaveLength(1);
    expect(fetchedUrls.filter((u) => u.includes('music.wav'))).toHaveLength(1);
  });

  it('mood changes resolve to the SAME track file → no restart, no second fetch (M11 music swap)', async () => {
    // All moods map to music.wav now, so bakery → tense is a no-op at file level.
    unlock();
    setMuted(false);
    setAmbient('bakery');
    await flush();
    setAmbient('tense');
    await flush();
    setAmbient('final');
    await flush();
    const loops = ctxInstance.sources.filter((s) => s.loop);
    expect(loops).toHaveLength(1);
    expect(fetchedUrls.filter((u) => u.includes('audio/music.wav'))).toHaveLength(1);
    // The loop's gain still ramps in to AMBIENT_GAIN exactly once.
    const ambientGains = ctxInstance.gains.slice(1).map((g) => g.gain);
    expect(ambientGains.some((p) => p.ramps.some((r) => r.value === AMBIENT_GAIN))).toBe(true);
  });

  it('setAmbient(null) fades the loop out and stops it', async () => {
    vi.useFakeTimers();
    unlock();
    setMuted(false);
    setAmbient('final');
    await vi.advanceTimersByTimeAsync(0);
    const loop = ctxInstance.sources.find((s) => s.loop)!;
    setAmbient(null);
    await vi.advanceTimersByTimeAsync(CROSSFADE_SECONDS * 1000 + 200);
    expect(loop.stopped).toBe(1);
  });
});
