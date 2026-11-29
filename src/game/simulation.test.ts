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
  ROUND_BUDGET,
  ROUND_TIME_RATIO,
  TRAY_SIZE,
  canAfford,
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
  binder: 18,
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
      serviceRun({ batter: { chocolate: 10, flour: 90, binder: 50, evenness: 5 } }),
      serviceRun({
        settings: { heat: 90, humidity: 0, fan: 0 },
        serviceStress: 80,
      }),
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
    expect(a.seed).toBe(deriveSeed(req.batter, req.settings, req.oven, 0));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('an explicit seed overrides the derived seed', () => {
    const req = serviceRun({ seed: 999 });
    expect(runSimulation(req).seed).toBe(999);
  });

  it('different inputs produce different trays', () => {
    const a = runSimulation(serviceRun());
    const b = runSimulation(
      serviceRun({ batter: { chocolate: 90, flour: 5, binder: 5, evenness: 50 } }),
    );
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });
});

/* ------------------------------------------------------------- tray shape */

describe('tray shape and ranges', () => {
  it('returns a 5×5 row-major tray with 0–100 scores', () => {
    const tray = runSimulation(serviceRun());
    expect(tray.cells).toHaveLength(TRAY_SIZE * TRAY_SIZE);
    tray.cells.forEach((cell, i) => {
      expect(cell.row).toBe(Math.floor(i / TRAY_SIZE));
      expect(cell.col).toBe(i % TRAY_SIZE);
      if (cell.score !== null) {
        expect(cell.score).toBeGreaterThanOrEqual(0);
        expect(cell.score).toBeLessThanOrEqual(100);
        expect(Number.isFinite(cell.score)).toBe(true);
      }
    });
    expect(tray.diagnostics.bakedCells).toBe(25);
  });

  it('comments always come from the fixed vocabulary', () => {
    const vocabulary = new Set<string>(Object.values(CELL_COMMENTS));
    const trays = [
      runSimulation(serviceRun()),
      runSimulation(serviceRun({ oven: 'competition' } as Partial<RunRequest>)),
      runSimulation({ batter: GOOD_BATTER, settings: CALM_SETTINGS, oven: 'test', seed: 1 }),
      runSimulation(
        serviceRun({
          batter: { chocolate: 70, flour: 70, binder: 20, evenness: 20 },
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
    const batter: BatterParams = { chocolate: 40, flour: 35, binder: 25, evenness: 100 };
    const tray = runSimulation({ batter, settings, oven: 'test', seed: 42 });

    const nonCenter = tray.cells.filter((c) => !(c.row === 2 && c.col === 2));
    expect(nonCenter).toHaveLength(24);
    for (const cell of nonCenter) {
      expect(cell.score).toBeNull();
      expect(cell.comment).toBeNull();
    }

    const center = tray.cells[2 * TRAY_SIZE + 2];
    expect(center.score).toBeCloseTo(recipeScore(batter), 10); // idealized: pure recipe quality
    expect(center.commentRevealed).toBe(true); // glass door: full insight

    // Settings are irrelevant to the idealized piece (self-regulating oven).
    const other = runSimulation({
      batter,
      settings: { heat: 0, humidity: 0, fan: 0 },
      oven: 'test',
      seed: 42,
    });
    expect(other.cells[2 * TRAY_SIZE + 2].score).toBe(center.score);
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
    const byRing = new Map<number, number[]>();
    for (const cell of even.cells) {
      const ring = Math.min(cell.row, cell.col, 4 - cell.row, 4 - cell.col);
      byRing.set(ring, [...(byRing.get(ring) ?? []), cell.score as number]);
    }
    for (const scores of byRing.values()) {
      expect(new Set(scores).size).toBe(1);
    }
    expect(byRing.size).toBe(3); // edge ring, middle ring, center
  });
});

/* ------------------------------------------------------- pacing constants */

describe('pacing budget (ratios only, no absolute minutes)', () => {
  it('oven time costs follow the 1 : 3 : 10 ratio (owner 2026-11-29): 30/10/3 runs per round', () => {
    expect(ovenTimeCost('test')).toBe(ROUND_TIME_RATIO.test); // 1
    expect(ovenTimeCost('service')).toBe(ROUND_TIME_RATIO.service); // 3
    expect(ovenTimeCost('competition')).toBe(ROUND_TIME_RATIO.competition); // 10
    expect(ROUND_BUDGET).toBe(30);
    expect(ROUND_BUDGET / ovenTimeCost('test')).toBe(30); // 30× Test fits
    expect(ROUND_BUDGET / ovenTimeCost('service')).toBe(10); // 10× Service fits
    expect(ROUND_BUDGET / ovenTimeCost('competition')).toBe(3); // 3× Competition fits
    expect(timeLeft(0)).toBe(30);
    expect(timeLeft(ROUND_BUDGET + 5)).toBe(0);
    expect(canAfford('competition', 20)).toBe(true); // 20 + 10 = 30 fits exactly
    expect(canAfford('competition', 21)).toBe(false);
  });
});

/* --------------------------------------------------------- failure states */

describe('failure states are reachable and detectable', () => {
  it('"Test Oven Champion": perfect miniature, collapsed Competition tray', () => {
    const batter: BatterParams = { chocolate: 48, flour: 44, binder: 18, evenness: 40 };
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
    const batter: BatterParams = { chocolate: 48, flour: 44, binder: 18, evenness: 80 };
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
      batter: { chocolate: 80, flour: 80, binder: 20, evenness: 30 }, // dense, untuned
      settings: { heat: 54, humidity: 50, fan: 0 },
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
    // Three Competition runs (3 × 10 = the whole 30-unit budget), no diagnostics.
    expect(detectCompetitionGambler({ competition: 3 })).toBe(true);
  });

  it('"Competition Gambler" is not flagged when time is left or learning happened', () => {
    expect(detectCompetitionGambler({ competition: 2 })).toBe(false); // budget not exhausted
    expect(detectCompetitionGambler({ competition: 3, service: 1 })).toBe(false); // diagnosed via Service
    expect(detectCompetitionGambler({ service: 3, test: 1 })).toBe(false); // no gamble at all
  });
});
