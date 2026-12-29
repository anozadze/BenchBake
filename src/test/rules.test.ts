import { describe, expect, it } from "vitest";
import { type Dials, type Mix, IDEAL_MIX, isRobust, mixScore, runBake } from "@/game/sim/bake";
import { hintBot, randomBot } from "@/game/sim/bots";
import { ROUNDS, juryBake, pickInsight, freshRound } from "@/game/sim/campaign";
import {
  type Level,
  type Protocol,
  INK_BUDGET,
  KITCHENS,
  STEPS,
  inkUsed,
  ringBake,
  starterProtocol,
  surpriseBake,
} from "@/game/sim/franchise";

const CENTRE: Dials = { heat: 58, fan: 70, steam: 60 };
const near = (d: number): Mix => ({
  chocolate: IDEAL_MIX.chocolate - d,
  flour: IDEAL_MIX.flour + d,
  eggs: IDEAL_MIX.eggs + d,
  butter: IDEAL_MIX.butter - d,
});

function allProtocols(dials: Dials): Protocol[] {
  const out: Protocol[] = [];
  const levels: Level[] = [0, 1, 2];
  for (const a of levels) for (const b of levels) for (const c of levels) for (const d of levels) for (const e of levels)
    out.push({ steps: { mix: a, spread: b, heat: c, air: d, time: e }, dials });
  return out;
}

describe("scoring shape", () => {
  it("the ideal mix reaches 90+ on all three ovens", () => {
    for (const oven of ["test", "service", "competition"] as const)
      expect(runBake({ oven, mix: IDEAL_MIX, evenness: 85, dials: CENTRE, seed: 1 }).mean).toBeGreaterThanOrEqual(90);
  });

  it("a mix within 5 points per ingredient still scores 75+ in the narrower 54–64 heat window", () => {
    const mix = near(5);
    for (let heat = 54; heat <= 64; heat += 2)
      for (const fan of [55, 70, 85])
        for (const steam of [50, 62, 75])
          for (const oven of ["service", "competition"] as const)
            for (let seed = 0; seed < 5; seed++) {
              const t = runBake({ oven, mix, evenness: 80, dials: { heat, fan, steam }, seed });
              expect(t.mean, `${oven} heat ${heat} fan ${fan} steam ${steam}`).toBeGreaterThanOrEqual(75);
            }
  });

  it("a real share of all combinations clears 60 on all three ovens, not a pinpoint", () => {
    let ok = 0;
    let all = 0;
    for (let d = 0; d <= 8; d += 2)
      for (let heat = 30; heat <= 90; heat += 5)
        for (let fan = 0; fan <= 100; fan += 20)
          for (let steam = 0; steam <= 100; steam += 25) {
            all++;
            const dials = { heat, fan, steam };
            const mix = near(d);
            if (
              (["test", "service", "competition"] as const).every(
                (oven) => runBake({ oven, mix, evenness: 80, dials, seed: 3 }).mean > 60,
              )
            )
              ok++;
          }
    expect(ok / all).toBeGreaterThan(0.08);
  });

  it("a piece loses points for its worst fault only", () => {
    const t = runBake({ oven: "competition", mix: IDEAL_MIX, evenness: 100, dials: { heat: 95, fan: 100, steam: 0 }, seed: 1 });
    for (const p of t.pieces) expect(p.score).toBeGreaterThanOrEqual(100 - 60);
  });

  it("the test oven flatters: a tray magnifies mix flaws, and only a spot-on mix carries over unchanged", () => {
    const at = (mix: Mix, oven: "test" | "service" | "competition") => runBake({ oven, mix, evenness: 100, dials: CENTRE, seed: 1 }).mean;
    expect(at(IDEAL_MIX, "test") - at(IDEAL_MIX, "service")).toBeLessThanOrEqual(1);
    for (const oven of ["service", "competition"] as const) {
      expect(at(near(4), "test") - at(near(4), oven)).toBeGreaterThanOrEqual(3);
      expect(at(near(5), "test") - at(near(5), oven)).toBeGreaterThan(at(near(4), "test") - at(near(4), oven));
    }
  });

  it("all three ovens are open in every round", () => {
    for (const r of ROUNDS) expect(r.ovens).toEqual(["test", "service", "competition"]);
  });
});

describe("simulated players", () => {
  it("a new player who follows the notes wins within 3 attempts in at least 8 of 10 runs", () => {
    let wins = 0;
    const runs = 300;
    for (let s = 0; s < runs; s++) {
      const r = hintBot(s);
      if (r.won && r.attempts <= 3) wins++;
    }
    expect(wins / runs).toBeGreaterThanOrEqual(0.8);
  });

  it("random dial-turning wins in fewer than 1 of 20 runs", () => {
    let wins = 0;
    const runs = 400;
    for (let s = 0; s < runs; s++) if (randomBot(s).won) wins++;
    expect(wins / runs).toBeLessThan(0.05);
  });
});

describe("certification", () => {
  it("a fragile recipe never certifies, across every protocol and every dial setting", () => {
    const fragile: Mix[] = [near(6), near(7), near(9), { chocolate: 28, flour: 40, eggs: 18, butter: 14 }, { chocolate: 52, flour: 24, eggs: 10, butter: 14 }];
    for (const mix of fragile) {
      expect(isRobust(mix)).toBe(false);
      for (let heat = 40; heat <= 76; heat += 2)
        for (const fan of [40, 60, 80, 100])
          for (const steam of [50, 65])
            for (const p of allProtocols({ heat, fan, steam }))
              for (const season of [1]) {
                const r = ringBake(mix, p, season);
                if (r.cert.certified) throw new Error(`certified: mix ${mixScore(mix)} heat ${heat} fan ${fan}`);
              }
    }
  }, 120_000);

  it("a robust recipe with centred numbers certifies once the four quirks are written out", () => {
    for (const mix of [IDEAL_MIX, near(2), near(4)]) {
      const p: Protocol = { steps: { mix: 1, spread: 2, heat: 2, air: 2, time: 2 }, dials: CENTRE };
      expect(inkUsed(p)).toBeLessThanOrEqual(INK_BUDGET);
      for (const season of [1, 2, 3]) expect(ringBake(mix, p, season).cert.certified).toBe(true);
    }
  });

  it("the starter protocol and any protocol with a loose main step do not certify", () => {
    expect(ringBake(IDEAL_MIX, starterProtocol(CENTRE), 1).cert.certified).toBe(false);
    for (const k of KITCHENS) {
      const p: Protocol = { steps: { mix: 2, spread: 2, heat: 2, air: 2, time: 2 }, dials: CENTRE };
      p.steps[k.main] = 1;
      expect(ringBake(IDEAL_MIX, p, 1).cert.certified, k.name).toBe(false);
    }
  });

  it("no protocol within the ink budget certifies by leaving the mix loose", () => {
    for (const p of allProtocols(CENTRE)) {
      if (inkUsed(p) > INK_BUDGET || p.steps.mix !== 0) continue;
      expect(ringBake(IDEAL_MIX, p, 1).cert.certified).toBe(false);
    }
  });

  it("every certified protocol also holds in the surprise kitchen", () => {
    for (const mix of [IDEAL_MIX, near(3)])
      for (const p of allProtocols(CENTRE)) {
        if (inkUsed(p) > INK_BUDGET) continue;
        if (ringBake(mix, p, 1).cert.certified) expect(surpriseBake(mix, p, 1).passed).toBe(true);
      }
  });

  it("a recipe the jury rejects is not a reference: no certification without a passing own tray", () => {
    const dials = { heat: 95, fan: 70, steam: 60 };
    expect(juryBake(IDEAL_MIX, 90, dials, 1).passed).toBe(false);
    for (const p of allProtocols(dials)) expect(ringBake(IDEAL_MIX, p, 1).cert.certified).toBe(false);
  });

  it("the jury's paddles vary but stay honest: each within +/-5 of the mean, their average the mean itself", () => {
    const dials = { heat: 58, fan: 70, steam: 60 };
    const same = juryBake(IDEAL_MIX, 85, dials, 1);
    const again = juryBake(IDEAL_MIX, 85, dials, 1);
    // the honest core is untouched and deterministic per attempt
    expect(again.means).toEqual(same.means);
    expect(again.mean).toBe(same.mean);
    expect(again.passed).toBe(same.passed);
    const triples = new Set<string>();
    const looks = new Set<string>();
    for (const [mix, evenness] of [[IDEAL_MIX, 85], [near(8), 60]] as [Mix, number][]) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const jury = juryBake(mix, evenness, dials, attempt);
        expect(jury.displayMeans).toHaveLength(3);
        for (const v of jury.displayMeans) expect(Math.abs(v - jury.mean)).toBeLessThanOrEqual(5.5);
        expect(jury.displayMeans.reduce((s, v) => s + v, 0) / 3).toBeCloseTo(jury.mean, 0);
        expect(jury.passed).toBe(jury.mean >= 70);
        // three clearly different judges: no shared colour combo, no shared hat
        const combos = jury.characters.map((c) => `${c.skin}|${c.hair}|${c.apron}|${c.shirt}`);
        expect(new Set(combos).size).toBe(3);
        expect(new Set(jury.characters.map((c) => c.hat)).size).toBe(3);
        triples.add(jury.displayMeans.join(","));
        looks.add(combos.join("#"));
      }
    }
    // paddles and line-up are redrawn from the palette on every call, so scores and faces vary
    expect(triples.size).toBeGreaterThanOrEqual(3);
    expect(looks.size).toBeGreaterThanOrEqual(3);
  });

  it("all steps are covered by the protocol", () => {
    expect(STEPS.length).toBe(5);
  });
});

// Owner report: a fast run that tuned in the service oven BEFORE the big oven
// must not be called a "went straight to the big oven" gambler.
test("gambler insight requires zero service bakes", () => {
  const tuned = { ...freshRound(1), serviceBakes: 1, competitionBakes: 1 };
  expect(pickInsight(tuned, null).kind).not.toBe("gambler");
  const straight = { ...freshRound(1), serviceBakes: 0, competitionBakes: 1 };
  expect(pickInsight(straight, null).kind).toBe("gambler");
});
