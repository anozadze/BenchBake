/** Simulated players. They bracket the difficulty and are used by the tests only. */
import { type Dials, type Mix, type Tray, START_DIALS, START_MIX, runBake } from "./bake";
import { type RoundState, afterBake, bakeSeed, canBake, freshRound, goalMet, juryBake, roundLost } from "./campaign";
import { mulberry32 } from "./rng";

export interface CampaignRun {
  won: boolean;
  attempts: number;
  mix: Mix;
  dials: Dials;
  evenness: number;
}

const clampDial = (v: number) => Math.min(100, Math.max(0, v));

function follow(tray: Tray, mix: Mix, dials: Dials, hand: { evenness: number }) {
  const a = tray.advice;
  if (tray.oven === "test" || a.code === "mix") {
    const h = tray.mixHint;
    if (h.ingredient) mix[h.ingredient] = Math.max(0, Math.min(20, mix[h.ingredient] + (h.more ? 1 : -1) * (h.big ? 3 : 1)));
    return;
  }
  const step = a.big ? 10 : 5;
  if (a.code === "moreHeat") dials.heat = clampDial(dials.heat + step);
  if (a.code === "lessHeat") dials.heat = clampDial(dials.heat - step);
  if (a.code === "moreFan") dials.fan = clampDial(dials.fan + (a.big ? 30 : 20));
  if (a.code === "lessFan") dials.fan = clampDial(dials.fan - 15);
  if (a.code === "moreSteam") dials.steam = clampDial(dials.steam + (a.big ? 35 : 20));
  if (a.code === "lessSteam") dials.steam = clampDial(dials.steam - 15);
  if (a.code === "spread") hand.evenness = Math.min(95, hand.evenness + 10);
}

/** A new player who reads the notes and changes one thing at a time. Reads the round intro about steam or not. */
export function hintBot(seed: number, maxAttempts = 6): CampaignRun {
  const rand = mulberry32(seed);
  const mix = { ...START_MIX };
  const dials = { ...START_DIALS };
  const hand = { evenness: 72 + rand() * 20 };
  const readsIntro = rand() < 0.5;
  let attempts = 1;
  let round = 0;
  let rs: RoundState = freshRound(0);
  const bake = (oven: Tray["oven"]) => {
    const tray = runBake({ oven, mix, evenness: hand.evenness, dials, seed: bakeSeed(attempts, rs) });
    rs = afterBake(rs, tray, hand.evenness);
    return tray;
  };
  while (attempts <= maxAttempts) {
    if (round === 0) {
      while (canBake(rs, "test") && !goalMet(rs)) follow(bake("test"), mix, dials, hand);
    } else if (round === 1) {
      while (canBake(rs, "service") && !goalMet(rs)) {
        const t = bake("service");
        if (!goalMet(rs)) {
          follow(t, mix, dials, hand);
          if (t.advice.code === "mix" && canBake(rs, "test")) follow(bake("test"), mix, dials, hand);
        }
      }
    } else {
      if (readsIntro && dials.steam < 40) dials.steam = 50;
      // check the settings on the bridge oven first, twice at most
      for (let i = 0; i < 2 && canBake(rs, "service"); i++) {
        const t = bake("service");
        if (t.mean >= 70) break;
        follow(t, mix, dials, hand);
      }
      const jury = juryBake(mix, hand.evenness, dials, attempts);
      if (jury.passed) return { won: true, attempts, mix, dials, evenness: hand.evenness };
      follow(jury.trays[0] as Tray, mix, dials, hand);
      attempts++;
      rs = freshRound(2);
      continue;
    }
    if (goalMet(rs)) {
      round++;
      rs = freshRound(round);
    } else if (roundLost(rs)) {
      attempts++;
      rs = freshRound(round);
    }
  }
  return { won: false, attempts, mix, dials, evenness: hand.evenness };
}

/** A player who ignores every note and turns things at random. */
export function randomBot(seed: number, maxAttempts = 3): CampaignRun {
  const rand = mulberry32(seed);
  const mix = { ...START_MIX };
  const dials = { ...START_DIALS };
  let evenness = 70;
  const shuffle = () => {
    mix.chocolate = Math.round(rand() * 20);
    mix.flour = Math.round(rand() * 20);
    mix.eggs = Math.round(rand() * 20);
    mix.butter = Math.round(rand() * 20);
    dials.heat = Math.round(rand() * 100);
    dials.fan = Math.round(rand() * 100);
    dials.steam = Math.round(rand() * 100);
    evenness = 40 + rand() * 50;
  };
  let attempts = 1;
  let round = 0;
  let rs: RoundState = freshRound(0);
  while (attempts <= maxAttempts) {
    if (round < 2) {
      const oven = round === 0 ? "test" : "service";
      while (canBake(rs, oven) && !goalMet(rs)) {
        shuffle();
        rs = afterBake(rs, runBake({ oven, mix, evenness, dials, seed: bakeSeed(attempts, rs) }), evenness);
      }
      if (goalMet(rs)) {
        round++;
        rs = freshRound(round);
      } else {
        attempts++;
        rs = freshRound(round);
      }
    } else {
      shuffle();
      if (juryBake(mix, evenness, dials, attempts).passed) return { won: true, attempts, mix, dials, evenness };
      attempts++;
      rs = freshRound(2);
    }
  }
  return { won: false, attempts, mix, dials, evenness };
}
