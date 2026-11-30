/**
 * BenchBake — audio & SFX module (M11 wiring).
 *
 * One thin module implementing the contract in docs/audio-design.md §3:
 * scenes and components only request NAMED CUES — no scene ever constructs
 * an AudioContext, a buffer or a gain node. All gains live in the tables
 * below (docs/audio-design.md §2). Assets in public/audio/: 22 SFX WAVs
 * synthesized in-repo by scripts/audio-gen.cjs, plus ONE owner-provided
 * licensed music track (music.wav — see MUSIC-CREDIT.txt) as the ambient
 * background music (M11 follow-up swap, 2026-11-30).
 *
 * Rules enforced here (docs/audio-design.md §1/§3, STYLE.md §8):
 *   - NOTHING plays before the first user interaction: `unlock()` is called
 *     by the shell on the first pointerdown/keydown; before that, every
 *     playCue/setAmbient call is silently dropped (browser autoplay policy).
 *   - Sound is OFF by default: the module starts muted and the shell drives
 *     setMuted() from the persisted `soundOn` save flag (STYLE.md §8 overrides
 *     the M11 spec's "sound on" option).
 *   - Lazy loading: a WAV is fetched + decoded on its FIRST cue request only,
 *     never on page load (first paint costs 0 audio bytes).
 *   - Ambient crossfades ≈1 s between moods; setAmbient is idempotent.
 *
 * No new dependencies — Web Audio API only. Degrades to a silent no-op where
 * AudioContext is unavailable (module state still tracks muted/unlocked so
 * the logic stays testable with a mocked AudioContext).
 */

/* ============================================================================
 * PUBLIC CONTRACT (docs/audio-design.md §3)
 * ========================================================================== */

/** Every named SFX cue. The file is public/audio/<cue>.wav. */
export type Cue =
  | 'ui-tick'
  | 'ui-click'
  | 'oven-start'
  | 'oven-ding'
  | 'oven-door'
  | 'tray-land'
  | 'timer-warning'
  | 'times-up'
  | 'jury-reveal'
  | 'jury-score'
  | 'win'
  | 'loss'
  | 'insight-champion'
  | 'insight-gambler'
  | 'insight-crowded'
  | 'card-sent'
  | 'map-arrives'
  | 'drift-found'
  | 'drift-miss'
  | 'rule-unlock'
  | 'certify'
  | 'grand-final';

/** Ambient mood layers; null fades the loop out. */
export type AmbientMood = 'bakery' | 'tense' | 'final' | null;

/* ============================================================================
 * GAINS AS CONSTANTS (docs/audio-design.md §2 — the only place gains live)
 * ========================================================================== */

/** Per-cue gain multipliers (relative to the ≈ −6 dBFS peak-normalized files). */
export const CUE_GAINS: Record<Cue, number> = {
  'ui-tick': 0.35,
  'ui-click': 0.6,
  'oven-start': 0.7,
  'oven-ding': 0.8,
  'oven-door': 0.5,
  'tray-land': 0.6,
  'timer-warning': 0.65,
  'times-up': 0.7,
  'jury-reveal': 0.45,
  'jury-score': 0.6,
  win: 0.85,
  loss: 0.7,
  'insight-champion': 0.7,
  'insight-gambler': 0.7,
  'insight-crowded': 0.7,
  'card-sent': 0.5,
  'map-arrives': 0.55,
  'drift-found': 0.7,
  'drift-miss': 0.6,
  'rule-unlock': 0.6,
  certify: 0.8,
  'grand-final': 0.85,
};

/**
 * Ambient music per mood. M11 follow-up (owner request, 2026-11-30): the
 * three synthesized pads (ambient-bakery/tense/final) were REMOVED and the
 * ambient slot now plays ONE owner-provided, licensed track —
 * public/audio/music.wav ("Bakery Ragtime Stroll (Take 2)" by MentalReflection90,
 * Google Flow Music/Lyria, creator-granted royalty-free license for this game;
 * see MUSIC-CREDIT.txt + DECISIONS.md). Every mood maps to the same file, and
 * the idempotence checks below compare RESOLVED FILE NAMES, so a mood change
 * no longer restarts the music.
 */
const AMBIENT_FILES: Record<Exclude<AmbientMood, null>, string> = {
  bakery: 'music',
  tense: 'music',
  final: 'music',
};

/** Background music sits far under the SFX (docs §2: ≈ 0.15–0.25). */
export const AMBIENT_GAIN = 0.2;

/** Crossfade length between ambient moods (docs §3: ≈1 s). */
export const CROSSFADE_SECONDS = 1;

/**
 * When the round timer's `timer-warning` cue fires: the last 2 minutes of
 * the round budget (docs §2 "round timer enters last 2 min"). With the
 * owner's 02:30 budget that is secondsLeft ≤ 120; the shell fires it once
 * per round when the clock crosses the threshold.
 */
export const TIMER_WARNING_SECONDS = 120;

/* ============================================================================
 * MODULE STATE
 * ========================================================================== */

/** Minimal structural types so tests can mock the Web Audio API. */
interface AudioParamLike {
  value: number;
  setTargetAtTime: (value: number, startTime: number, timeConstant: number) => void;
}
interface AudioNodeLike {
  connect: (destination: AudioNodeLike) => AudioNodeLike;
  disconnect?: () => void;
}
interface AudioBufferSourceLike extends AudioNodeLike {
  buffer: unknown;
  loop: boolean;
  start: (when?: number) => void;
  stop: (when?: number) => void;
}
interface AudioContextLike {
  currentTime: number;
  state: string;
  resume: () => Promise<void>;
  createBufferSource: () => AudioBufferSourceLike;
  createGain: () => AudioNodeLike & { gain: AudioParamLike };
  decodeAudioData: (
    data: ArrayBuffer,
    successCallback?: (buffer: unknown) => void,
    errorCallback?: (error: unknown) => void,
  ) => Promise<unknown>;
  destination: AudioNodeLike;
}

let ctx: AudioContextLike | null = null;
let master: (AudioNodeLike & { gain: AudioParamLike }) | null = null;
let unlocked = false;
/** Sound is OFF by default (STYLE.md §8); the shell drives this from the save. */
let muted = true;
/** Desired ambient mood — recorded even before unlock so unlock() can start it. */
let currentMood: AmbientMood = null;
/** The running ambient loop (if any): its source + gain, for crossfades. */
let ambient: { mood: Exclude<AmbientMood, null>; source: AudioBufferSourceLike; gain: AudioNodeLike & { gain: AudioParamLike } } | null = null;
/** A loop whose buffer fetch is still in flight — guards against duplicate starts. */
let ambientStarting: Exclude<AmbientMood, null> | null = null;
/** Lazy buffer cache — promises, so concurrent first cues share one fetch. */
const buffers = new Map<string, Promise<unknown>>();

/* ============================================================================
 * INTERNALS
 * ========================================================================== */

/** The Vite base URL ("/BenchBake/") so the same build works on any host. */
function baseUrl(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return env?.BASE_URL ?? '/';
}

function audioUrl(name: string): string {
  return `${baseUrl()}audio/${name}.wav`;
}

/** The AudioContext constructor, read lazily so tests can stub it. */
function audioContextCtor(): (new () => AudioContextLike) | null {
  const g = globalThis as unknown as Record<string, unknown>;
  const ctor = (g.AudioContext ?? g.webkitAudioContext) as (new () => AudioContextLike) | undefined;
  return typeof ctor === 'function' ? ctor : null;
}

/**
 * Decode an ArrayBuffer, supporting BOTH decodeAudioData forms: the modern
 * promise form and the callback form (older WebKit/Safari return undefined
 * and only invoke the callbacks — M11 hotfix after the live report).
 */
function decodeAudioData(ctx: AudioContextLike, raw: ArrayBuffer): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const ok = (buf: unknown) => {
      if (!settled) {
        settled = true;
        resolve(buf);
      }
    };
    const fail = (err: unknown) => {
      if (!settled) {
        settled = true;
        reject(err instanceof Error ? err : new Error('audio: decodeAudioData failed'));
      }
    };
    let result: unknown;
    try {
      result = ctx.decodeAudioData(
        raw,
        ok as (buffer: unknown) => void,
        fail as (error: unknown) => void,
      );
    } catch (err) {
      fail(err);
      return;
    }
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      (result as Promise<unknown>).then(ok, fail);
    }
  });
}

/** Fetch + decode one WAV, cached by name (lazy: first request only). */
function loadBuffer(name: string): Promise<unknown> {
  const cached = buffers.get(name);
  if (cached) return cached;
  const pending = (async () => {
    const res = await fetch(audioUrl(name));
    if (!res.ok) throw new Error(`audio: failed to load ${audioUrl(name)} (${res.status})`);
    const raw = await res.arrayBuffer();
    if (!ctx) throw new Error('audio: no context');
    return decodeAudioData(ctx, raw);
  })();
  buffers.set(name, pending);
  // A failed load must not poison the cache forever — drop it so a retry can fetch again.
  pending.catch(() => {
    if (buffers.get(name) === pending) buffers.delete(name);
  });
  return pending;
}

/** Ramp a gain node (fake- and real-API friendly). */
function ramp(param: AudioParamLike, target: number, seconds: number): void {
  if (!ctx) return;
  param.setTargetAtTime(target, ctx.currentTime, Math.max(0.01, seconds / 3));
}

/* ============================================================================
 * PUBLIC API
 * ========================================================================== */

/**
 * Unlock audio on the first user interaction (pointerdown/keydown — the shell
 * attaches the listeners). Creates + resumes the AudioContext INSIDE the
 * gesture so the browser's autoplay policy is satisfied, then starts the
 * currently desired ambient mood (if any). Idempotent.
 */
export function unlock(): void {
  if (unlocked) return;
  unlocked = true;
  const Ctor = audioContextCtor();
  if (!Ctor) return; // no Web Audio: stay a silent no-op (state still tracked)
  ctx = new Ctor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(ctx.destination);
  void ctx.resume();
  // Start whatever ambient mood was requested before the unlock — but only
  // when sound is on (a muted player must not even fetch the loop file).
  if (currentMood !== null && !muted) void startAmbient(currentMood);
}

/**
 * Fire-and-forget SFX. Silently dropped before unlock() or while muted —
 * that is what makes phone autoplay safe. The file is lazy-loaded on first
 * use; the cue gain comes from CUE_GAINS (never per-scene).
 */
export function playCue(cue: Cue): void {
  if (!unlocked || muted || !ctx || !master) return;
  void loadBuffer(cue).then((buffer) => {
    // Re-check at play time: the player may have muted while the fetch was in flight.
    if (!unlocked || muted || !ctx || !master) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = false;
    const gain = ctx.createGain();
    gain.gain.value = CUE_GAINS[cue];
    source.connect(gain);
    gain.connect(master);
    source.start();
  }).catch(() => {
    // Missing/corrupt asset: silence is the cozy fallback, never a crash.
  });
}

/** Start (or crossfade to) an ambient mood; null fades out. Idempotent. */
export function setAmbient(mood: AmbientMood): void {
  currentMood = mood;
  // Remembered even before unlock / while muted — but while MUTED nothing is
  // fetched or started (a sound-off player must not even download the loop);
  // setMuted(false) / unlock() start the recorded mood when sound comes on.
  if (!unlocked || !ctx || muted) return;
  if (mood === null) {
    stopAmbient();
    return;
  }
  // Idempotent by RESOLVED FILE (all moods share one track now): same file = no restart.
  if (ambient && AMBIENT_FILES[ambient.mood] === AMBIENT_FILES[mood]) return;
  if (ambientStarting !== null && AMBIENT_FILES[ambientStarting] === AMBIENT_FILES[mood]) return;
  void startAmbient(mood);
}

/** Persisted mute flag (STYLE.md §8: off by default). Drives the master gain. */
export function setMuted(nextMuted: boolean): void {
  muted = nextMuted;
  if (master && ctx) ramp(master.gain, muted ? 0 : 1, 0.05);
  // Unmuting starts the desired ambient music if it isn't running (or already
  // starting) yet — it was never started while muted (see unlock()). If a loop
  // is running but for a STALE mood (the mood changed while muted), crossfade
  // to the current one.
  if (!muted && unlocked && currentMood !== null) {
    const file = AMBIENT_FILES[currentMood];
    const startingFile = ambientStarting !== null ? AMBIENT_FILES[ambientStarting] : null;
    if (startingFile !== file && (!ambient || AMBIENT_FILES[ambient.mood] !== file)) {
      void startAmbient(currentMood);
    }
  }
}

/* ============================================================================
 * AMBIENT INTERNALS
 * ========================================================================== */

async function startAmbient(mood: Exclude<AmbientMood, null>): Promise<void> {
  if (!ctx) return;
  ambientStarting = mood;
  const buffer = await loadBuffer(AMBIENT_FILES[mood]);
  ambientStarting = null;
  if (!ctx) return;
  // If a DIFFERENT file was requested while this fetch was in flight, this one
  // is stale (same-file mood changes are fine — all moods share one track).
  if (currentMood !== null && AMBIENT_FILES[currentMood] !== AMBIENT_FILES[mood]) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(gain);
  if (master) gain.connect(master);
  source.start();
  ramp(gain.gain, AMBIENT_GAIN, CROSSFADE_SECONDS); // crossfade IN
  const previous = ambient;
  ambient = { mood, source, gain };
  if (previous) {
    ramp(previous.gain.gain, 0, CROSSFADE_SECONDS); // crossfade OUT
    const old = previous.source;
    // Stop the old loop once its fade has finished (setTimeout is fine here:
    // it only schedules silence, it never gates gameplay).
    setTimeout(() => {
      try {
        old.stop();
      } catch {
        /* already stopped */
      }
    }, CROSSFADE_SECONDS * 1000 + 100);
  }
}

function stopAmbient(): void {
  const previous = ambient;
  ambient = null;
  if (!previous || !ctx) return;
  ramp(previous.gain.gain, 0, CROSSFADE_SECONDS);
  const old = previous.source;
  setTimeout(() => {
    try {
      old.stop();
    } catch {
      /* already stopped */
    }
  }, CROSSFADE_SECONDS * 1000 + 100);
}

/* ============================================================================
 * TEST HOOK
 * ========================================================================== */

/**
 * Reset all module state (context, buffers, flags, ambient). Unit tests call
 * this between cases; production code never does.
 */
export function resetAudioStateForTests(): void {
  if (ambient) {
    try {
      ambient.source.stop();
    } catch {
      /* already stopped */
    }
  }
  ambient = null;
  ambientStarting = null;
  buffers.clear();
  ctx = null;
  master = null;
  unlocked = false;
  muted = true;
  currentMood = null;
}
