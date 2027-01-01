/**
 * Sound, as in the original BenchBake: recorded cue files with fixed gains and background
 * music tracks far underneath. Effects and music have separate switches, both off by default,
 * and nothing is downloaded until its switch is on. Music follows the scene (see MusicScene):
 * calm ragtime for title/menus, the classic stroll as the gameplay anchor, plus one variation
 * per key moment, all generated with Google Flow Music as stroll variations.
 */
const urlOf = (file: string) => `${import.meta.env.BASE_URL}audio/${file}`;

export const CUE_GAINS = {
  "ui-tick": 0.35,
  "ui-click": 0.6,
  "oven-start": 0.7,
  "oven-ding": 0.8,
  "oven-door": 0.5,
  "tray-land": 0.6,
  "jury-reveal": 0.45,
  "jury-score": 0.6,
  win: 0.85,
  loss: 0.7,
  "insight-champion": 0.7,
  "insight-gambler": 0.7,
  "insight-crowded": 0.7,
  "card-sent": 0.5,
  "map-arrives": 0.55,
  "drift-found": 0.7,
  "drift-miss": 0.6,
  "rule-unlock": 0.6,
  certify: 0.8,
  "grand-final": 0.85,
} as const;
export type Cue = keyof typeof CUE_GAINS;
/** Background music sits far under the effects. */
export const MUSIC_GAIN = 0.2;

/**
 * Background music per scene. File names keep the `NN_` scene prefix from
 * FlowMusic-tracks/track-mapping.md; the classic stroll stays the gameplay anchor.
 */
export type MusicScene =
  | "menu" // 00 — title screen & menu sheets
  | "game" // kitchen play — "Bakery Ragtime Stroll"
  | "anticipation" // 01 — baking wait & jury reveal
  | "reflective" // 02 — insight & season end
  | "map" // 03 — Phase 2 franchise map
  | "investigate" // 04 — visiting kitchens & tray comparison
  | "finale" // 05 — Harbour Bakehouse
  | "ending" // 06 — certified ending
  | "classroom"; // 07 — classroom lecture scenes
const MUSIC_TRACKS: Record<MusicScene, string> = {
  menu: "cozy-bakery-rag.mp3",
  game: "music.wav",
  anticipation: "01_anticipation_baking-wait-jury-reveal.mp3",
  reflective: "02_reflective_insight-screen-season-end.mp3",
  map: "03_wandering_phase2-map.mp3",
  investigate: "04_inquisitive_investigation-compare.mp3",
  finale: "05_mysterious-evening_harbour-bakehouse-finale.mp3",
  ending: "06_celebratory_certified-ending.mp3",
  classroom: "07_classroom-lecture.mp3",
};

/** Which track a game screen should play. Menus and the baking wait keep the current track. */
export function musicSceneFor(screen: string): MusicScene {
  switch (screen) {
    case "title":
      return "menu";
    case "jury":
      return "anticipation";
    case "classroom":
      return "classroom";
    case "insight":
    case "seasonEnd":
      return "reflective";
    case "map":
    case "visit":
    case "compare":
      // Phase 2 keeps the Phase 1 stroll so the music loops uninterrupted
      return "game";
    case "finale":
      return "finale";
    case "end":
      return "ending";
    default:
      return "game";
  }
}

let ctx: AudioContext | null = null;
let effectsOn = false;
let music: HTMLAudioElement | null = null;
let musicOn = false;
let musicScene: MusicScene = "game";
let musicVolume = 0.5;
let soundVolume = 1;
let master: GainNode | null = null;
const buffers = new Map<Cue, Promise<AudioBuffer | null>>();

export function setSoundEnabled(on: boolean) {
  effectsOn = on;
  if (!on || typeof AudioContext === "undefined") return;
  ctx ??= new AudioContext();
  master ??= ctx.createGain();
  master.gain.value = soundVolume;
  master.connect(ctx.destination);
  void ctx.resume();
}

/** Live volume for the background music track (0..1, on top of MUSIC_GAIN). */
export function setMusicVolume(v: number) {
  musicVolume = v;
  if (music) music.volume = MUSIC_GAIN * v;
}

/** Live volume for the sound effects (0..1, on the master effects gain). */
export function setSoundVolume(v: number) {
  soundVolume = v;
  if (master) master.gain.value = v;
}

function startMusic() {
  if (!musicOn || !music) return;
  music.play().catch(() => window.addEventListener("pointerdown", startMusic, { once: true }));
}

/**
 * Keep the current track alive: if it stops mid-play (decode/network error on the mp3,
 * an ended event despite loop, or a blocked play), restart it. A slow watchdog catches
 * anything the events miss, so the next scene's track starts reliably too.
 */
function guardMusic(el: HTMLAudioElement) {
  el.addEventListener("ended", () => {
    if (music === el && musicOn) {
      el.currentTime = 0;
      startMusic();
    }
  });
  el.addEventListener("error", () => {
    if (music === el && musicOn) {
      el.load();
      startMusic();
    }
  });
}
setInterval(() => {
  if (!musicOn || !music) return;
  if (music.error) {
    music.load();
    startMusic();
  } else if (music.paused) {
    startMusic();
  }
}, 4000);

/** Crossfade duration when the scene track changes. */
const MUSIC_FADE_MS = 1200;

/** Switch the background track for a scene; crossfades softly when music is playing. */
export function setMusicScene(scene: MusicScene) {
  if (scene === musicScene) return;
  musicScene = scene;
  if (!musicOn || typeof Audio === "undefined") return;
  const next = new Audio(urlOf(MUSIC_TRACKS[musicScene]));
  next.loop = true;
  guardMusic(next);
  const target = MUSIC_GAIN * musicVolume;
  const prev = music;
  music = next;
  if (!prev || prev.paused) {
    next.volume = target;
    startMusic();
    return;
  }
  next.volume = 0;
  startMusic();
  const t0 = performance.now();
  const fade = () => {
    const k = Math.min(1, (performance.now() - t0) / MUSIC_FADE_MS);
    prev.volume = target * (1 - k);
    if (music === next) next.volume = target * k;
    if (k < 1) requestAnimationFrame(fade);
    else prev.pause();
  };
  requestAnimationFrame(fade);
}

export function setMusicEnabled(on: boolean) {
  musicOn = on;
  if (typeof Audio === "undefined") return;
  if (!on) {
    music?.pause();
    return;
  }
  const url = urlOf(MUSIC_TRACKS[musicScene]);
  if (!music && url) {
    music = new Audio(url);
    music.loop = true;
    music.volume = MUSIC_GAIN * musicVolume;
    guardMusic(music);
  }
  startMusic();
}

function load(cue: Cue, audio: AudioContext): Promise<AudioBuffer | null> {
  let hit = buffers.get(cue);
  if (!hit) {
    const url = urlOf(`${cue}.wav`);
    hit = url
      ? fetch(url)
          .then((r) => r.arrayBuffer())
          .then((data) => audio.decodeAudioData(data))
          .catch(() => null)
      : Promise.resolve(null);
    buffers.set(cue, hit);
  }
  return hit;
}

export function play(cue: Cue) {
  const audio = ctx;
  if (!effectsOn || !audio) return;
  void load(cue, audio).then((buffer) => {
    if (!buffer || !effectsOn) return;
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    gain.gain.value = CUE_GAINS[cue];
    source.buffer = buffer;
    source.connect(gain).connect(master ?? audio.destination);
    source.start();
  });
}
