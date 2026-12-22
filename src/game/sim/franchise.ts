/**
 * Phase 2: the Ring Bake. Other kitchens bake from the player's written protocol.
 * Certification is computed from the tasting maps only.
 */
import { type Dials, type Mix, type OvenQuirk, type Tray, INGREDIENTS, isRobust, runBake, shares } from "./bake";
import { WIN_BAR } from "./campaign";
import { hashSeed } from "./rng";

export type StepId = "mix" | "spread" | "heat" | "air" | "time";
export const STEPS: readonly StepId[] = ["mix", "spread", "heat", "air", "time"];
/** 0 = loose, 1 = in my kitchen's terms, 2 = transferable. */
export type Level = 0 | 1 | 2;
export interface Protocol {
  steps: Record<StepId, Level>;
  dials: Dials;
}

export const INK_COST: readonly [number, number, number] = [0, 1, 2];
export const INK_BUDGET = 9;
export const MAX_ROUNDS = 3;
export const PROBES_PER_ROUND = 3;
export const MAP_DEVIATION_TO_POINTS = 9;
export const CERT_THRESHOLD = 70;

export const STEP_INFO: Record<StepId, { title: string; probe: string; levels: readonly [string, string, string] }> = {
  mix: {
    title: "The mix",
    probe: "Kitchen scale",
    levels: ["“About the usual brownie mix”", "“Count out my scoops”", "“Weigh every ingredient in grams”"],
  },
  spread: {
    title: "Spreading",
    probe: "Depth ruler",
    levels: ["“Pour it into the tray”", "“Spread it the way I do”", "“Level with a scraper to the tray mark”"],
  },
  heat: {
    title: "Heat",
    probe: "Oven thermometer",
    levels: ["“A hot oven”", "“Heat dial where mine is”", "“Until an oven thermometer reads the number”"],
  },
  air: {
    title: "Air flow",
    probe: "Ribbon test",
    levels: ["“Fan if you like”", "“Fan dial where mine is”", "“Middle rack, check the air flow with a ribbon”"],
  },
  time: {
    title: "Baking time",
    probe: "Stopwatch",
    levels: ["“Bake until done”", "“About as long as I do”", "“Set a timer, tray out when it rings”"],
  },
};
export const LEVEL_NAMES: readonly [string, string, string] = ["Loose", "My kitchen's terms", "Transferable"];

export type KitchenId = "corner" | "butter" | "mill" | "sunny" | "harbour";
export interface Kitchen {
  id: KitchenId;
  name: string;
  baker: string;
  /** What the player notices on a visit, free of charge. */
  clue: string;
  /** The baker's line after a bake that went wrong. */
  habit: string;
  main: StepId;
  finding: string;
  stamp: string;
  mixDir: Mix;
  mix: readonly [number, number, number];
  spread: readonly [number, number, number];
  heat: readonly [number, number, number];
  air: readonly [number, number, number];
  /** Extra edge-to-centre gap per level (wrong rack). */
  rack: readonly [number, number, number];
  time: readonly [number, number, number];
}

export const STAMPS = {
  calibrate: "Calibrate your equipment.",
  setup: "Describe the setup, not your own dial.",
  document: "Document everything. Don't improvise.",
  same: "Same material + same protocol = comparable results.",
  reproduce: "A result you can't reproduce isn't a result.",
} as const;
export type StampId = keyof typeof STAMPS;

export const KITCHENS: readonly Kitchen[] = [
  {
    id: "corner",
    name: "The Corner Crumb",
    baker: "Ines",
    clue: "The oven glows a shade too bright, and the dial's numbers are worn off.",
    habit: "“Dial's where you said. This old oven has a mind of its own.”",
    main: "heat",
    finding: "Thermometer: the dial says one thing, the oven runs 24 hotter.",
    stamp: "calibrate",
    mixDir: { chocolate: -1, flour: 1, eggs: 0, butter: 0 },
    mix: [6, 0.5, 0],
    spread: [72, 82, 93],
    heat: [26, 24, 5],
    air: [0.85, 0.95, 1],
    rack: [0, 0, 0],
    time: [4, 2, 0],
  },
  {
    id: "butter",
    name: "Butter Lane",
    baker: "Tomas",
    clue: "The fan hums, but a tea towel hung in front of the oven barely moves.",
    habit: "“Fan's on, same number as yours. Centre still came out behind the edges.”",
    main: "air",
    finding: "Ribbon test: the fan dial is right, but hardly any air moves. The tray sits on the bottom rack.",
    stamp: "setup",
    mixDir: { chocolate: 0, flour: -1, eggs: 0, butter: 1 },
    mix: [5, 0.5, 0],
    spread: [74, 84, 93],
    heat: [-9, -5, -5],
    air: [0.4, 0.5, 0.95],
    rack: [60, 56, 0],
    time: [3, 1, 0],
  },
  {
    id: "mill",
    name: "The Old Mill",
    baker: "Grete",
    clue: "No timer anywhere. A note on the wall: “Give it a bit longer, always.”",
    habit: "“I gave it a few extra minutes. We always do, better safe than raw.”",
    main: "time",
    finding: "Stopwatch: every tray stays in a good while longer than yours.",
    stamp: "document",
    mixDir: { chocolate: 1, flour: 0, eggs: -1, butter: 0 },
    mix: [6, 0.5, 0],
    spread: [70, 82, 93],
    heat: [6, 4, 4],
    air: [0.85, 0.95, 1],
    rack: [0, 0, 0],
    time: [24, 22, 0],
  },
  {
    id: "sunny",
    name: "Sunny Side",
    baker: "Ravi",
    clue: "Batter splashes on the counter. The trays are poured and shaken, never levelled.",
    habit: "“Poured it in, gave it a shake. Thick in one corner, maybe.”",
    main: "spread",
    finding: "Depth ruler: the batter is twice as deep on one side of the tray.",
    stamp: "same",
    mixDir: { chocolate: 0, flour: 1, eggs: 0, butter: -1 },
    mix: [7, 0.5, 0],
    spread: [-95, -85, 93],
    heat: [-6, -4, -4],
    air: [0.9, 1, 1],
    rack: [0, 0, 0],
    time: [-4, -2, 0],
  },
];

/** The surprise kitchen of the grand final: never seen before, quirks in every step. */
export const SURPRISE: Kitchen = {
  id: "harbour",
  name: "Harbour Bakehouse",
  baker: "Mei",
  clue: "A kitchen you have never visited. Different oven, different habits.",
  habit: "“First time I've seen this recipe. I did exactly what the card says.”",
  main: "heat",
  finding: "",
  stamp: "reproduce",
  mixDir: { chocolate: -1, flour: 0, eggs: 1, butter: 0 },
  mix: [6, 0.5, 0],
  spread: [-70, -60, 93],
  heat: [-26, -24, -4],
  air: [0.5, 0.6, 0.95],
  rack: [56, 52, 0],
  time: [12, 10, 0],
};

export function kitchenById(id: KitchenId): Kitchen {
  return KITCHENS.find((k) => k.id === id) ?? SURPRISE;
}

export const inkUsed = (p: Protocol) => STEPS.reduce((s, id) => s + INK_COST[p.steps[id]], 0);

export function starterProtocol(dials: Dials): Protocol {
  return { steps: { mix: 1, spread: 1, heat: 1, air: 1, time: 1 }, dials: { ...dials } };
}

function mixKey(mix: Mix): string {
  const s = shares(mix);
  return INGREDIENTS.map((k) => Math.round(s[k])).join("-");
}

export function kitchenQuirk(k: Kitchen, p: Protocol): OvenQuirk {
  return {
    heatOffset: k.heat[p.steps.heat],
    fanFactor: k.air[p.steps.air],
    gapExtra: k.rack[p.steps.air],
    timeShift: k.time[p.steps.time],
  };
}

/** One kitchen bakes the protocol. Its noise pattern is fixed per kitchen, season and recipe. */
export function kitchenBake(k: Kitchen, mix: Mix, p: Protocol, season: number): Tray {
  const s = shares(mix);
  const scatter = k.mix[p.steps.mix];
  const theirs = {} as Mix;
  for (const ing of INGREDIENTS) theirs[ing] = Math.max(0, s[ing] + k.mixDir[ing] * scatter);
  return runBake({
    oven: "competition",
    mix: theirs,
    evenness: k.spread[p.steps.spread],
    dials: p.dials,
    seed: hashSeed("ring", k.id, season, mixKey(mix)),
    quirk: kitchenQuirk(k, p),
  });
}

/** The player's own kitchen bakes along: this tray is the reference. */
export function homeBake(mix: Mix, p: Protocol, season: number): Tray {
  return runBake({ oven: "competition", mix, evenness: 95, dials: p.dials, seed: hashSeed("home", season, mixKey(mix)) });
}

function meanAbsDiff(a: Tray, b: number[]): number {
  let sum = 0;
  a.pieces.forEach((p, i) => (sum += Math.abs(p.score - (b[i] ?? 0))));
  return sum / a.pieces.length;
}
const scoresOf = (t: Tray) => t.pieces.map((p) => p.score);
const toScore = (deviation: number) => Math.max(0, Math.min(100, Math.round(100 - deviation * MAP_DEVIATION_TO_POINTS)));

export interface Certification {
  reproducibility: number;
  fidelity: number;
  referenceOk: boolean;
  certified: boolean;
}

/** Both scores come from the maps only: 100 − 9 × mean per-piece difference. */
export function certify(reference: Tray, trays: Tray[]): Certification {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < trays.length; i++)
    for (let j = i + 1; j < trays.length; j++) {
      sum += meanAbsDiff(trays[i] as Tray, scoresOf(trays[j] as Tray));
      count++;
    }
  const reproducibility = count > 0 ? toScore(sum / count) : 0;
  const avg = reference.pieces.map((_, i) => trays.reduce((s, t) => s + (t.pieces[i]?.score ?? 0), 0) / Math.max(1, trays.length));
  const fidelity = trays.length > 0 ? toScore(meanAbsDiff(reference, avg)) : 0;
  const referenceOk = reference.mean >= WIN_BAR;
  return {
    reproducibility,
    fidelity,
    referenceOk,
    certified: referenceOk && reproducibility >= CERT_THRESHOLD && fidelity >= CERT_THRESHOLD,
  };
}

export interface RingResult {
  reference: Tray;
  trays: Record<string, Tray>;
  cert: Certification;
  advice: string;
}

export function ringBake(mix: Mix, p: Protocol, season: number): RingResult {
  const reference = homeBake(mix, p, season);
  const trays: Record<string, Tray> = {};
  const list: Tray[] = [];
  for (const k of KITCHENS) {
    const t = kitchenBake(k, mix, p, season);
    trays[k.id] = t;
    list.push(t);
  }
  const cert = certify(reference, list);
  return { reference, trays, cert, advice: ringAdvice(mix, reference, list, cert) };
}

function ringAdvice(mix: Mix, reference: Tray, trays: Tray[], cert: Certification): string {
  if (cert.certified) return "All four kitchens baked your tray. The protocol travels.";
  if (!cert.referenceOk) return "Your own tray falls short with these numbers. Fix the recipe at your bench first.";
  const under = trays.filter((t) => t.advice.code === "moreHeat").length;
  const over = trays.filter((t) => t.advice.code === "lessHeat").length;
  const bad = trays.filter((t) => Math.abs(t.mean - reference.mean) > 3.3).length;
  if (!isRobust(mix) && bad >= 2)
    return "Small differences between kitchens are enough to spoil this batter. That points at the recipe, not the kitchens.";
  if (under >= 3) return "Almost every kitchen underbaked. Your heat number sits at the cold edge of the sweet spot: raise it.";
  if (over >= 3) return "Almost every kitchen overbaked. Your heat number sits at the hot edge of the sweet spot: lower it.";
  return "Some kitchens match you and some do not. Visit the odd ones out and find what they do differently.";
}

export interface ProbeResult {
  hit: boolean;
  text: string;
}

export function probe(k: Kitchen, step: StepId): ProbeResult {
  if (k.main === step) return { hit: true, text: k.finding };
  return { hit: false, text: `${STEP_INFO[step].probe}: nothing unusual here.` };
}

/** Stamps earned by a protocol: one per kitchen whose main quirk is written out transferably. */
export function stampsFor(p: Protocol, cert: Certification): StampId[] {
  const out: StampId[] = [];
  for (const k of KITCHENS) if (p.steps[k.main] === 2) out.push(k.stamp as StampId);
  if (cert.certified) out.push("reproduce");
  return out;
}

export interface FinaleResult {
  tray: Tray;
  fidelity: number;
  passed: boolean;
}

/** Grand final: a kitchen nobody tuned for bakes the certified protocol. */
export function surpriseBake(mix: Mix, p: Protocol, season: number): FinaleResult {
  const reference = homeBake(mix, p, season);
  const tray = kitchenBake(SURPRISE, mix, p, season);
  const fidelity = toScore(meanAbsDiff(reference, scoresOf(tray)));
  return { tray, fidelity, passed: fidelity >= CERT_THRESHOLD };
}
