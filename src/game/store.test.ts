/**
 * M04 tests — store wiring (reducer, round clock, time economy, multi-oven).
 * Covers: setBatter/setOvenSetting clamping, per-oven run costs matching the
 * 1:3:10 ratio, budget deduction, unaffordable/busy no-ops, parallel runs,
 * tray landing per oven, comment visibility per oven (Test full / Service
 * partial / Competition none), newRound reset, and the round-state helpers.
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  CELL_COMMENTS,
  IDEAL_RECIPE,
  ROUND_TIME_RATIO,
  runSimulation,
  type BatterParams,
  type OvenKind,
  type Tray,
} from './simulation';
import { juryVerdict } from './jury';
import { ROUND_BUDGET } from './simulation';
import {
  OVEN_RUN_SECONDS,
  ROUND_BUDGET_SECONDS,
  ROUND_UNIT_SECONDS,
  canRunAnyOven,
  canStartRun,
  createInitialState,
  currentRound,
  getTurboFactor,
  parseTurboFactor,
  setTurboFactor,
  gameReducer,
  isRoundOver,
  testRunInsights,
  coerceGameState,
  type GameAction,
  type GameState,
} from './store';
import { DEFAULT_AVATAR, PRESETS } from './avatar';

/* ---------------------------------------------------------------- helpers */

function batterOf(
  chocolate: number,
  flour: number,
  eggs: number,
  butter: number,
  evenness: number,
): BatterParams {
  return { chocolate, flour, eggs, butter, evenness };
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
    createInitialState(),
    { type: 'setBatter', key: 'chocolate', value: batter.chocolate },
    { type: 'setBatter', key: 'flour', value: batter.flour },
    { type: 'setBatter', key: 'eggs', value: batter.eggs },
    { type: 'setBatter', key: 'butter', value: batter.butter },
    { type: 'setBatter', key: 'evenness', value: batter.evenness },
    { type: 'startRun', oven: 'test' },
    ...Array.from({ length: OVEN_RUN_SECONDS.test }, () => ({ type: 'tick' }) as GameAction),
  );
}

const FUDGY_BATTER = batterOf(55, 30, 7, 8, 80); // lean = +25 → fudgy
const CAKEY_BATTER = batterOf(25, 60, 7, 8, 80); // lean = −35 → cakey

/* ------------------------------------------------- setBatter / oven settings */

describe('reducer: setBatter and setOvenSetting', () => {
  it('clamps batter values into 0–100 and leaves other knobs untouched', () => {
    const s1 = run(createInitialState(), { type: 'setBatter', key: 'chocolate', value: 150 });
    expect(s1.batter.chocolate).toBe(100);
    expect(s1.batter.flour).toBe(createInitialState().batter.flour);
    expect(s1.batter.eggs).toBe(createInitialState().batter.eggs);
    expect(s1.batter.butter).toBe(createInitialState().batter.butter);
    expect(s1.batter.evenness).toBe(createInitialState().batter.evenness);

    const s2 = run(createInitialState(), { type: 'setBatter', key: 'flour', value: -5 });
    expect(s2.batter.flour).toBe(0);
    expect(s2.batter.chocolate).toBe(createInitialState().batter.chocolate);
  });

  it('clamps oven-setting values into 0–100, per oven, without touching the other oven', () => {
    const s = run(
      createInitialState(),
      { type: 'setOvenSetting', oven: 'service', key: 'heat', value: 120 },
      { type: 'setOvenSetting', oven: 'service', key: 'fan', value: -3 },
      { type: 'setOvenSetting', oven: 'competition', key: 'humidity', value: 44 },
    );
    expect(s.ovenSettings.service.heat).toBe(100);
    expect(s.ovenSettings.service.fan).toBe(0);
    expect(s.ovenSettings.competition.humidity).toBe(44);
    expect(s.ovenSettings.competition.heat).toBe(createInitialState().ovenSettings.competition.heat);
  });

  it('humidity rebalance: the Service Oven has no steam knob — humidity sets on it are a no-op, Competition keeps it', () => {
    const initial = createInitialState();
    expect(initial.ovenSettings.service.humidity).toBe(0); // dropped knob starts at 0
    expect(initial.ovenSettings.competition.humidity).toBe(30); // big oven keeps its steam dial
    const s = run(
      initial,
      { type: 'setOvenSetting', oven: 'service', key: 'humidity', value: 88 },
      { type: 'setOvenSetting', oven: 'competition', key: 'humidity', value: 88 },
    );
    expect(s.ovenSettings.service.humidity).toBe(0); // no-op: the knob does not exist
    expect(s.ovenSettings.competition.humidity).toBe(88);
  });
});

/* ------------------------------------------------------- time economy (M04) */

describe('reducer: time economy', () => {
  it('oven run costs keep the 1 : 3 : 10 ratio in seconds', () => {
    expect(OVEN_RUN_SECONDS.test).toBe(ROUND_UNIT_SECONDS * ROUND_TIME_RATIO.test);
    expect(OVEN_RUN_SECONDS.service).toBe(ROUND_UNIT_SECONDS * ROUND_TIME_RATIO.service);
    expect(OVEN_RUN_SECONDS.competition).toBe(ROUND_UNIT_SECONDS * ROUND_TIME_RATIO.competition);
    expect(ROUND_BUDGET_SECONDS).toBe(ROUND_UNIT_SECONDS * ROUND_BUDGET); // 5s × 30 = 150
    expect(createInitialState().clock).toEqual({
      secondsLeft: ROUND_BUDGET_SECONDS,
      durationSeconds: ROUND_BUDGET_SECONDS,
    });
  });

  it('startRun deducts the full oven cost from the shared round clock', () => {
    const s = run(createInitialState(), { type: 'startRun', oven: 'service' });
    expect(s.clock.secondsLeft).toBe(ROUND_BUDGET_SECONDS - OVEN_RUN_SECONDS.service);
    expect(s.runs.service).toBe(OVEN_RUN_SECONDS.service);
  });

  it('three ovens can run in parallel, each with its own countdown', () => {
    const s = run(
      createInitialState(),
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
    const c1 = completeRun(createInitialState(), 'competition');
    const c2 = completeRun(c1, 'competition');
    const afterThree = completeRun(c2, 'competition');
    expect(afterThree.clock.secondsLeft).toBe(0);
    const s = run(afterThree, { type: 'startRun', oven: 'competition' });
    expect(s.clock).toBe(afterThree.clock);
    expect(s.runs).toBe(afterThree.runs);
    // …and a busy oven cannot be double-started either.
    const early = run(createInitialState(), { type: 'startRun', oven: 'competition' });
    const s2 = run(early, { type: 'startRun', oven: 'competition' });
    expect(s2.runs.competition).toBe(OVEN_RUN_SECONDS.competition);
    expect(s2.clock.secondsLeft).toBe(early.clock.secondsLeft);
  });

  it('tick advances every in-flight countdown; idle tick is a no-op', () => {
    const base = createInitialState();
    const idle = run(base, { type: 'tick' });
    expect(idle).toBe(base);

    const baking = run(createInitialState(), { type: 'startRun', oven: 'test' }, { type: 'tick' });
    expect(baking.runs.test).toBe(OVEN_RUN_SECONDS.test - 1);
  });

  it('a finished countdown lands the tray in trays[oven] and selects it on the map', () => {
    const s = completeRun(createInitialState(), 'service');
    const tray = s.trays.service;
    expect(tray).toBeDefined();
    expect(tray!.oven).toBe('service');
    expect(tray!.cells).toHaveLength(9); // Service Oven = 3×3 tray since the rebalance
    expect(s.lastOven).toBe('service');
    expect(s.runs.service).toBeUndefined();

    // A realistic tray: all 9 cells baked.
    expect(tray!.diagnostics.bakedCells).toBe(9);
  });

  it('the Service Oven run uses the player’s heat/fan settings (no humidity knob)', () => {
    const hot = completeRun(
      createInitialState(),
      'service',
      { type: 'setOvenSetting', oven: 'service', key: 'heat', value: 100 },
      { type: 'setOvenSetting', oven: 'service', key: 'fan', value: 0 },
    );
    const cool = completeRun(
      createInitialState(),
      'service',
      { type: 'setOvenSetting', oven: 'service', key: 'heat', value: 10 },
      { type: 'setOvenSetting', oven: 'service', key: 'fan', value: 0 },
    );
    // Hot oven: over-baked surfaces dominate. Cool oven: raw centers dominate.
    expect(hot.trays.service!.diagnostics.burntEdgeCount).toBeGreaterThan(0);
    expect(cool.trays.service!.diagnostics.rawCenterCount).toBeGreaterThan(0);
    expect(JSON.stringify(hot.trays.service)).not.toBe(JSON.stringify(cool.trays.service));
  });

  it('comment visibility is per-oven data: Test full, Service partial, Competition none', () => {
    const test = completeRun(createInitialState(), 'test');
    const revealedTest = test.trays.test!.cells.filter((c) => c.commentRevealed);
    expect(revealedTest).toHaveLength(1); // the one baked piece, glass door

    const service = completeRun(createInitialState(), 'service');
    const revealedService = service.trays.service!.cells.filter((c) => c.commentRevealed);
    // Seeded ~60% reveal rate: strictly between "none" and "all" for the 9-cell Service tray.
    expect(revealedService.length).toBeGreaterThan(0);
    expect(revealedService.length).toBeLessThan(9);

    const competition = completeRun(createInitialState(), 'competition');
    expect(competition.trays.competition!.cells.every((c) => !c.commentRevealed)).toBe(true);
    // …but the tray itself is fully scored (map numbers stay visible).
    expect(competition.trays.competition!.diagnostics.bakedCells).toBe(25);
  });

  it('endRound → continueFromJury resets the round; batter and settings survive', () => {
    // A Test run keeps the round diagnosable (one Competition run alone would
    // be the "Competition Gambler" failure — covered in its own test below).
    const played = completeRun(createInitialState(), 'test');
    const s = run(played, { type: 'endRound' }, { type: 'continueFromJury' });
    expect(s.clock).toEqual({
      secondsLeft: ROUND_BUDGET_SECONDS,
      durationSeconds: ROUND_BUDGET_SECONDS,
    });
    expect(s.trays).toEqual({});
    expect(s.lastOven).toBeNull();
    expect(s.runs).toEqual({});
    expect(s.runCounts).toEqual({});
    expect(s.batter).toBe(played.batter);
    expect(s.ovenSettings).toBe(played.ovenSettings);
  });
});

/* -------------------------------------------------- round-state helpers */

describe('round-state helpers', () => {
  it('isRoundOver is only true once the budget is fully spent', () => {
    expect(isRoundOver(createInitialState())).toBe(false);
    const s = run(createInitialState(), { type: 'startRun', oven: 'competition' });
    expect(isRoundOver(s)).toBe(false); // 100s left
    // Three finished Competition runs = the whole budget, spent serially.
    const c1 = completeRun(createInitialState(), 'competition');
    const c2 = completeRun(c1, 'competition');
    const over = completeRun(c2, 'competition');
    expect(over.clock.secondsLeft).toBe(0);
    expect(isRoundOver(over)).toBe(true);
  });

  it('canRunAnyOven tracks the cheapest oven against the remaining budget', () => {
    expect(canRunAnyOven(createInitialState())).toBe(true); // 150s left
    const s100 = completeRun(createInitialState(), 'competition'); // 100 left, oven free again
    expect(canRunAnyOven(s100)).toBe(true);
    const s50 = completeRun(s100, 'competition'); // 50 left
    expect(canRunAnyOven(s50)).toBe(true); // a Test run still fits
    const s0 = completeRun(s50, 'competition'); // 0 left
    expect(s0.clock.secondsLeft).toBe(0);
    expect(canRunAnyOven(s0)).toBe(false); // nothing fits any more
  });

  it('canStartRun mirrors reducer acceptance exactly', () => {
    expect(canStartRun(createInitialState(), 'competition')).toBe(true);
    const afterComp = run(createInitialState(), { type: 'startRun', oven: 'competition' });
    // 100s left is affordable, but the oven is BUSY (one run per oven at a time).
    expect(canStartRun(afterComp, 'competition')).toBe(false);
    expect(canStartRun(afterComp, 'service')).toBe(true);
    // Not affordable: 0 left.
    expect(canStartRun({ ...createInitialState(), clock: { secondsLeft: 0, durationSeconds: ROUND_BUDGET_SECONDS } }, 'test')).toBe(false);
  });
});

/* ------------------------------------------------------ determinism */

describe('determinism (two identical runs → identical map)', () => {
  it('two fresh reducers, same action sequence, full run → deep-equal trays', () => {
    const sequence: GameAction[] = [
      { type: 'setBatter', key: 'chocolate', value: 48 },
      { type: 'setBatter', key: 'flour', value: 44 },
      { type: 'setBatter', key: 'eggs', value: 9 },
      { type: 'setBatter', key: 'butter', value: 9 },
      { type: 'setBatter', key: 'evenness', value: 66 },
      { type: 'startRun', oven: 'test' },
      ...Array.from({ length: OVEN_RUN_SECONDS.test }, () => ({ type: 'tick' }) as GameAction),
    ];
    const a = sequence.reduce(gameReducer, createInitialState());
    const b = sequence.reduce(gameReducer, createInitialState());
    expect(a.trays.test).not.toBeNull();
    expect(JSON.stringify(a.trays.test)).toBe(JSON.stringify(b.trays.test));
  });

  it('changing a batter knob changes the tray', () => {
    const a = completeRun(createInitialState(), 'test');
    const b = completeRun(createInitialState(), 'test', { type: 'setBatter', key: 'chocolate', value: 70 });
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
    const mid = batterOf(50, 40, 10, 10, 80);
    const wild = batterOf(85, 10, 3, 2, 80);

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
    const insights = testRunInsights(createInitialState().batter, trayFor(createInitialState().batter));
    expect(insights.length).toBeGreaterThanOrEqual(2);
    expect(insights.length).toBeLessThanOrEqual(4);
    insights.forEach((line) => expect(line.length).toBeGreaterThan(0));
  });

  it('names the fudgy lean for a chocolate-heavy batter and off-balance for a wild one', () => {
    const fudgyInsights = testRunInsights(FUDGY_BATTER, trayFor(FUDGY_BATTER));
    expect(fudgyInsights.join(' ').toLowerCase()).toContain('fudgy');

    const wild = batterOf(85, 10, 2, 3, 20);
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
    const insights = testRunInsights(createInitialState().batter, emptyTray);
    expect(insights).toHaveLength(1);
    expect(insights[0].toLowerCase()).toContain('empty');
  });
});

/* ---------------------------------------------------- turbo clock (M05 dev flag) */

describe('turbo clock (?turbo=N dev flag)', () => {
  // setTurboFactor mutates module-level tunables: every test restores factor 1.
  afterEach(() => {
    setTurboFactor(1);
  });

  it('parseTurboFactor reads ?turbo=N and defaults to 1 on absent/invalid input', () => {
    expect(parseTurboFactor('')).toBe(1);
    expect(parseTurboFactor('?turbo=10')).toBe(10);
    expect(parseTurboFactor('?turbo=3&other=x')).toBe(3);
    expect(parseTurboFactor('?turbo=abc')).toBe(1);
    expect(parseTurboFactor('?turbo=0')).toBe(1);
    expect(parseTurboFactor('?turbo=-4')).toBe(1);
    expect(parseTurboFactor('?turbo=2.5')).toBe(1);
    expect(parseTurboFactor('?turbo=99999')).toBe(1); // sanity cap
  });

  it('divides the round-clock constants by N (ratios and budget stay proportional)', () => {
    setTurboFactor(5);
    expect(getTurboFactor()).toBe(5);
    expect(ROUND_UNIT_SECONDS).toBe(1);
    expect(OVEN_RUN_SECONDS.test).toBe(1);
    expect(OVEN_RUN_SECONDS.service).toBe(3);
    expect(OVEN_RUN_SECONDS.competition).toBe(10);
    expect(ROUND_BUDGET_SECONDS).toBe(30);
  });

  it('turbo=5 produces byte-identical trays and outcomes as normal mode — only faster', () => {
    const playRound = (): { trays: Partial<Record<OvenKind, Tray>>; clock: GameState['clock'] } => {
      // Identical player behavior in both modes; ticks are "enough" so every
      // affordable run lands (extra idle ticks are no-ops).
      let s = run(
        createInitialState(),
        { type: 'setBatter', key: 'chocolate', value: 48 },
        { type: 'setBatter', key: 'flour', value: 44 },
        { type: 'setBatter', key: 'eggs', value: 9 },
      { type: 'setBatter', key: 'butter', value: 9 },
        { type: 'setBatter', key: 'evenness', value: 66 },
        { type: 'setOvenSetting', oven: 'service', key: 'heat', value: 60 },
        { type: 'startRun', oven: 'test' },
        { type: 'startRun', oven: 'service' },
      );
      for (let i = 0; i < 130; i++) s = gameReducer(s, { type: 'tick' });
      return { trays: s.trays, clock: s.clock };
    };

    const normal = playRound();
    setTurboFactor(5);
    const turbo = playRound();

    // Byte-identical trays: the sim never saw the turbo factor.
    expect(JSON.stringify(turbo.trays.test)).toBe(JSON.stringify(normal.trays.test));
    expect(JSON.stringify(turbo.trays.service)).toBe(JSON.stringify(normal.trays.service));

    // …but all clock values ran at 1/5 of the duration.
    expect(ROUND_BUDGET_SECONDS).toBe(30);
    expect(turbo.clock.durationSeconds).toBe(30);
    expect(normal.clock.durationSeconds).toBe(150);
    // test (5s→1s) + service (15s→3s) = 4 turbo-seconds spent vs 20 normal.
    expect(turbo.clock.secondsLeft).toBe(26);
    expect(normal.clock.secondsLeft).toBe(130);
  });
});

/* ------------------------------------------------------- campaign flow (M05) */

import { FINAL_WIN_MEAN, ROUNDS } from './rounds';
import { FAILURES } from './failures';
import { IDEAL_RECIPE as IDEAL } from './simulation';

describe('campaign structure (M05)', () => {
  it('the campaign is qualifier → qualifier → final with rising stress', () => {
    expect(ROUNDS).toHaveLength(3);
    expect(ROUNDS.map((r) => r.kind)).toEqual(['qualifier', 'qualifier', 'final']);
    expect(ROUNDS[0].serviceStress).toBe(0);
    // Q2 stress sits above the sim's CROWDED_TRAY_STRESS threshold (60)…
    expect(ROUNDS[1].serviceStress).toBeGreaterThan(60);
    // …and every round has an event line (stress must be perceptible, not a number).
    ROUNDS.forEach((r) => {
      expect(r.event.length).toBeGreaterThan(0);
      expect(r.label.length).toBeGreaterThan(0);
    });
  });

  it('a fresh campaign starts at Qualifier 1 in the kitchen with no history', () => {
    const s = createInitialState();
    expect(s.campaign).toEqual({
      roundIndex: 0,
      stage: 'kitchen',
      outcome: null,
      history: [],
    });
    expect(currentRound(s).label).toBe('Qualifier 1');
  });
});

describe('campaign flow: jury tasting and round advance', () => {
  it('endRound hands the official tray to the jury (competition preferred)', () => {
    // Test + Competition: the Test run keeps the round diagnosable, so the
    // jury (not a failure state) takes over.
    const withTest = completeRun(createInitialState(), 'test');
    const played = completeRun(withTest, 'competition');
    const s = run(played, { type: 'endRound' });
    expect(s.campaign.stage).toBe('jury');
    expect(s.campaign.history).toHaveLength(1);
    const record = s.campaign.history[0];
    expect(record.roundIndex).toBe(0);
    expect(record.tray!.oven).toBe('competition');
    expect(record.verdict.score).toBe(Math.round(played.trays.competition!.diagnostics.meanScore!));
  });

  it('a qualifier jury continues into the next round; the kitchen resets', () => {
    const played = completeRun(createInitialState(), 'test');
    const s = run(played, { type: 'endRound' }, { type: 'continueFromJury' });
    expect(s.campaign.roundIndex).toBe(1);
    expect(s.campaign.stage).toBe('kitchen');
    expect(s.campaign.outcome).toBeNull();
    expect(s.campaign.history).toHaveLength(1);
    expect(s.trays).toEqual({});
    expect(s.runCounts).toEqual({});
  });

  it('endRound while runs are in flight is a no-op (paid runs land first)', () => {
    const s = run(createInitialState(), { type: 'startRun', oven: 'test' }, { type: 'endRound' });
    expect(s.campaign.stage).toBe('kitchen');
    expect(s.campaign.history).toHaveLength(0);
  });

  it('an empty round still gets an honest jury verdict (score 0)', () => {
    const s = run(createInitialState(), { type: 'endRound' });
    expect(s.campaign.stage).toBe('jury');
    expect(s.campaign.history[0].verdict.score).toBe(0);
    expect(s.campaign.history[0].verdict.passed).toBe(false);
  });

  it('the final decides the campaign: a strong tray wins it', () => {
    // Reach the final with two empty qualifiers.
    let s = run(
      createInitialState(),
      { type: 'endRound' }, { type: 'continueFromJury' },
      { type: 'endRound' }, { type: 'continueFromJury' },
    );
    expect(currentRound(s).kind).toBe('final');
    // Bake a strong official tray: ideal blend, perfectly even, tuned big
    // oven. The quick Test run keeps the round diagnosable (an only-Competition
    // round would be the "Competition Gambler" failure).
    s = completeRun(
      s,
      'test',
      { type: 'setBatter', key: 'chocolate', value: IDEAL.chocolate },
      { type: 'setBatter', key: 'flour', value: IDEAL.flour },
      { type: 'setBatter', key: 'eggs', value: IDEAL.eggs },
      { type: 'setBatter', key: 'butter', value: IDEAL.butter },
      { type: 'setBatter', key: 'evenness', value: 100 },
      { type: 'setOvenSetting', oven: 'competition', key: 'heat', value: 50 },
      { type: 'setOvenSetting', oven: 'competition', key: 'humidity', value: 0 },
      { type: 'setOvenSetting', oven: 'competition', key: 'fan', value: 100 },
    );
    s = completeRun(s, 'competition');
    expect(s.trays.competition!.diagnostics.meanScore!).toBeGreaterThanOrEqual(FINAL_WIN_MEAN);
    s = run(s, { type: 'endRound' });
    expect(s.campaign.stage).toBe('jury');
    expect(s.campaign.history[2].verdict.passed).toBe(true);
    s = run(s, { type: 'continueFromJury' });
    expect(s.campaign.stage).toBe('campaignEnd');
    expect(s.campaign.outcome).toEqual({ kind: 'won' });
  });

  it('the final decides the campaign: a weak tray loses it with reason "jury"', () => {
    let s = run(
      createInitialState(),
      { type: 'endRound' }, { type: 'continueFromJury' },
      { type: 'endRound' }, { type: 'continueFromJury' },
    );
    // The untuned starting mix with the untuned big oven lands below the bar…
    expect(s.trays.competition).toBeUndefined();
    s = run(s, { type: 'endRound' }, { type: 'continueFromJury' });
    expect(s.campaign.stage).toBe('campaignEnd');
    expect(s.campaign.outcome).toEqual({ kind: 'lost', reason: 'jury' });
  });

  it('restartCampaign returns to a fresh Qualifier 1', () => {
    const played = run(createInitialState(), { type: 'endRound' }, { type: 'continueFromJury' });
    const s = run(played, { type: 'restartCampaign' });
    expect(s.campaign).toEqual(createInitialState().campaign);
    expect(s.batter).toEqual(createInitialState().batter);
  });
});

describe('failure states (M05 round logic)', () => {
  it('"Competition Gambler": big-oven runs only, no diagnostic runs, served early → insight', () => {
    // Two Competition runs = 20 of 30 budget units (≥ 60% spent, ≥ 60% of it
    // in the big oven) with zero diagnostic runs.
    const s1 = run(createInitialState(), { type: 'startRun', oven: 'competition' });
    const landed1 = run(s1, ...Array.from({ length: OVEN_RUN_SECONDS.competition }, () => ({ type: 'tick' }) as GameAction));
    const s2 = run(landed1, { type: 'startRun', oven: 'competition' });
    const landed = run(s2, ...Array.from({ length: OVEN_RUN_SECONDS.competition }, () => ({ type: 'tick' }) as GameAction));
    const ended = run(landed, { type: 'endRound' });
    expect(ended.campaign.stage).toBe('insight');
    expect(ended.campaign.outcome).toEqual({ kind: 'lost', reason: 'competitionGambler' });
    expect(FAILURES.competitionGambler.title).toBe('Competition Gambler');
  });

  it('"Test Oven Champion": perfect miniature + collapsed big-oven tray → insight', () => {
    // Ideal mix, perfectly even: the Test piece is pure recipe quality (100).
    // Then the big oven is run cold and humid: the tray collapses.
    const s = run(
      completeRun(
        createInitialState(),
        'test',
        { type: 'setBatter', key: 'chocolate', value: IDEAL.chocolate },
        { type: 'setBatter', key: 'flour', value: IDEAL.flour },
        { type: 'setBatter', key: 'eggs', value: IDEAL.eggs },
        { type: 'setBatter', key: 'butter', value: IDEAL.butter },
        { type: 'setBatter', key: 'evenness', value: 100 },
      ),
      { type: 'setOvenSetting', oven: 'competition', key: 'heat', value: 0 },
      { type: 'setOvenSetting', oven: 'competition', key: 'humidity', value: 100 },
      { type: 'setOvenSetting', oven: 'competition', key: 'fan', value: 0 },
      { type: 'startRun', oven: 'competition' },
      ...Array.from({ length: OVEN_RUN_SECONDS.competition }, () => ({ type: 'tick' }) as GameAction),
      { type: 'endRound' },
    );
    expect(s.trays.test!.diagnostics.meanScore!).toBeGreaterThanOrEqual(85);
    expect(s.trays.competition!.diagnostics.meanScore!).toBeLessThanOrEqual(55);
    expect(s.campaign.stage).toBe('insight');
    expect(s.campaign.outcome).toEqual({ kind: 'lost', reason: 'testOvenChampion' });
    expect(FAILURES.testOvenChampion.title).toBe('Test Oven Champion');
  });

  it('"Crowded Tray": a rushed, untuned Service run ends the round on the spot', () => {
    // Advance to Qualifier 2 (the rush), then bake a cold dense Service tray.
    const inQ2 = run(createInitialState(), { type: 'endRound' }, { type: 'continueFromJury' });
    expect(currentRound(inQ2).serviceStress).toBeGreaterThan(60);
    const landed = completeRun(
      inQ2,
      'service',
      { type: 'setOvenSetting', oven: 'service', key: 'heat', value: 0 },
      { type: 'setOvenSetting', oven: 'service', key: 'fan', value: 0 },
    );
    expect(landed.trays.service!.diagnostics.rawCenterCount).toBeGreaterThanOrEqual(5);
    expect(landed.campaign.stage).toBe('insight');
    expect(landed.campaign.outcome).toEqual({ kind: 'lost', reason: 'crowdedTray' });
    expect(FAILURES.crowdedTray.title).toBe('Crowded Tray');
  });
});

/* ------------------------------------------------- M11: sound preference */

describe('sound preference (M11, STYLE.md §8: off by default)', () => {
  it('createInitialState starts with soundOn false (sound OFF by default)', () => {
    expect(createInitialState().soundOn).toBe(false);
  });

  it('setSoundOn toggles the flag and is a no-op when unchanged', () => {
    const s1 = run(createInitialState(), { type: 'setSoundOn', on: true });
    expect(s1.soundOn).toBe(true);
    const s2 = run(s1, { type: 'setSoundOn', on: true });
    expect(s2).toBe(s1); // unchanged → same state reference (pure reducer)
    const s3 = run(s2, { type: 'setSoundOn', on: false });
    expect(s3.soundOn).toBe(false);
  });

  it('coerceGameState: a pre-M11 save without soundOn loads with sound OFF', () => {
    const legacy = JSON.parse(JSON.stringify(createInitialState())) as Record<string, unknown>;
    delete legacy.soundOn;
    const coerced = coerceGameState(legacy);
    expect(coerced).not.toBeNull();
    expect(coerced!.soundOn).toBe(false);
  });

  it('coerceGameState: a persisted soundOn true survives a save round-trip; garbage coerces to false', () => {
    const on = run(createInitialState(), { type: 'setSoundOn', on: true });
    const back = coerceGameState(JSON.parse(JSON.stringify(on)));
    expect(back!.soundOn).toBe(true);
    const garbage = JSON.parse(JSON.stringify(on)) as Record<string, unknown>;
    garbage.soundOn = 'yes';
    expect(coerceGameState(garbage)!.soundOn).toBe(false);
  });
});

/* ------------------- M12 + wiring session: baker avatar (full matrix) --- */

describe('baker avatar (full option matrix, presentation-only flag)', () => {
  it('createInitialState starts on the default avatar choice', () => {
    expect(createInitialState().avatar).toEqual(DEFAULT_AVATAR);
  });

  it('setAvatar merges a patch and clamps out-of-range fields; unchanged is a no-op', () => {
    const s1 = run(createInitialState(), { type: 'setAvatar', patch: { skin: 3 } });
    expect(s1.avatar).toEqual({ ...DEFAULT_AVATAR, skin: 3 });
    const s2 = run(s1, { type: 'setAvatar', patch: { skin: 3 } });
    expect(s2).toBe(s1); // unchanged → same state reference (pure reducer)
    expect(run(s1, { type: 'setAvatar', patch: { skin: 99, hair: -4 } }).avatar.skin).toBe(3); // clamped to SKINS range
    expect(run(s1, { type: 'setAvatar', patch: { hair: -4 } }).avatar.hair).toBe(0);
  });

  it('coerceGameState: a pre-matrix save without avatar loads with the default', () => {
    const legacy = JSON.parse(JSON.stringify(createInitialState())) as Record<string, unknown>;
    delete legacy.avatar;
    const coerced = coerceGameState(legacy);
    expect(coerced).not.toBeNull();
    expect(coerced!.avatar).toEqual(DEFAULT_AVATAR);
  });

  it('coerceGameState: a persisted matrix choice survives a save round-trip; legacy numbers map to presets; garbage → default', () => {
    const picked = run(createInitialState(), { type: 'setAvatar', patch: { skin: 2, hair: 4, hairColor: 3, apron: 1 } });
    const back = coerceGameState(JSON.parse(JSON.stringify(picked)));
    expect(back!.avatar).toEqual({ skin: 2, hair: 4, hairColor: 3, apron: 1 });
    const garbage = JSON.parse(JSON.stringify(picked)) as Record<string, unknown>;
    garbage.avatar = 'baker';
    expect(coerceGameState(garbage)!.avatar).toEqual(DEFAULT_AVATAR);
    // legacy numeric form (old 6-variant index) → nearest preset by position
    garbage.avatar = 4; // old "cocoa" → Willow
    expect(coerceGameState(garbage)!.avatar).toEqual(PRESETS[4].choice);
    garbage.avatar = 42; // out-of-range legacy index → clamped → last preset
    expect(coerceGameState(garbage)!.avatar).toEqual(PRESETS[5].choice);
  });
});

/* ------- "Service oven 3×3 + humidity rebalance": save migration (coercion) ------- */

describe('humidity rebalance: save coercion', () => {
  it('an old save carrying a Service humidity value coerces it to 0 (dropped knob); Competition humidity is preserved', () => {
    const legacy = JSON.parse(JSON.stringify(createInitialState())) as any;
    legacy.ovenSettings.service.humidity = 77; // pre-rebalance save: the Service oven HAD a steam dial
    legacy.ovenSettings.competition.humidity = 91; // the big oven keeps its steam dial
    const back = coerceGameState(legacy);
    expect(back).not.toBeNull();
    expect(back!.ovenSettings.service.humidity).toBe(0); // dropped, per the documented rule
    expect(back!.ovenSettings.competition.humidity).toBe(91); // preserved
    expect(back!.ovenSettings.service.heat).toBe(legacy.ovenSettings.service.heat);
    expect(back!.ovenSettings.service.fan).toBe(legacy.ovenSettings.service.fan);
  });

  it('a missing/garbage Service humidity coerces to 0, never rejects the save', () => {
    const legacy = JSON.parse(JSON.stringify(createInitialState())) as any;
    delete legacy.ovenSettings.service.humidity;
    expect(coerceGameState(legacy)!.ovenSettings.service.humidity).toBe(0);
    legacy.ovenSettings.service.humidity = 'wet';
    expect(coerceGameState(legacy)!.ovenSettings.service.humidity).toBe(0);
  });

  it('an old 5×5 Service tray in a save still hydrates (historical trays render at their own size)', () => {
    const s = completeRun(createInitialState(), 'service');
    // Simulate a pre-rebalance save: a 25-cell service tray.
    const legacy = JSON.parse(JSON.stringify(s)) as any;
    legacy.trays.service = {
      ...legacy.trays.service,
      cells: Array.from({ length: 25 }, (_, i) => ({
        row: Math.floor(i / 5),
        col: i % 5,
        score: 50,
        comment: 'even crumb',
        commentRevealed: i < 15,
      })),
      diagnostics: { ...legacy.trays.service.diagnostics, bakedCells: 25 },
    };
    const back = coerceGameState(legacy);
    expect(back).not.toBeNull();
    expect(back!.trays.service!.cells).toHaveLength(25); // kept as-is: history is honest
  });

  it('franchise cards in an old save coerce their pinned humidity to 0 (service-era kitchens have no steam knob)', () => {
    // Build a real franchise state, then age it: give every pinned card a humidity value.
    const won = run(
      {
        ...createInitialState(),
        batter: { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 100 },
        ovenSettings: {
          service: { heat: 50, humidity: 0, fan: 100 },
          competition: { heat: 50, humidity: 0, fan: 100 },
        },
        campaign: {
          roundIndex: 2,
          stage: 'campaignEnd',
          outcome: { kind: 'won' },
          history: [
            {
              roundIndex: 2,
              roundLabel: 'The Final',
              tray: runSimulation({ batter: { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 100 }, settings: { heat: 50, humidity: 0, fan: 100 }, oven: 'competition' }),
              verdict: juryVerdict(runSimulation({ batter: { chocolate: 40, flour: 35, eggs: 12, butter: 13, evenness: 100 }, settings: { heat: 50, humidity: 0, fan: 100 }, oven: 'competition' })),
              secondsSpent: 0,
            },
          ],
        },
      },
      { type: 'enterFranchise' },
      { type: 'openCardEditor' },
      { type: 'setCardOvenPinned', kitchen: 'corner', pinned: true },
    );
    const legacy = JSON.parse(JSON.stringify(won)) as any;
    legacy.franchise.cards.corner.ovenSettings.humidity = 66; // pre-rebalance card carried steam
    legacy.franchise.playerSettings.humidity = 25; // competition-derived recipe card keeps it
    const back = coerceGameState(legacy);
    expect(back).not.toBeNull();
    expect(back!.franchise!.cards.corner.ovenSettings!.humidity).toBe(0); // dropped on the card
    expect(back!.franchise!.playerSettings.humidity).toBe(25); // the recipe card (big oven) keeps steam
  });
});
