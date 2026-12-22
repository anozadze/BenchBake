/** Phase 1: the solo campaign. Rounds, oven slots, the jury re-bake and the insight screens. */
import { type Advice, type Dials, type Mix, type OvenKind, type Tray, ROBUST_MIX_SCORE, runBake } from "./bake";
import { hashSeed } from "./rng";

export const OVEN_COST: Record<OvenKind, number> = { test: 1, service: 3, competition: 10 };
/** Oven time is counted in units; one unit shows as this many minutes. */
export const MINUTES_PER_UNIT = 10;
export const minutes = (units: number) => units * MINUTES_PER_UNIT;
export const WIN_BAR = 70;
export const JURY_TRAYS = 3;

/** Every oven is open from the first minute. The order is the player's to find out. */
const ALL_OVENS: readonly OvenKind[] = ["test", "service", "competition"];

export interface RoundDef {
  index: number;
  title: string;
  short: string;
  intro: string;
  goalText: string;
  ovens: readonly OvenKind[];
  budget: number;
  goal: "test" | "service" | "jury";
  target: number;
}

export const ROUNDS: readonly RoundDef[] = [
  {
    index: 0,
    title: "Round 1",
    short: "Round 1",
    intro:
      "All three ovens are open and every bake uses up oven time: the bigger the oven, the more it takes. Which oven you use when is yours to find out. This round is about the mix: a small bake comes with a note that says what it needs.",
    goalText: `Find a mix that scores ${ROBUST_MIX_SCORE} or more in a test bake`,
    ovens: ALL_OVENS,
    budget: 20,
    goal: "test",
    target: ROBUST_MIX_SCORE,
  },
  {
    index: 1,
    title: "Round 2",
    short: "Round 2",
    intro:
      "Now a real tray has to work. Edges bake faster than the centre: heat moves the whole tray, the fan evens out edge and centre. A full tray also magnifies what a small bake forgave, so your mix may need another look.",
    goalText: `Bake a service tray that averages ${WIN_BAR} or more`,
    ovens: ALL_OVENS,
    budget: 30,
    goal: "service",
    target: WIN_BAR,
  },
  {
    index: 2,
    title: "Round 3",
    short: "Round 3",
    intro:
      "The jury will not taste your tray: they bake your written recipe again, three times, in the biggest oven. That oven has no window and gives no notes, its dry heat hardens the crust unless you add steam, and every practice bake in it takes a lot of oven time.",
    goalText: `The jury's three re-bakes must average ${WIN_BAR} or more`,
    ovens: ALL_OVENS,
    budget: 40,
    goal: "jury",
    target: WIN_BAR,
  },
];

export function roundDef(i: number): RoundDef {
  return ROUNDS[Math.min(Math.max(i, 0), ROUNDS.length - 1)] as RoundDef;
}

export interface RoundState {
  round: number;
  slotsUsed: number;
  testBest: number;
  serviceBest: number;
  serviceBakes: number;
  competitionBakes: number;
  bakeCount: number;
  lowestEvenness: number;
}

export function freshRound(round: number): RoundState {
  return { round, slotsUsed: 0, testBest: 0, serviceBest: 0, serviceBakes: 0, competitionBakes: 0, bakeCount: 0, lowestEvenness: 100 };
}

export const slotsLeft = (rs: RoundState) => roundDef(rs.round).budget - rs.slotsUsed;

export function canBake(rs: RoundState, oven: OvenKind): boolean {
  return roundDef(rs.round).ovens.includes(oven) && slotsLeft(rs) >= OVEN_COST[oven];
}

export function afterBake(rs: RoundState, tray: Tray, evenness: number): RoundState {
  const next = { ...rs, slotsUsed: rs.slotsUsed + OVEN_COST[tray.oven], bakeCount: rs.bakeCount + 1 };
  if (tray.oven === "test") next.testBest = Math.max(rs.testBest, tray.mean);
  else {
    next.lowestEvenness = Math.min(rs.lowestEvenness, evenness);
    if (tray.oven === "service") {
      next.serviceBakes++;
      next.serviceBest = Math.max(rs.serviceBest, tray.mean);
    } else next.competitionBakes++;
  }
  return next;
}

export function goalMet(rs: RoundState): boolean {
  const def = roundDef(rs.round);
  if (def.goal === "test") return rs.testBest >= def.target;
  if (def.goal === "service") return rs.serviceBest >= def.target;
  return false;
}

/** The round is lost when the goal is not met and no oven that could meet it is affordable. */
export function roundLost(rs: RoundState): boolean {
  const def = roundDef(rs.round);
  if (def.goal === "jury" || goalMet(rs)) return false;
  return slotsLeft(rs) < OVEN_COST[def.goal];
}

export function bakeSeed(attempt: number, rs: RoundState): number {
  return hashSeed("solo", attempt, rs.round, rs.bakeCount);
}

export interface JuryResult {
  trays: Tray[];
  means: number[];
  mean: number;
  passed: boolean;
  advice: Advice;
}

/** The jury bakes the written recipe again, JURY_TRAYS times, in the big oven. */
export function juryBake(mix: Mix, evenness: number, dials: Dials, attempt: number): JuryResult {
  const trays: Tray[] = [];
  for (let i = 0; i < JURY_TRAYS; i++)
    trays.push(runBake({ oven: "competition", mix, evenness, dials, seed: hashSeed("jury", attempt, i) }));
  const means = trays.map((t) => t.mean);
  const mean = means.reduce((s, v) => s + v, 0) / means.length;
  let worst = trays[0] as Tray;
  for (const t of trays) if (t.mean < worst.mean) worst = t;
  return { trays, means, mean, passed: mean >= WIN_BAR, advice: worst.advice };
}

export type InsightKind = "guesswork" | "gambler" | "champion" | "crowded" | "close";
export interface Insight {
  kind: InsightKind;
  title: string;
  body: string;
  lesson: string;
}

const INSIGHTS: Record<InsightKind, Omit<Insight, "kind">> = {
  guesswork: {
    title: "Guesswork",
    body: "The oven time ran out before the tray came together. Each bake changed several things at once, so no bake could tell you what helped.",
    lesson: "Change one thing, read the note, write it down. Your notebook kept every bake.",
  },
  gambler: {
    title: "The Competition Gambler",
    body: "You went straight to the big oven. It has no window and gives no notes, so each expensive bake taught you nothing.",
    lesson: "Tune heat and fan in the service oven first. It is the bridge: what works there carries over.",
  },
  champion: {
    title: "The Miniature Champion",
    body: "A perfect ramekin, a failed tray. The Test Oven only tastes the mix. It cannot show edges, centres or crust.",
    lesson: "A great mix still needs the right heat, fan and steam on a real tray.",
  },
  crowded: {
    title: "The Crowded Tray",
    body: "The batter went in unevenly, so thick and thin spots baked differently and each tray came out different from the last.",
    lesson: "Spread carefully, every time. A recipe only counts if it works again.",
  },
  close: {
    title: "One tray is not a recipe",
    body: "The jury baked your written recipe three times and it did not hold up.",
    lesson: "Read the jury's note, fix that one thing and file the recipe again.",
  },
};

export function pickInsight(rs: RoundState, jury: JuryResult | null): Insight {
  let kind: InsightKind = "guesswork";
  if (roundDef(rs.round).goal === "jury") {
    if (rs.serviceBakes === 0 && rs.competitionBakes > 0) kind = "gambler";
    else if (jury && jury.advice.code === "spread") kind = "crowded";
    else if (rs.serviceBakes === 0 && jury && jury.mean < 55) kind = "champion";
    else kind = "close";
  } else if (rs.competitionBakes > 0) kind = "gambler";
  else if (rs.lowestEvenness < 60) kind = "crowded";
  return { kind, ...INSIGHTS[kind] };
}
