/**
 * Sound, as in the original BenchBake: recorded cue files with fixed gains and one background
 * music track far underneath. Effects and music have separate switches, both off by default,
 * and nothing is downloaded until its switch is on.
 */
const urls = import.meta.glob<string>("../assets/audio/*.asset.json", { eager: true, import: "url" });
const urlOf = (file: string) => urls[`../assets/audio/${file}.asset.json`];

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

let ctx: AudioContext | null = null;
let effectsOn = false;
let music: HTMLAudioElement | null = null;
let musicOn = false;
const buffers = new Map<Cue, Promise<AudioBuffer | null>>();

export function setSoundEnabled(on: boolean) {
  effectsOn = on;
  if (!on || typeof AudioContext === "undefined") return;
  ctx ??= new AudioContext();
  void ctx.resume();
}

function startMusic() {
  if (!musicOn || !music) return;
  music.play().catch(() => window.addEventListener("pointerdown", startMusic, { once: true }));
}

export function setMusicEnabled(on: boolean) {
  musicOn = on;
  if (typeof Audio === "undefined") return;
  if (!on) {
    music?.pause();
    return;
  }
  const url = urlOf("music.mp3");
  if (!music && url) {
    music = new Audio(url);
    music.loop = true;
    music.volume = MUSIC_GAIN;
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
    source.connect(gain).connect(audio.destination);
    source.start();
  });
}
