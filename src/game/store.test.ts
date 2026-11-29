/**
 * M04 tests — store wiring (reducer, round clock, time economy, multi-oven).
 * Covers: setBatter/setOvenSetting clamping, per-oven run costs matching the
 * 1:3:10 ratio, budget deduction, unaffordable/busy no-ops, parallel runs,
 * tray landing per oven, comment visibility per oven (Test full / Service
 * partial / Competition none), newRound reset, and the round-state helpers.
 */
import { describe, expect, it } from 'vitest';
import {
  CELL_COMMENTS,
  IDEAL_RECIPE,
  ROUND_BUDGET,
  ROUND_TIME_RATIO,
  type BatterParams,
  type OvenKind,
  type Tray,
} from './simulation';
import {
  OVEN_RUN_SECONDS,
  ROUND_BUDGET_SECONDS,
  ROUND_UNIT_SECONDS,
  canRunAnyOven,
  canStartRun,
  gameReducer,
  initialState,
  isRoundOver,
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
function completeRun(base: GameState, oven: OvenKind, ...setup: GameAction[]): GameState {
  const ticks: GameAction[] = [];
  for (let i = 0; i < OVEN_RUN_SECONDS[oven]; i++) ticks.push({ type: 'tick' });
  return run(base, ...setup, { type: 'startRun', oven }, ...ticks);
}

/** Dispatch setBatter for every knob, then a full Test Oven run. */
function runBatter(batter: BatterParams): GameState {
  return run(
    initialState,
    { type: 'setBatter', key: 'chocolate', value: batter.chocolate },
    { type: 'setBatter', key: 'flour', value: batter.flour },
    { type: 'setBatter', key: 'binder', value: batter.binder },
    { type: 'setBatter', key: 'evenness', value: batter.evenness },
    { type: 'startRun', oven: 'test' },
    ...Array.from({ length: OVEN_RUN_SECONDS.test }, () => ({ type: 'tick' }) as GameAction),
  );
}

const FUDGY_BATTER = batterOf(55, 30, 15, 80); // lean = +25 → fudgy
const CAKEY_BATTER = batterOf(25, 60, 15, 80); // lean = −35 → cakey

/* ------------------------------------------------- setBatter / oven settings */

describe('reducer: setBatter and setOvenSetting', () => {
  it('clamps batter values into 0–100 and leaves other knobs untouched', () => {
    const s1 = run(initialState, { type: 'setBatter', key: 'chocolate', value: 150 });
    expect(s1.batter.chocolate).toBe(100);
    expect(s1.batter.flour).toBe(initialState.batter.flour);
    expect(s1.batter.binder).toBe(initialState.batter.binder);
    expect(s1.batter.evenness).toBe(initialState.batter.evenness);

    const s2 = run(initialState, { type: 'setBatter', key: 'flour', value: -5 });
    expect(s2.batter.flour).toBe(0);
    expect(s2.batter.chocolate).toBe(initialState.batter.chocolate);
  });

  it('clamps oven-setting values into 0–100, per oven, without touching the other oven', () => {
    const s = run(
      initialState,
      { type: 'setOvenSetting', oven: 'service', key: 'heat', value: 120 },
      { type: 'setOvenSetting', oven: 'service', key: 'fan', value: -3 },
      { type: 'setOvenSetting', oven: 'competition', key: 'humidity', value: 44 },
    );
    expect(s.ovenSettings.service.heat).toBe(100);
    expect(s.ovenSettings.service.fan).toBe(0);
    expect(s.ovenSettings.service.humidity).toBe(initialState.ovenSettings.service.humidity);
    expect(s.ovenSettings.competition.humidity).toBe(44);
    expect(s.ovenSettings.competition.heat).toBe(initialState.ovenSettings.competition.heat);
  });
});

/* ------------------------------------------------------- time economy (M04) */

describe('reducer: time economy', () => {
  it('oven run costs keep the 1 : 3 : 10 ratio in seconds', () => {
    expect(OVEN_RUN_SECONDS.test).toBe(ROUND_UNIT_SECONDS * ROUND_TIME_RATIO.test);
    expect(OVEN_RUN_SECONDS.service).toBe(ROUND_UNIT_SECONDS * ROUND_TIME_RATIO.service);
    expect(OVEN_RUN_SECONDS.competition).toBe(ROUND_UNIT_SECONDS * ROUND_TIME_RATIO.competition);
    expect(ROUND_BUDGET_SECONDS).toBe(ROUND_UNIT_SECONDS * ROUND_BUDGET);
    expect(initialState.clock).toEqual({
      secondsLeft: ROUND_BUDGET_SECONDS,
      durationSeconds: ROUND_BUDGET_SECONDS,
    });
  });

  it('startRun deducts the full oven cost from the shared round clock', () => {
    const s = run(initialState, { type: 'startRun', oven: 'service' });
    expect(s.clock.secondsLeft).toBe(ROUND_BUDGET_SECONDS - OVEN_RUN_SECONDS.service);
    expect(s.runs.service).toBe(OVEN_RUN_SECONDS.service);
  });

  it('three ovens can run in parallel, each with its own countdown', () => {
    const s = run(
      initialState,
      { type: 'startRun', oven: 'test' },
      { type: 'startRun', oven: 'service' },
      { type: 'startRun', oven: 'competition' },
    );
    expect(s.runs.test).toBe(OVEN_RUN_SECONDS.test);
    expect(s.runs.service).toBe(OVEN_RUN_SECONDS.service);
    expect(s.runs.competition).toBe(OVEN_RUN_SECONDS.competition);
    expect(s.clock.secondsLeft).toBe(
      ROUND_BUDGET_SECONDS - (OVEN_RUN_SECONDS.test + OVEN_RUN_SECONDS.service + OVEN_RUN_SECONDS.competition),
    ); // 1 Test + 2 Service + 1 Competition = 70s of the 150s budget
  });

  it('startRun is a no-op when the run is unaffordable or the oven is busy', () => {
    // Three finished Competition runs cost 150s = the whole budget; a fourth cannot fit.
    const c1 = completeRun(initialState, 'competition');
    const c2 = completeRun(c1, 'competition');
    const afterThree = completeRun(c2, 'competition');
    expect(afterThree.clock.secondsLeft).toBe(0);
    const s = run(afterThree, { type: 'startRun', oven: 'competition' });
    expect(s.clock).toBe(afterThree.clock);
    expect(s.runs).toBe(afterThree.runs);
    // …and a busy oven cannot be double-started either.
    const early = run(initialState, { type: 'startRun', oven: 'competition' });
    const s2 = run(early, { type: 'startRun', oven: 'competition' });
    expect(s2.runs.competition).toBe(OVEN_RUN_SECONDS.competition);
    expect(s2.clock.secondsLeft).toBe(early.clock.secondsLeft);
  });

  it('tick advances every in-flight countdown; idle tick is a no-op', () => {
    const idle = run(initialState, { type: 'tick' });
    expect(idle).toBe(initialState);

    const baking = run(initialState, { type: 'startRun', oven: 'test' }, { type: 'tick' });
    expect(baking.runs.test).toBe(OVEN_RUN_SECONDS.test - 1);
  });

  it('a finished countdown lands the tray in trays[oven] and selects it on the map', () => {
    const s = completeRun(initialState, 'service');
    const tray = s.trays.service;
    expect(tray).toBeDefined();
    expect(tray!.oven).toBe('service');
    expect(tray!.cells).toHaveLength(25);
    expect(s.lastOven).toBe('service');
    expect(s.runs.service).toBeUndefined();

    // A realistic tray: all 25 cells baked.
    expect(tray!.diagnostics.bakedCells).toBe(25);
  });

  it('the Service Oven run uses the player’s heat/humidity/fan settings', () => {
    const hot = completeRun(
      initialState,
      'service',
      { type: 'setOvenSetting', oven: 'service', key: 'heat', value: 100 },
      { type: 'setOvenSetting', oven: 'service', key: 'humidity', value: 0 },
      { type: 'setOvenSetting', oven: 'service', key: 'fan', value: 0 },
    );
    const cool = completeRun(
      initialState,
      'service',
      { type: 'setOvenSetting', oven: 'service', key: 'heat', value: 10 },
      { type: 'setOvenSetting', oven: 'service', key: 'humidity', value: 0 },
      { type: 'setOvenSetting', oven: 'service', key: 'fan', value: 0 },
    );
    // Hot oven: over-baked surfaces dominate. Cool oven: raw centers dominate.
    expect(hot.trays.service!.diagnostics.burntEdgeCount).toBeGreaterThan(0);
    expect(cool.trays.service!.diagnostics.rawCenterCount).toBeGreaterThan(0);
    expect(JSON.stringify(hot.trays.service)).not.toBe(JSON.stringify(cool.trays.service));
  });

  it('comment visibility is per-oven data: Test full, Service partial, Competition none', () => {
    const test = completeRun(initialState, 'test');
    const revealedTest = test.trays.test!.cells.filter((c) => c.commentRevealed);
    expect(revealedTest).toHaveLength(1); // the one baked piece, glass door

    const service = completeRun(initialState, 'service');
    const revealedService = service.trays.service!.cells.filter((c) => c.commentRevealed);
    // Seeded ~60% reveal rate: strictly between "none" and "all" for a 25-cell tray.
    expect(revealedService.length).toBeGreaterThan(0);
    expect(revealedService.length).toBeLessThan(25);

    const competition = completeRun(initialState, 'competition');
    expect(competition.trays.competition!.cells.every((c) => !c.commentRevealed)).toBe(true);
    // …but the tray itself is fully scored (map numbers stay visible).
    expect(competition.trays.competition!.diagnostics.bakedCells).toBe(25);
  });

  it('newRound resets the budget and clears trays; batter and settings survive', () => {
    const played = completeRun(initialState, 'competition');
    const s = run(
      played,
      { type: 'newRound' },
    );
    expect(s.clock).toEqual({
      secondsLeft: ROUND_BUDGET_SECONDS,
      durationSeconds: ROUND_BUDGET_SECONDS,
    });
    expect(s.trays).toEqual({});
    expect(s.lastOven).toBeNull();
    expect(s.runs).toEqual({});
    expect(s.batter).toBe(played.batter);
    expect(s.ovenSettings).toBe(played.ovenSettings);
  });
});

/* -------------------------------------------------- round-state helpers */

describe('round-state helpers', () => {
  it('isRoundOver is only true once the budget is fully spent', () => {
    expect(isRoundOver(initialState)).toBe(false);
    const s = run(initialState, { type: 'startRun', oven: 'competition' });
    expect(isRoundOver(s)).toBe(false); // 100s left
    // Three finished Competition runs = the whole budget, spent serially.
    const c1 = completeRun(initialState, 'competition');
    const c2 = completeRun(c1, 'competition');
    const over = completeRun(c2, 'competition');
    expect(over.clock.secondsLeft).toBe(0);
    expect(isRoundOver(over)).toBe(true);
  });

  it('canRunAnyOven tracks the cheapest oven against the remaining budget', () => {
    expect(canRunAnyOven(initialState)).toBe(true); // 150s left
    const s100 = completeRun(initialState, 'competition'); // 100 left, oven free again
    expect(canRunAnyOven(s100)).toBe(true);
    const s50 = completeRun(s100, 'competition'); // 50 left
    expect(canRunAnyOven(s50)).toBe(true); // a Test run still fits
    const s0 = completeRun(s50, 'competition'); // 0 left
    expect(s0.clock.secondsLeft).toBe(0);
    expect(canRunAnyOven(s0)).toBe(false); // nothing fits any more
  });

  it('canStartRun mirrors reducer acceptance exactly', () => {
    expect(canStartRun(initialState, 'competition')).toBe(true);
    const afterComp = run(initialState, { type: 'startRun', oven: 'competition' });
    // 100s left is affordable, but the oven is BUSY (one run per oven at a time).
    expect(canStartRun(afterComp, 'competition')).toBe(false);
    expect(canStartRun(afterComp, 'service')).toBe(true);
    // Not affordable: 0 left.
    expect(canStartRun({ ...initialState, clock: { secondsLeft: 0, durationSeconds: ROUND_BUDGET_SECONDS } }, 'test')).toBe(false);
  });
});

/* ------------------------------------------------------ determinism */

describe('determinism (two identical runs → identical map)', () => {
  it('two fresh reducers, same action sequence, full run → deep-equal trays', () => {
    const sequence: GameAction[] = [
      { type: 'setBatter', key: 'chocolate', value: 48 },
      { type: 'setBatter', key: 'flour', value: 44 },
      { type: 'setBatter', key: 'binder', value: 18 },
      { type: 'setBatter', key: 'evenness', value: 66 },
      { type: 'startRun', oven: 'test' },
      ...Array.from({ length: OVEN_RUN_SECONDS.test }, () => ({ type: 'tick' }) as GameAction),
    ];
    const a = sequence.reduce(gameReducer, initialState);
    const b = sequence.reduce(gameReducer, initialState);
    expect(a.trays.test).not.toBeNull();
    expect(JSON.stringify(a.trays.test)).toBe(JSON.stringify(b.trays.test));
  });

  it('changing a batter knob changes the tray', () => {
    const a = completeRun(initialState, 'test');
    const b = completeRun(initialState, 'test', { type: 'setBatter', key: 'chocolate', value: 70 });
    expect(JSON.stringify(a.trays.test)).not.toBe(JSON.stringify(b.trays.test));
  });
});

/* ------------------------------------------------- fudgy vs cakey direction */

describe('fudgy vs cakey sanity (map moves in the expected direction)', () => {
  it('chocolate-heavy batter → fudgy comment; flour-heavy → cakey comment', () => {
    const fudgy = runBatter(FUDGY_BATTER);
    const cakey = runBatter(CAKEY_BATTER);

    const fudgyComment = fudgy.trays.test!.cells[12].comment;
    const cakeyComment = cakey.trays.test!.cells[12].comment;
    expect(fudgyComment).toBe(CELL_COMMENTS.fudgyJustRight);
    expect(cakeyComment).toBe(CELL_COMMENTS.cakeyJustRight);
    expect(fudgyComment).not.toBe(cakeyComment);
  });

  it('the recipe score rises as the batter approaches IDEAL_RECIPE', () => {
    const ideal: BatterParams = { ...IDEAL_RECIPE, evenness: 80 };
    const mid = batterOf(50, 40, 20, 80);
    const wild = batterOf(85, 10, 5, 80);

    const scoreOf = (batter: BatterParams): number =>
      runBatter(batter).trays.test!.cells[12].score as number;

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
  const trayFor = (batter: BatterParams): Tray => runBatter(batter).trays.test as Tray;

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
