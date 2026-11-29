/**
 * M03 tests — store wiring (reducer, clock, insights).
 * Covers: setBatter clamping, the startRun → tick → tray lifecycle, the
 * Test Oven tray shape (1 baked center cell + 24 empty), cross-reducer
 * determinism (two identical runs → identical map), fudgy-vs-cakey direction
 * checks, recipe-score monotonicity toward IDEAL_RECIPE, and the
 * testRunInsights helper.
 */
import { describe, expect, it } from 'vitest';
import {
  CELL_COMMENTS,
  IDEAL_RECIPE,
  recipeScore,
  type BatterParams,
  type Tray,
} from './simulation';
import {
  TEST_RUN_SECONDS,
  gameReducer,
  initialState,
  testRunInsights,
  type GameAction,
  type GameState,
} from './store';

/* ---------------------------------------------------------------- helpers */

function batterOf(chocolate: number, flour: number, binder: number, evenness: number): BatterParams {
  return { chocolate, flour, binder, evenness };
}

/** Run a list of actions through a fresh reducer starting from `base`. */
function run(base: GameState, ...actions: GameAction[]): GameState {
  return actions.reduce(gameReducer, base);
}

/** Dispatch startRun + N ticks (countdown reaches 0 → tray lands). */
function completeRun(base: GameState, ...setup: GameAction[]): GameState {
  const ticks: GameAction[] = [];
  for (let i = 0; i < TEST_RUN_SECONDS; i++) ticks.push({ type: 'tick' });
  return run(base, ...setup, { type: 'startRun' }, ...ticks);
}

/** Dispatch setBatter for every knob, startRun, then ticks until the tray lands. */
function runBatter(batter: BatterParams): GameState {
  return run(
    initialState,
    { type: 'setBatter', key: 'chocolate', value: batter.chocolate },
    { type: 'setBatter', key: 'flour', value: batter.flour },
    { type: 'setBatter', key: 'binder', value: batter.binder },
    { type: 'setBatter', key: 'evenness', value: batter.evenness },
    { type: 'startRun' },
    ...Array.from({ length: TEST_RUN_SECONDS }, () => ({ type: 'tick' }) as GameAction),
  );
}

const FUDGY_BATTER = batterOf(55, 30, 15, 80); // lean = +25 → fudgy
const CAKEY_BATTER = batterOf(25, 60, 15, 80); // lean = −35 → cakey

/* --------------------------------------------------------- setBatter clamp */

describe('reducer: setBatter', () => {
  it('clamps values into 0–100 and leaves other knobs untouched', () => {
    const s1 = run(initialState, { type: 'setBatter', key: 'chocolate', value: 150 });
    expect(s1.batter.chocolate).toBe(100);
    expect(s1.batter.flour).toBe(initialState.batter.flour);
    expect(s1.batter.binder).toBe(initialState.batter.binder);
    expect(s1.batter.evenness).toBe(initialState.batter.evenness);

    const s2 = run(initialState, { type: 'setBatter', key: 'flour', value: -5 });
    expect(s2.batter.flour).toBe(0);
    expect(s2.batter.chocolate).toBe(initialState.batter.chocolate);
  });

  it('setBatter never clears the clock or the last tray', () => {
    const afterRun = completeRun(initialState, {
      type: 'setBatter',
      key: 'chocolate',
      value: 42,
    });
    const s = run(afterRun, { type: 'setBatter', key: 'evenness', value: 90 });
    expect(s.lastTray).not.toBeNull();
    expect(s.clock.durationSeconds).toBe(TEST_RUN_SECONDS);
  });
});

/* ------------------------------------------------------ run lifecycle/clock */

describe('reducer: startRun → tick → clearRun', () => {
  it('startRun arms the clock and keeps the previous tray visible', () => {
    const withTray = completeRun(initialState);
    const s = run(withTray, { type: 'startRun' });
    expect(s.clock).toEqual({
      running: true,
      secondsLeft: TEST_RUN_SECONDS,
      durationSeconds: TEST_RUN_SECONDS,
    });
    expect(s.lastTray).toBe(withTray.lastTray); // old tray not cleared yet
  });

  it('tick counts down while running and no-ops when idle', () => {
    const s1 = run(initialState, { type: 'startRun' }, { type: 'tick' });
    expect(s1.clock.secondsLeft).toBe(TEST_RUN_SECONDS - 1);
    expect(s1.clock.running).toBe(true);
    expect(s1.lastTray).toBeNull(); // not done yet

    const s2 = run(initialState, { type: 'tick' }, { type: 'tick' });
    expect(s2.clock.secondsLeft).toBe(0);
    expect(s2.clock.running).toBe(false);
    expect(s2.lastTray).toBeNull();
  });

  it('a full run: countdown reaches 0 → tray lands, center baked, 24 empty', () => {
    const s = completeRun(initialState);
    expect(s.clock).toEqual({ running: false, secondsLeft: 0, durationSeconds: TEST_RUN_SECONDS });
    const tray = s.lastTray;
    expect(tray).not.toBeNull();
    expect(tray!.oven).toBe('test');
    expect(tray!.cells).toHaveLength(25);

    const baked = tray!.cells.filter((cell) => cell.score !== null);
    expect(baked).toHaveLength(1);
    const center = tray!.cells[2 * 5 + 2];
    expect(center.row).toBe(2);
    expect(center.col).toBe(2);
    expect(center.score).not.toBeNull();
    expect(center.comment).not.toBeNull();
    expect(center.commentRevealed).toBe(true); // glass door: full insight

    tray!.cells.forEach((cell, i) => {
      if (i !== 2 * 5 + 2) {
        expect(cell.score).toBeNull();
        expect(cell.comment).toBeNull();
        expect(cell.commentRevealed).toBe(false);
      }
    });
    expect(tray!.diagnostics.bakedCells).toBe(1);
    expect(tray!.diagnostics.meanScore).toBe(center.score);
    // Test Oven is idealized: the score IS the recipe quality of the batter.
    expect(center.score).toBeCloseTo(recipeScore(s.batter), 5);
  });

  it('clearRun forgets the tray and idles the clock', () => {
    const withTray = completeRun(initialState);
    const s = run(withTray, { type: 'clearRun' });
    expect(s.lastTray).toBeNull();
    expect(s.clock).toEqual({ running: false, secondsLeft: 0, durationSeconds: 0 });
    expect(s.batter).toBe(withTray.batter); // batter survives
  });
});

/* -------------------------------------------------------------- determinism */

describe('determinism (two identical runs → identical map)', () => {
  it('two fresh reducers, same setBatter sequence, full run → deep-equal trays', () => {
    const sequence: GameAction[] = [
      { type: 'setBatter', key: 'chocolate', value: 48 },
      { type: 'setBatter', key: 'flour', value: 44 },
      { type: 'setBatter', key: 'binder', value: 18 },
      { type: 'setBatter', key: 'evenness', value: 66 },
      { type: 'startRun' },
      ...Array.from({ length: TEST_RUN_SECONDS }, () => ({ type: 'tick' }) as GameAction),
    ];
    const a = sequence.reduce(gameReducer, initialState);
    const b = sequence.reduce(gameReducer, initialState);
    expect(a.lastTray).not.toBeNull();
    expect(JSON.stringify(a.lastTray)).toBe(JSON.stringify(b.lastTray));
  });

  it('changing a batter knob changes the tray', () => {
    const a = completeRun(initialState);
    const b = completeRun(initialState, { type: 'setBatter', key: 'chocolate', value: 70 });
    expect(JSON.stringify(a.lastTray)).not.toBe(JSON.stringify(b.lastTray));
  });
});

/* ------------------------------------------------- fudgy vs cakey direction */

describe('fudgy vs cakey sanity (map moves in the expected direction)', () => {
  it('chocolate-heavy batter → fudgy comment; flour-heavy → cakey comment', () => {
    const fudgy = runBatter(FUDGY_BATTER);
    const cakey = runBatter(CAKEY_BATTER);

    const fudgyComment = fudgy.lastTray!.cells[12].comment;
    const cakeyComment = cakey.lastTray!.cells[12].comment;
    expect(fudgyComment).toBe(CELL_COMMENTS.fudgyJustRight);
    expect(cakeyComment).toBe(CELL_COMMENTS.cakeyJustRight);
    expect(fudgyComment).not.toBe(cakeyComment);
  });

  it('the recipe score rises as the batter approaches IDEAL_RECIPE', () => {
    // Test Oven has zero noise, so evenness cannot help: only the recipe
    // balance can move the score. Perfect balance → the best possible score.
    const ideal: BatterParams = { ...IDEAL_RECIPE, evenness: 80 };
    const mid = batterOf(50, 40, 20, 80);
    const wild = batterOf(85, 10, 5, 80);

    const scoreOf = (batter: BatterParams): number =>
      runBatter(batter).lastTray!.cells[12].score as number;

    const idealScore = scoreOf(ideal);
    const midScore = scoreOf(mid);
    const wildScore = scoreOf(wild);
    expect(idealScore).toBeGreaterThanOrEqual(midScore);
    expect(midScore).toBeGreaterThanOrEqual(wildScore);
    expect(idealScore).toBeGreaterThanOrEqual(95); // balanced mix ≈ perfect
    expect(wildScore).toBeLessThan(idealScore);
  });
});

/* ------------------------------------------------------------ insights helper */

describe('testRunInsights', () => {
  const trayFor = (batter: BatterParams): Tray => runBatter(batter).lastTray as Tray;

  it('returns 2–4 short insight strings for a normal run', () => {
    const insights = testRunInsights(initialState.batter, trayFor(initialState.batter));
    expect(insights.length).toBeGreaterThanOrEqual(2);
    expect(insights.length).toBeLessThanOrEqual(4);
    insights.forEach((line) => expect(line.length).toBeGreaterThan(0));
  });

  it('names the fudgy lean for a chocolate-heavy batter and off-balance for a wild one', () => {
    const fudgyInsights = testRunInsights(FUDGY_BATTER, trayFor(FUDGY_BATTER));
    expect(fudgyInsights.join(' ').toLowerCase()).toContain('fudgy');

    const wild = batterOf(85, 10, 5, 20);
    const wildInsights = testRunInsights(wild, trayFor(wild));
    expect(wildInsights.join(' ').toLowerCase()).toContain('balance');
    // Low evenness earns the spreading warning (Test Oven forgives, others won't).
    expect(wildInsights.join(' ')).toMatch(/spread/i);
  });

  it('falls back to a single honest line when nothing was baked', () => {
    const emptyTray: Tray = {
      oven: 'test',
      seed: 0,
      cells: Array.from({ length: 25 }, (_, i) => ({
        row: Math.floor(i / 5),
        col: i % 5,
        score: null,
        comment: null,
        commentRevealed: false,
      })),
      diagnostics: {
        bakedCells: 0,
        meanScore: null,
        scoreSpread: null,
        lowestScore: null,
        highestScore: null,
        commentCounts: {},
        rawCenterCount: 0,
        burntEdgeCount: 0,
        soggyBaseCount: 0,
      },
    };
    const insights = testRunInsights(initialState.batter, emptyTray);
    expect(insights).toHaveLength(1);
    expect(insights[0].toLowerCase()).toContain('empty');
  });
});
