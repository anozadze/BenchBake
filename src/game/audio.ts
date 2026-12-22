/** Tiny synthesised sound effects. Off until the player turns sound on. */
type Sfx = "tap" | "scoop" | "oven" | "ding" | "win" | "fail";
let ctx: AudioContext | null = null;
let enabled = false;

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (on && !ctx && typeof window !== "undefined") ctx = new AudioContext();
  if (on) void ctx?.resume();
}

function tone(freq: number, at: number, dur: number, type: OscillatorType, gain: number) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = ctx.currentTime + at;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function play(sfx: Sfx) {
  if (!enabled || !ctx) return;
  if (sfx === "tap") tone(520, 0, 0.06, "triangle", 0.08);
  if (sfx === "scoop") {
    tone(300, 0, 0.08, "sine", 0.1);
    tone(220, 0.05, 0.1, "sine", 0.08);
  }
  if (sfx === "oven") {
    tone(110, 0, 0.5, "sawtooth", 0.04);
    tone(90, 0.1, 0.6, "sine", 0.08);
  }
  if (sfx === "ding") {
    tone(1320, 0, 0.5, "sine", 0.12);
    tone(1760, 0.02, 0.4, "sine", 0.05);
  }
  if (sfx === "win") [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, "triangle", 0.1));
  if (sfx === "fail") [330, 277, 220].forEach((f, i) => tone(f, i * 0.16, 0.35, "triangle", 0.09));
}
