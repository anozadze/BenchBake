/**
 * M02 tests — deterministic simulation core.
 * Covers: determinism (same inputs + seed → byte-identical tray), oven-model
 * behavior (Test = one idealized center cell; Competition = no gauges; Service
 * = partial comment visibility), the fixed comment vocabulary, 0–100 scores,
 * the pacing budget ratios, and reachability/detectability of the three
 * failure states ("Test Oven Champion", "Competition Gambler", "Crowded Tray").
 */
import { describe, expect, it } from 'vitest';
import {
  CELL_COMMENTS,
  CRUMBLE_PENALTY_MAX,
  IDEAL_RECIPE,
  RECIPE_TOLERANCE,
  ROUND_BUDGET,
  ROUND_TIME_RATIO,
  OVEN_KNOBS,
  TRAY_SIZE_BY_OVEN,
  gridSizeOfTray,
  trayScoresOnGrid,
  traySize,
  effectiveOvenSettings,
  canAfford,
  crumblePenalty,
  detectCompetitionGambler,
  detectCrowdedTray,
  detectTestOvenChampion,
  deriveSeed,
  ovenTimeCost,
  recipeScore,
  runSimulation,
  timeLeft,
  type BatterParams,
  type OvenSettings,
  type RunRequest,
  type Tray,
} from './simulation';

/* ---------------------------------------------------------------- helpers */

const GOOD_BATTER: BatterParams = {
  chocolate: 48, // near-ideal balance → high recipe quality
  flour: 44,
  eggs: 9, // old binder 18, split by the M17 migration rule (9 + 9)
  butter: 9,
  evenness: 40,
};

const CALM_SETTINGS: OvenSettings = { heat: 55, humidity: 30, fan: 50 };

function serviceRun(overrides: Partial<RunRequest> = {}): RunRequest {
  return {
    batter: GOOD_BATTER,
    settings: CALM_SETTINGS,
    oven: 'service',
    seed: 12345,
    ...overrides,
  };
}

function allCells(tray: Tray) {
  return tray.cells;
}

/* ------------------------------------------------------------ determinism */

describe('determinism', () => {
  it('same inputs + seed → byte-identical tray (run twice)', () => {
    const req = serviceRun();
    const a = runSimulation(req);
    const b = runSimulation(req);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('determinism holds across varied inputs', () => {
    const cases: RunRequest[] = [
      serviceRun({ batter: { chocolate: 10, flour: 90, eggs: 25, butter: 25, evenness: 5 } }),
      serviceRun({
        settings: { heat: 90, humidity: 0, fan: 0 },
        serviceStress: 80,
      }),
      // Swapping the two binder-family knobs must change the tray (M17: they
      // are different ingredients now) while staying individually deterministic.
      serviceRun({ batter: { ...GOOD_BATTER, eggs: 12, butter: 13 } }),
      serviceRun({ batter: { ...GOOD_BATTER, eggs: 13, butter: 12 } }),
      { batter: GOOD_BATTER, settings: CALM_SETTINGS, oven: 'competition', seed: 7 },
      { batter: GOOD_BATTER, settings: CALM_SETTINGS, oven: 'test', seed: 7 },
    ];
    for (const req of cases) {
      const a = runSimulation(req);
      const b = runSimulation(req);
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    }
  });

  it('an omitted seed is derived from the inputs (still deterministic)', () => {
    const req: RunRequest = {
      batter: GOOD_BATTER,
      settings: CALM_SETTINGS,
      oven: 'service',
    };
    const a = runSimulation(req);
    const b = runSimulation(req);
    // the derived seed sees the EFFECTIVE settings (Service humidity is zeroed)
    expect(a.seed).toBe(deriveSeed(req.batter, effectiveOvenSettings(req.oven, req.settings), req.oven, 0));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('an explicit seed overrides the derived seed', () => {
    const req = serviceRun({ seed: 999 });
    expect(runSimulation(req).seed).toBe(999);
  });

  it('different inputs produce different trays', () => {
    const a = runSimulation(serviceRun());
    const b = runSimulation(
      serviceRun({ batter: { chocolate: 90, flour: 5, eggs: 3, butter: 2, evenness: 50 } }),
    );
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });
});

/* ------------------------------------------------------------- tray shape */

describe('tray shape and ranges', () => {
  it('returns an oven-sized row-major tray with 0–100 scores (Service 3×3, Competition 5×5)', () => {
    // Owner rebalance: the Service Oven bakes a 3×3 tray (9 positions).
    const tray = runSimulation(serviceRun());
    expect(TRAY_SIZE_BY_OVEN.service).toBe(3);
    expect(tray.cells).toHaveLength(9);
    expect(gridSizeOfTray(tray)).toBe(3);
    tray.cells.forEach((cell, i) => {
      expect(cell.row).toBe(Math.floor(i / 3));
      expect(cell.col).toBe(i % 3);
      if (cell.score !== null) {
        expect(cell.score).toBeGreaterThanOrEqual(0);
        expect(cell.score).toBeLessThanOrEqual(100);
        expect(Number.isFinite(cell.score)).toBe(true);
      }
    });
    expect(tray.diagnostics.bakedCells).toBe(9);
    // The Competition Kitchen keeps the large 5×5 tray.
    const big = runSimulation({ ...serviceRun(), oven: 'competition' });
    expect(big.cells).toHaveLength(25);
    expect(big.diagnostics.bakedCells).toBe(25);
  });

  it('comments always come from the fixed vocabulary', () => {
    const vocabulary = new Set<string>(Object.values(CELL_COMMENTS));
    const trays = [
      runSimulation(serviceRun()),
      runSimulation(serviceRun({ oven: 'competition' } as Partial<RunRequest>)),
      runSimulation({ batter: GOOD_BATTER, settings: CALM_SETTINGS, oven: 'test', seed: 1 }),
      runSimulation(
        serviceRun({
          batter: { chocolate: 70, flour: 70, eggs: 10, butter: 10, evenness: 20 },
          settings: { heat: 40, humidity: 60, fan: 0 },
          serviceStress: 90,
        }),
      ),
    ];
    for (const tray of trays) {
      for (const cell of allCells(tray)) {
        if (cell.comment !== null) expect(vocabulary.has(cell.comment)).toBe(true);
      }
    }
  });

  it('no chemistry or science terms in any comment', () => {
    const banned = /catalyst|ionomer|support|diffus|electrod|por|mass transport|flood/i;
    const vocabulary = Object.values(CELL_COMMENTS).join(' ');
    expect(banned.test(vocabulary)).toBe(false);
  });
});

/* ----------------------------------------------------------- oven models */

describe('oven models', () => {
  it('Test Oven: bakes only the idealized center cell, ignores settings, full insight', () => {
    const settings: OvenSettings = { heat: 100, humidity: 100, fan: 100 };
    const batter: BatterParams = { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 100 };
    const tray = runSimulation({ batter, settings, oven: 'test', seed: 42 });

    const nonCenter = tray.cells.filter((c) => !(c.row === 2 && c.col === 2));
    expect(nonCenter).toHaveLength(24);
    for (const cell of nonCenter) {
      expect(cell.score).toBeNull();
      expect(cell.comment).toBeNull();
    }

    const center = tray.cells[2 * traySize('test') + 2];
    expect(center.score).toBeCloseTo(recipeScore(batter), 10); // idealized: pure recipe quality
    expect(center.commentRevealed).toBe(true); // glass door: full insight

    // Settings are irrelevant to the idealized piece (self-regulating oven).
    const other = runSimulation({
      batter,
      settings: { heat: 0, humidity: 0, fan: 0 },
      oven: 'test',
      seed: 42,
    });
    expect(other.cells[2 * traySize('test') + 2].score).toBe(center.score);
  });

  it('Competition Kitchen: realistic tray but NO gauges — zero comments revealed', () => {
    const tray = runSimulation({ batter: GOOD_BATTER, settings: CALM_SETTINGS, oven: 'competition', seed: 99 });
    expect(tray.diagnostics.bakedCells).toBe(25);
    expect(tray.cells.every((c) => c.commentRevealed === false)).toBe(true);
  });

  it('Service Oven: partial comment visibility (some but not all revealed)', () => {
    const tray = runSimulation(serviceRun());
    const revealed = tray.cells.filter((c) => c.commentRevealed).length;
    expect(revealed).toBeGreaterThan(0);
    expect(revealed).toBeLessThan(tray.diagnostics.bakedCells);
    // Visibility is reproducible too.
    expect(runSimulation(serviceRun()).cells.map((c) => c.commentRevealed)).toEqual(
      tray.cells.map((c) => c.commentRevealed),
    );
  });

  it('perfect evenness removes cell noise (same ring → same score)', () => {
    const even = runSimulation(serviceRun({ batter: { ...GOOD_BATTER, evenness: 100 } }));
    // Noise amplitude is exactly 0, so cells only differ by edge distance:
    // cells in the same ring must have byte-identical scores.
    const size = traySize('service'); // 3×3 Service tray → rings 0 (edge) and 1 (center)
    const byRing = new Map<number, number[]>();
    for (const cell of even.cells) {
      const ring = Math.min(cell.row, cell.col, size - 1 - cell.row, size - 1 - cell.col);
      byRing.set(ring, [...(byRing.get(ring) ?? []), cell.score as number]);
    }
    for (const scores of byRing.values()) {
      expect(new Set(scores).size).toBe(1);
    }
    expect(byRing.size).toBe(2); // edge ring + center on a 3×3 tray
  });
});

/* ------------------------------------------------------- pacing constants */

describe('pacing budget (ratios only, no absolute minutes)', () => {
  it('oven time costs follow the 1 : 3 : 10 ratio (owner 2026-11-29): 30/10/3 runs per round', () => {
    expect(ovenTimeCost('test')).toBe(ROUND_TIME_RATIO.test); // 1
    expect(ovenTimeCost('service')).toBe(ROUND_TIME_RATIO.service); // 3
    expect(ovenTimeCost('competition')).toBe(ROUND_TIME_RATIO.competition); // 10
    expect(ROUND_BUDGET).toBe(30);
    expect(timeLeft(0)).toBe(30);
    expect(timeLeft(ROUND_BUDGET + 5)).toBe(0);
    expect(canAfford('competition', 20)).toBe(true); // 20 + 10 = 30 fits exactly
    expect(canAfford('competition', 21)).toBe(false);
  });
});

/* --------------------------------------------------------- failure states */

describe('failure states are reachable and detectable', () => {
  it('"Test Oven Champion": perfect miniature, collapsed Competition tray', () => {
    const batter: BatterParams = { chocolate: 48, flour: 44, eggs: 9, butter: 9, evenness: 40 };
    // Precision piece: near-perfect.
    const testTray = runSimulation({ batter, settings: CALM_SETTINGS, oven: 'test', seed: 1 });
    expect(testTray.diagnostics.meanScore ?? 0).toBeGreaterThanOrEqual(85);
    // Skipped straight to the big kitchen, cranked the heat blind (no gauges).
    const competitionTray = runSimulation({
      batter,
      settings: { heat: 90, humidity: 0, fan: 0 },
      oven: 'competition',
      seed: 1,
    });
    expect(detectTestOvenChampion(testTray, competitionTray)).toBe(true);
  });

  it('"Test Oven Champion" is not flagged when the Competition tray holds up', () => {
    const batter: BatterParams = { chocolate: 48, flour: 44, eggs: 9, butter: 9, evenness: 80 };
    const testTray = runSimulation({ batter, settings: CALM_SETTINGS, oven: 'test', seed: 1 });
    const competitionTray = runSimulation({
      batter,
      settings: { heat: 55, humidity: 30, fan: 50 },
      oven: 'competition',
      seed: 1,
    });
    expect(detectTestOvenChampion(testTray, competitionTray)).toBe(false);
  });

  it('"Crowded Tray": rushed, untuned Service Oven run → raw, uneven tray', () => {
    const req = serviceRun({
      batter: { chocolate: 80, flour: 80, eggs: 10, butter: 10, evenness: 30 }, // dense, untuned
      // humidity is inert on the Service Oven since the rebalance (competition-only
      // knob) — the cold oven + rush alone must produce the raw tray:
      settings: { heat: 0, humidity: 100, fan: 0 },
      serviceStress: 85, // the dinner rush
    });
    const tray = runSimulation(req);
    expect(tray.diagnostics.rawCenterCount).toBeGreaterThanOrEqual(5);
    expect(tray.diagnostics.meanScore ?? 100).toBeLessThanOrEqual(60);
    expect(detectCrowdedTray(req, tray)).toBe(true);
  });

  it('"Crowded Tray" is not flagged for a calm, tuned run', () => {
    const req = serviceRun(); // stress 0
    expect(detectCrowdedTray(req, runSimulation(req))).toBe(false);
  });

  it('"Competition Gambler": time burned on big-oven runs, nothing learned', () => {
    // Two Competition runs = 20 of 30 budget units spent (≥ 60% spent and
    // time share) with zero diagnostic runs — the economy's real worst case
    // under the owner's 1:3:10 / 30-unit budget.
    expect(detectCompetitionGambler({ competition: 2 })).toBe(true);
  });

  it('"Competition Gambler" is not flagged when learning happened or no gamble', () => {
    expect(detectCompetitionGambler({ competition: 2, service: 1 })).toBe(false); // diagnosed via Service
    expect(detectCompetitionGambler({ competition: 1, test: 1 })).toBe(false); // budget mostly left
    expect(detectCompetitionGambler({ service: 3, test: 1 })).toBe(false); // no gamble at all
  });
});

/* ---------------------------------------------- M17: butter & eggs split */

describe('M17 butter/eggs split — per-knob effects', () => {
  const TUNED: OvenSettings = { heat: 50, humidity: 0, fan: 100 };

  it('recipeScore: the exact four-knob ideal is perfect; rebalancing the pair costs score', () => {
    expect(recipeScore({ ...IDEAL_RECIPE, evenness: 100 })).toBe(100);
    // Same total binder-family mass, wrong split → no longer perfect.
    const swapped: BatterParams = {
      chocolate: IDEAL_RECIPE.chocolate,
      flour: IDEAL_RECIPE.flour,
      eggs: IDEAL_RECIPE.butter,
      butter: IDEAL_RECIPE.eggs,
      evenness: 100,
    };
    expect(recipeScore(swapped)).toBeLessThan(100);
    expect(recipeScore(swapped)).toBeGreaterThan(0);
    // And every per-unit move away from the ideal pair costs the same slice.
    const oneOff: BatterParams = { ...IDEAL_RECIPE, eggs: IDEAL_RECIPE.eggs + 1, evenness: 100 };
    expect(recipeScore({ ...IDEAL_RECIPE, evenness: 100 }) - recipeScore(oneOff)).toBeCloseTo(
      100 / 4 / RECIPE_TOLERANCE,
      10,
    );
  });

  it('crumblePenalty: driven by the EGG deficit only, capped, butter-blind', () => {
    expect(crumblePenalty({ ...IDEAL_RECIPE, evenness: 100 })).toBe(0);
    expect(
      crumblePenalty({ ...IDEAL_RECIPE, eggs: 0, butter: 13, evenness: 100 }),
    ).toBe(CRUMBLE_PENALTY_MAX);
    const half = crumblePenalty({ ...IDEAL_RECIPE, eggs: 6, butter: 13, evenness: 100 });
    expect(half).toBeCloseTo(CRUMBLE_PENALTY_MAX / 2, 10);
    // Butter wets, it does not glue: crumble ignores it entirely.
    expect(
      crumblePenalty({ ...IDEAL_RECIPE, eggs: 6, butter: 30, evenness: 100 }),
    ).toBe(half);
  });

  it('eggs starved → "falls apart" comments appear and the tray scores worse', () => {
    const base: BatterParams = { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 100 };
    const starved = runSimulation({
      batter: { ...base, eggs: 0 },
      settings: TUNED,
      oven: 'service',
      seed: 11,
    });
    const healthy = runSimulation({ batter: base, settings: TUNED, oven: 'service', seed: 11 });
    expect(
      starved.cells.some((c) => c.comment === CELL_COMMENTS.fallsApart),
    ).toBe(true);
    expect(
      healthy.cells.some((c) => c.comment === CELL_COMMENTS.fallsApart),
    ).toBe(false);
    expect(starved.diagnostics.meanScore ?? 0).toBeLessThan(healthy.diagnostics.meanScore ?? 0);
  });

  it('butter rich + wet air + under-baked → soggy-base pressure (wet share uses butter only)', () => {
    // Short-but-not-raw interior (13.2 < RAW_CENTER_COMMENT_MIN 15), humid
    // air; only the butter-heavy batter crosses SOGGY_COMMENT_MIN. Humidity
    // is a Competition-only knob since the rebalance, so this runs in the
    // big oven (5×5, where the steam dial still lives).
    const dense: BatterParams = { chocolate: 40, flour: 60, eggs: 12, butter: 0, evenness: 100 };
    const wetAir: OvenSettings = { heat: 72, humidity: 100, fan: 50 };
    const lean = runSimulation({ batter: dense, settings: wetAir, oven: 'competition', seed: 5 });
    const rich = runSimulation({
      batter: { ...dense, butter: 40 },
      settings: wetAir,
      oven: 'competition',
      seed: 5,
    });
    const soggy = (t: Tray) => t.cells.filter((c) => c.comment === CELL_COMMENTS.soggyBase).length;
    expect(soggy(rich)).toBeGreaterThan(soggy(lean));
    expect(soggy(lean)).toBe(0); // no butter, no flooding — the old combined knob hid this
  });

  it('butter flow relief: at a marginal bake, more butter bakes the tray through', () => {
    // fan 0 maximizes the interior-lag difference: the lean tray's center
    // crosses RAW_CENTER_COMMENT_MIN (15), the buttery one stays gooey.
    const dense: BatterParams = { chocolate: 40, flour: 60, eggs: 12, butter: 0, evenness: 100 };
    const marginal: OvenSettings = { heat: 55, humidity: 0, fan: 0 };
    const lean = runSimulation({ batter: dense, settings: marginal, oven: 'service', seed: 9 });
    const rich = runSimulation({
      batter: { ...dense, butter: 30 },
      settings: marginal,
      oven: 'service',
      seed: 9,
    });
    const raw = (t: Tray) => t.cells.filter((c) => c.comment === CELL_COMMENTS.rawCenter).length;
    expect(raw(rich)).toBeLessThan(raw(lean));
  });

  it('split determinism: identical 4-knob inputs → identical tray; swapped pair → different tray', () => {
    const a: BatterParams = { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 80 };
    const b: BatterParams = { chocolate: 40, flour: 35, eggs: 13, butter: 12, evenness: 80 };
    const t1 = runSimulation({ batter: a, settings: TUNED, oven: 'service', seed: 3 });
    const t2 = runSimulation({ batter: a, settings: TUNED, oven: 'service', seed: 3 });
    const t3 = runSimulation({ batter: b, settings: TUNED, oven: 'service', seed: 3 });
    expect(JSON.stringify(t1)).toBe(JSON.stringify(t2));
    expect(JSON.stringify(t1)).not.toBe(JSON.stringify(t3));
  });
});

/* ------------------------------------- "Service oven 3×3 + humidity rebalance" */

describe('rebalance: per-oven tray sizes and knob sets', () => {
  it('OVEN_KNOBS: Service has heat + fan only; Competition keeps humidity; Test none', () => {
    expect([...OVEN_KNOBS.service]).toEqual(['heat', 'fan']);
    expect([...OVEN_KNOBS.competition]).toEqual(['heat', 'humidity', 'fan']);
    expect(OVEN_KNOBS.test).toHaveLength(0);
  });

  it('humidity is inert outside the Competition Kitchen: identical Service trays and seeds', () => {
    const dry = serviceRun({ settings: { heat: 55, humidity: 0, fan: 50 }, seed: 777 });
    const wet = serviceRun({ settings: { heat: 55, humidity: 100, fan: 50 }, seed: 777 });
    expect(JSON.stringify(runSimulation(wet))).toBe(JSON.stringify(runSimulation(dry)));
    // …also without an explicit seed: the derived seed must not see the value.
    const a = serviceRun({ settings: { heat: 55, humidity: 0, fan: 50 } });
    const b = serviceRun({ settings: { heat: 55, humidity: 100, fan: 50 } });
    delete a.seed;
    delete b.seed;
    expect(runSimulation(a).seed).toBe(runSimulation(b).seed);
    expect(JSON.stringify(runSimulation(a))).toBe(JSON.stringify(runSimulation(b)));
  });

  it('humidity still matters in the Competition Kitchen', () => {
    const batter: BatterParams = { ...GOOD_BATTER, evenness: 80 };
    const dry = runSimulation({ batter, settings: { heat: 60, humidity: 0, fan: 50 }, oven: 'competition', seed: 42 });
    const wet = runSimulation({ batter, settings: { heat: 60, humidity: 100, fan: 50 }, oven: 'competition', seed: 42 });
    expect(JSON.stringify(dry)).not.toBe(JSON.stringify(wet));
  });

  it('trayScoresOnGrid: identity at the same size; center-out sampling when reducing 5×5 → 3×3', () => {
    const tray = runSimulation({ batter: GOOD_BATTER, settings: CALM_SETTINGS, oven: 'competition', seed: 99 });
    expect(trayScoresOnGrid(tray, 5)).toEqual(tray.cells.map((c) => c.score));
    const reduced = trayScoresOnGrid(tray, 3);
    expect(reduced).toHaveLength(9);
    // 5→3 samples source rows/cols {0, 2, 4}: corner↔corner, center↔center.
    const src = (r: number, c: number) => tray.cells[r * 5 + c].score as number;
    expect(reduced[1 * 3 + 1]).toBe(src(2, 2)); // center ↔ center
    expect(reduced[0]).toBe(src(0, 0)); // corner ↔ corner
    expect(reduced[2]).toBe(src(0, 4)); // edge-mid ↔ edge-mid
  });
});
