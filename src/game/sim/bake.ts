/**
 * BenchBake rules: one bake. Plain TypeScript, no React, no three.js.
 *
 * Shape of the score (the fairness fix):
 * - every piece starts from the mix score and loses points only for its WORST fault;
 * - a mix has a sweet spot: a doneness tolerance inside which no piece is penalised;
 * - heat moves the whole tray, fan closes the edge-to-centre gap, steam (big oven) softens the crust;
 * - uneven spreading shifts doneness, so a wide sweet spot forgives it and a narrow one does not.
 */
import { clamp, mulberry32 } from "./rng";

export type Ingredient = "chocolate" | "flour" | "eggs" | "butter";
export const INGREDIENTS: readonly Ingredient[] = ["chocolate", "flour", "eggs", "butter"];
export type Mix = Record<Ingredient, number>;
export type OvenKind = "test" | "service" | "competition";
export interface Dials {
  heat: number;
  fan: number;
  steam: number;
}

export const IDEAL_MIX: Mix = { chocolate: 40, flour: 35, eggs: 12, butter: 13 };
/** The house recipes. Each playthrough draws one, so the ideal mix cannot be memorised. Each is a fragile mix under every other one. */
export const RECIPES: readonly Mix[] = [
  IDEAL_MIX,
  { chocolate: 48, flour: 22, eggs: 14, butter: 16 },
  { chocolate: 28, flour: 44, eggs: 16, butter: 12 },
  { chocolate: 42, flour: 20, eggs: 8, butter: 30 },
  { chocolate: 18, flour: 38, eggs: 32, butter: 12 },
];
let ideal: Mix = IDEAL_MIX;
/** Chooses the ideal mix of the running playthrough. */
export function setRecipe(index: number): void {
  ideal = RECIPES[((Math.round(index) % RECIPES.length) + RECIPES.length) % RECIPES.length] ?? IDEAL_MIX;
}
export const idealMix = (): Mix => ideal;
export const TRAY_SIZE: Record<OvenKind, number> = { test: 1, service: 3, competition: 5 };
export const OVEN_DIALS: Record<OvenKind, readonly (keyof Dials)[]> = {
  test: [],
  service: ["heat", "fan"],
  competition: ["heat", "fan", "steam"],
};

/** Mix score: full marks within MIX_PLATEAU of the ideal, then MIX_SLOPE points per point of deviation. */
export const MIX_PLATEAU = 2;
export const MIX_SLOPE = 4;
/** A mix at or above this score is robust (wide sweet spot); below it is fragile (narrow). */
export const ROBUST_MIX_SCORE = 85;
/** Scale-up: a full tray magnifies what the little ramekin forgives. Mix flaws count this much more on a tray. */
export const TRAY_MIX_FACTOR = 1.5;
/** Below this starting score an evenly baked tray is told to go back to the mix. */
export const TRAY_MIX_OK = 85;
export const SWEET_SPOT_ROBUST: readonly [number, number] = [9, 14];
export const SWEET_SPOT_FRAGILE: readonly [number, number] = [2, 5];

export const DONENESS_IDEAL = 58;
export const EDGE_GAP = 18; // edge-to-centre doneness gap with the fan off
export const FAN_FULL = 80; // fan value at which the gap is closed as far as it goes
export const FAN_GAP_RELIEF = 0.85;
export const FAN_DRY_FROM = 88;
export const DRY_RATE = 1.5;
export const CRUST_MAX = 45; // points lost to a hard crust in the big oven with no steam
export const STEAM_CLEAR = 50; // steam at which the crust is gone
export const STEAM_SOGGY_FROM = 78;
export const SOGGY_RATE = 1.5;
export const FAULT_RATE = 4; // points lost per doneness point outside the sweet spot
export const FAULT_CAP = 60;
/** Precision counts: inside the sweet spot every doneness point away from the ideal still costs this much. */
export const FINE_RATE = 0.5;
/** The big oven's best steam setting, and the points lost per point of steam away from it. */
export const STEAM_IDEAL = 64;
export const STEAM_FINE = 0.25;
/** A fragile mix has cliff edges: any piece outside its narrow sweet spot drops by this much at once. */
export const FRAGILE_CLIFF = 12;
export const SPREAD_CELL_NOISE = 20; // doneness scatter per piece at evenness 0
export const SPREAD_TRAY_NOISE = 14; // whole-tray doneness shift at evenness 0

export interface OvenQuirk {
  heatOffset: number;
  fanFactor: number;
  /** Extra edge-to-centre gap, e.g. a tray on the wrong rack. */
  gapExtra: number;
  timeShift: number;
}
export const NO_QUIRK: OvenQuirk = { heatOffset: 0, fanFactor: 1, gapExtra: 0, timeShift: 0 };

export type Fault = "none" | "raw" | "burnt" | "crust" | "dry" | "soggy" | "patchy";
export interface Piece {
  row: number;
  col: number;
  score: number;
  fault: Fault;
  note: string;
  edge: boolean;
}
export type AdviceCode =
  | "good"
  | "mix"
  | "moreHeat"
  | "lessHeat"
  | "moreFan"
  | "lessFan"
  | "moreSteam"
  | "lessSteam"
  | "spread";
export interface Advice {
  code: AdviceCode;
  big: boolean;
  text: string;
}
export interface MixHint {
  ingredient: Ingredient | null;
  more: boolean;
  big: boolean;
  text: string;
}
export interface Tray {
  oven: OvenKind;
  size: number;
  pieces: Piece[];
  mean: number;
  mixScore: number;
  robust: boolean;
  advice: Advice;
  mixHint: MixHint;
}
export interface BakeRequest {
  oven: OvenKind;
  mix: Mix;
  evenness: number;
  dials: Dials;
  seed: number;
  quirk?: OvenQuirk;
}

export function shares(mix: Mix): Mix {
  const total = INGREDIENTS.reduce((s, k) => s + Math.max(0, mix[k]), 0);
  if (total <= 0) return { chocolate: 25, flour: 25, eggs: 25, butter: 25 };
  const out = {} as Mix;
  for (const k of INGREDIENTS) out[k] = (Math.max(0, mix[k]) / total) * 100;
  return out;
}

export function mixDeviation(mix: Mix): number {
  const s = shares(mix);
  return INGREDIENTS.reduce((sum, k) => sum + Math.abs(s[k] - ideal[k]), 0) / 4;
}

export function mixScore(mix: Mix): number {
  return clamp(100 - Math.max(0, mixDeviation(mix) - MIX_PLATEAU) * MIX_SLOPE, 0, 100);
}

/** What a faultless piece scores on a tray: the ramekin score with its flaws magnified. */
export function trayMixScore(mix: Mix): number {
  return clamp(100 - (100 - mixScore(mix)) * TRAY_MIX_FACTOR, 0, 100);
}

export function isRobust(mix: Mix): boolean {
  return mixScore(mix) >= ROBUST_MIX_SCORE;
}

/** Half-width of the doneness range in which this mix bakes without faults. */
export function sweetSpot(mix: Mix): number {
  const score = mixScore(mix);
  if (score >= ROBUST_MIX_SCORE) {
    const t = (score - ROBUST_MIX_SCORE) / (100 - ROBUST_MIX_SCORE);
    return SWEET_SPOT_ROBUST[0] + t * (SWEET_SPOT_ROBUST[1] - SWEET_SPOT_ROBUST[0]);
  }
  const t = clamp((score - 60) / (ROBUST_MIX_SCORE - 60), 0, 1);
  return SWEET_SPOT_FRAGILE[0] + t * (SWEET_SPOT_FRAGILE[1] - SWEET_SPOT_FRAGILE[0]);
}

const HINT_WORDS: Record<Ingredient, [string, string]> = {
  chocolate: ["tastes thin", "too heavy and bitter"],
  flour: ["slumps, no body", "cakey and dry"],
  eggs: ["falls apart", "rubbery"],
  butter: ["stiff and dull", "greasy"],
};

export function mixHint(mix: Mix): MixHint {
  const s = shares(mix);
  let worst: Ingredient = "chocolate";
  for (const k of INGREDIENTS) if (Math.abs(s[k] - ideal[k]) > Math.abs(s[worst] - ideal[worst])) worst = k;
  const diff = s[worst] - ideal[worst];
  if (mixScore(mix) >= 100) return { ingredient: null, more: false, big: false, text: "Spot on. Nothing to change." };
  const more = diff < 0;
  const big = Math.abs(diff) >= 6;
  const word = HINT_WORDS[worst][more ? 0 : 1];
  const amount = big ? "a lot" : "a little";
  return {
    ingredient: worst,
    more,
    big,
    text: `It ${word}: ${more ? `${amount} more` : `${amount} less`} ${worst}.`,
  };
}

function pieceNote(fault: Fault, edge: boolean, score: number): string {
  switch (fault) {
    case "raw":
      return edge ? "underbaked" : "raw centre";
    case "burnt":
      return edge ? "burnt edge" : "overbaked";
    case "crust":
      return "hard crust";
    case "dry":
      return "dry crumb";
    case "soggy":
      return "soggy";
    case "patchy":
      return "patchy";
    default:
      return score >= 97 ? "perfect bite" : score >= ROBUST_MIX_SCORE ? "very good, a touch off" : score >= 70 ? "good bite" : "evenly baked, dull mix";
  }
}

const ADVICE_TEXT: Record<AdviceCode, string> = {
  good: "Evenly baked, nothing to fix.",
  mix: "Baked evenly, but a full tray magnifies what the ramekin forgave. Refine the mix in the Test Oven.",
  moreHeat: "Underbaked: turn the heat up",
  lessHeat: "Overbaked: turn the heat down",
  moreFan: "Edges are ahead of the centre: more fan",
  lessFan: "Dried out: less fan",
  moreSteam: "Hard crust: this oven needs more steam",
  lessSteam: "Soggy: less steam",
  spread: "Patchy tray: spread the batter more evenly",
};

interface Raw {
  fault: Fault;
  penalty: number;
}

function judge(d: number, tol: number, cliff: number, crust: number, dry: number, soggy: number, steamOff: number): Raw {
  const under = Math.max(0, DONENESS_IDEAL - d - tol);
  const over = Math.max(0, d - DONENESS_IDEAL - tol);
  // no fault, but not spot on either: small losses for being a little off
  const fine = Math.min(Math.abs(d - DONENESS_IDEAL), tol) * FINE_RATE + steamOff;
  const options: Raw[] = [
    { fault: "raw", penalty: under > 0 ? cliff + fine + under * FAULT_RATE : 0 },
    { fault: "burnt", penalty: over > 0 ? cliff + fine + over * FAULT_RATE : 0 },
    { fault: "crust", penalty: crust },
    { fault: "dry", penalty: dry },
    { fault: "soggy", penalty: soggy },
  ];
  let worst: Raw = { fault: "none", penalty: fine };
  for (const o of options) if (o.penalty > worst.penalty) worst = o;
  return { fault: worst.fault, penalty: Math.min(worst.penalty, FAULT_CAP) };
}

export function runBake(req: BakeRequest): Tray {
  const score0 = mixScore(req.mix);
  const robust = score0 >= ROBUST_MIX_SCORE;
  const hint = mixHint(req.mix);
  if (req.oven === "test") {
    const s = Math.round(score0);
    return {
      oven: "test",
      size: 1,
      pieces: [{ row: 0, col: 0, score: s, fault: "none", note: pieceNote("none", false, s), edge: false }],
      mean: s,
      mixScore: score0,
      robust,
      advice: { code: s >= ROBUST_MIX_SCORE ? "good" : "mix", big: false, text: hint.text },
      mixHint: hint,
    };
  }
  const start = trayMixScore(req.mix);
  const n = TRAY_SIZE[req.oven];
  const quirk = req.quirk ?? NO_QUIRK;
  const tol = sweetSpot(req.mix);
  const cliff = robust ? 0 : FRAGILE_CLIFF;
  const rand = mulberry32(req.seed);
  const fan = clamp(req.dials.fan * quirk.fanFactor, 0, 100);
  const gap = EDGE_GAP * (1 - (Math.min(fan, FAN_FULL) / FAN_FULL) * FAN_GAP_RELIEF) + quirk.gapExtra;
  const big = req.oven === "competition";
  const steam = big ? req.dials.steam : STEAM_CLEAR;
  const crust = big ? Math.max(0, CRUST_MAX * (1 - steam / STEAM_CLEAR)) : 0;
  const soggy = Math.max(0, steam - STEAM_SOGGY_FROM) * SOGGY_RATE;
  const dry = Math.max(0, fan - FAN_DRY_FROM) * DRY_RATE;
  const steamOff = big ? Math.abs(steam - STEAM_IDEAL) * STEAM_FINE : 0;
  const sloppy = 1 - clamp(req.evenness, -100, 100) / 100;
  const trayShift = (rand() * 2 - 1) * sloppy * SPREAD_TRAY_NOISE;
  const base = req.dials.heat + quirk.heatOffset + quirk.timeShift;
  const maxDepth = Math.floor((n - 1) / 2);

  const pieces: Piece[] = [];
  const sums: Record<Fault, number> = { none: 0, raw: 0, burnt: 0, crust: 0, dry: 0, soggy: 0, patchy: 0 };
  let total = 0;
  let centreRaw = 0;
  let edgeBurnt = 0;
  let onlyCentreRaw = true;
  let onlyEdgeBurnt = true;
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const depth = Math.min(row, col, n - 1 - row, n - 1 - col);
      const edge = depth === 0;
      const pos = -depth / maxDepth; // edges bake at the dial, the centre lags behind by the gap
      const clean = base + pos * gap;
      const noise = (rand() * 2 - 1) * sloppy * SPREAD_CELL_NOISE + trayShift;
      const noisy = judge(clean + noise, tol, cliff, crust, dry, soggy, steamOff);
      const calm = judge(clean, tol, cliff, crust, dry, soggy, steamOff);
      let fault = noisy.fault;
      if (fault !== "none" && calm.fault === "none") fault = "patchy";
      const score = Math.round(clamp(start - noisy.penalty, 0, 100));
      sums[fault] += noisy.penalty;
      total += score;
      if (fault === "raw") {
        if (edge) onlyCentreRaw = false;
        else centreRaw++;
      }
      if (fault === "burnt") {
        if (edge) edgeBurnt++;
        else onlyEdgeBurnt = false;
      }
      pieces.push({ row, col, score, fault, note: pieceNote(fault, edge, score), edge });
    }
  }
  const mean = total / pieces.length;

  let code: AdviceCode = "good";
  let worst = 0;
  const map: [Fault, AdviceCode][] = [
    ["raw", "moreHeat"],
    ["burnt", "lessHeat"],
    ["crust", "moreSteam"],
    ["dry", "lessFan"],
    ["soggy", "lessSteam"],
    ["patchy", "spread"],
  ];
  for (const [f, c] of map)
    if (sums[f] > worst) {
      worst = sums[f];
      code = c;
    }
  const fanLow = fan < 55;
  if (centreRaw > 0 && edgeBurnt > 0) code = "moreFan";
  else if (code === "moreHeat" && onlyCentreRaw && fanLow) code = "moreFan";
  else if (code === "lessHeat" && onlyEdgeBurnt && fanLow) code = "moreFan";
  if (code === "good" && start < TRAY_MIX_OK) code = "mix";
  const bigStep = worst / pieces.length > 14;
  // a faultless tray can still be a little off: name the dial that is furthest from spot on
  const heatOff = base - gap / 2 - DONENESS_IDEAL;
  const touch =
    Math.abs(heatOff) * FINE_RATE >= Math.max(1, steamOff)
      ? `a touch ${heatOff < 0 ? "more" : "less"} heat`
      : steamOff >= 1
        ? `a touch ${steam < STEAM_IDEAL ? "more" : "less"} steam`
        : gap > 4 && fan < FAN_FULL
          ? "a touch more fan"
          : sloppy > 0.08
            ? "spread the batter a little more evenly"
            : "";
  const text =
    code === "good"
      ? touch
        ? `No faults, but not spot on yet: ${touch}.`
        : ADVICE_TEXT.good
      : code === "mix"
        ? ADVICE_TEXT.mix
        : `${ADVICE_TEXT[code]}${bigStep ? " — a lot." : " — a little."}`;
  return { oven: req.oven, size: n, pieces, mean, mixScore: score0, robust, advice: { code, big: bigStep, text }, mixHint: hint };
}

export const START_MIX: Mix = { chocolate: 5, flour: 5, eggs: 5, butter: 5 };
export const START_DIALS: Dials = { heat: 30, fan: 0, steam: 0 };
export const MAX_SCOOPS = 20;
