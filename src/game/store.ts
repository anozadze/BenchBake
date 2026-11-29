/**
 * BenchBake — game state store (M03).
 *
 * A tiny, pure useReducer store that wires the UI to the deterministic
 * simulation core. Pure data in → pure data out: no I/O, no Date.now(),
 * no Math.random() — the only "physics" lives in simulation.ts, which this
 * module treats as a fixed API.
 *
 * This file holds NO JSX (src/game/ is JSX-free by convention). The Provider
 * element is rendered by the scene-builder in App.tsx, e.g.:
 *
 *   <GameContext.Provider value={useReducer(gameReducer, initialState)}>
 *
 * All tunables live as named constants at the top, simply commented.
 */

import { createContext, useContext } from 'react';
import type { Dispatch } from 'react';
import {
  CELL_COMMENTS,
  IDEAL_RECIPE,
  runSimulation,
  type BatterParams,
  type OvenSettings,
  type Tray,
} from './simulation';

/* ============================================================================
 * TUNABLES
 * ========================================================================== */

/**
 * Countdown shown while a Test Oven run "bakes" (seconds). The Test Oven is
 * near-instant by design — the countdown is cosmetic pacing only.
 * NOTE: M03 placeholder value; M04 tunes absolute times via the round budget.
 */
export const TEST_RUN_SECONDS = 10;

/**
 * Oven settings for the Test Oven run. The idealized precision oven
 * self-regulates (DESIGN.md), so heat/humidity/fan are all zero — the sim
 * ignores them for 'test' anyway; zero is the honest "nothing applied" value.
 */
const TEST_OVEN_SETTINGS: OvenSettings = { heat: 0, humidity: 0, fan: 0 };

/** Evenness below which the insight text warns about patchy spreading. */
const EVENNESS_WARN_BELOW = 50;

/** Mean score above which the Test Oven verdict is enthusiastic. */
const VERDICT_GREAT_MIN = 85;
/** Mean score above which the Test Oven verdict is encouraging. */
const VERDICT_OK_MIN = 65;

/* ============================================================================
 * TYPES (public API)
 * ========================================================================== */

/** Kitchen clock: pure data, reset per run (no round logic yet — M04/M05). */
export interface GameClock {
  running: boolean;
  secondsLeft: number;
  durationSeconds: number;
}

/** The whole game state — pure, serializable data (save/resume friendly). */
export interface GameState {
  /** Batter the player is currently tuning (0–100 per knob). */
  batter: BatterParams;
  /** Result of the latest Test Oven run, or null before the first run. */
  lastTray: Tray | null;
  /** Countdown clock for the run in progress. */
  clock: GameClock;
}

/** All store actions. Each is a plain serializable object. */
export type GameAction =
  /** Set one batter knob; the value is clamped to 0–100. */
  | { type: 'setBatter'; key: keyof BatterParams; value: number }
  /** Begin a Test Oven run: starts the cosmetic countdown. */
  | { type: 'startRun' }
  /** Advance the countdown by one second; at 0 the tray is computed. */
  | { type: 'tick' }
  /** Forget the last tray and return the clock to idle. */
  | { type: 'clearRun' };

/* ============================================================================
 * STATE + REDUCER (pure — same state + action → same new state, always)
 * ========================================================================== */

/** The starting kitchen: a middle-of-the-road batter, nothing baked yet. */
export const initialState: GameState = {
  batter: { chocolate: 40, flour: 35, binder: 25, evenness: 70 },
  lastTray: null,
  clock: { running: false, secondsLeft: 0, durationSeconds: 0 },
};

function clamp0to100(value: number): number {
  if (!Number.isFinite(value)) return 0; // defensive: NaN/Infinity → 0
  return Math.min(100, Math.max(0, value));
}

/** Idle clock, shared by initialState and clearRun. */
const IDLE_CLOCK: GameClock = {
  running: false,
  secondsLeft: 0,
  durationSeconds: 0,
};

/**
 * The reducer. Pure: never mutates, never runs the simulation twice, and the
 * simulation call at tick-0 is fully determined by the batter (zero oven
 * settings, Test Oven's noise multiplier is 0), so the tray is reproducible.
 */
export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'setBatter': {
      return {
        ...state,
        batter: { ...state.batter, [action.key]: clamp0to100(action.value) },
      };
    }

    case 'startRun': {
      // Starts the countdown; lastTray is kept visible until the new tray
      // lands (the old map only disappears when clearRun is dispatched).
      return {
        ...state,
        clock: {
          running: true,
          secondsLeft: TEST_RUN_SECONDS,
          durationSeconds: TEST_RUN_SECONDS,
        },
      };
    }

    case 'tick': {
      if (!state.clock.running) return state; // no-op when idle
      const secondsLeft = Math.max(0, state.clock.secondsLeft - 1);
      if (secondsLeft > 0) {
        return { ...state, clock: { ...state.clock, secondsLeft } };
      }
      // Countdown hit 0: stop the clock and bake the piece. Same batter →
      // same tray, because runSimulation is deterministic and the Test Oven
      // has zero noise (NOISE_MULTIPLIER.test = 0) and a derived seed.
      return {
        ...state,
        clock: { ...state.clock, secondsLeft: 0, running: false },
        lastTray: runSimulation({
          batter: state.batter,
          settings: TEST_OVEN_SETTINGS,
          oven: 'test',
        }),
      };
    }

    case 'clearRun': {
      return { ...state, lastTray: null, clock: { ...IDLE_CLOCK } };
    }

    default: {
      // Exhaustiveness guard: a new action variant must be handled above.
      const _never: never = action;
      throw new Error(`gameReducer: unknown action ${JSON.stringify(_never)}`);
    }
  }
}

/* ============================================================================
 * REACT WIRING (context + hook — no JSX in this file)
 * ========================================================================== */

/**
 * Context carrying the game state and its dispatcher. The Provider ELEMENT
 * lives in App.tsx (scene-builder's job); this module only declares it.
 */
export const GameContext = createContext<{
  state: GameState;
  dispatch: Dispatch<GameAction>;
} | null>(null);

/**
 * Read the game state and dispatch actions. Throws a helpful error when used
 * outside a GameContext.Provider — a missing provider is a wiring bug, not a
 * silent default.
 */
export function useGame(): { state: GameState; dispatch: Dispatch<GameAction> } {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error(
      'useGame must be used inside <GameContext.Provider> (App.tsx wires it with useReducer(gameReducer, initialState)).',
    );
  }
  return ctx;
}

/* ============================================================================
 * PURE HELPER: Test Oven insights (plain English, no chemistry)
 * ========================================================================== */

/** Distance of one knob from its ideal value. */
function gapFromIdeal(value: number, ideal: number): number {
  return Math.abs(value - ideal);
}

/**
 * Plain-English reasons why the Test Oven piece turned out as it did.
 * Derived ONLY from the batter, the tray diagnostics and the baked cell's
 * comment (all of which the sim already produced) — no new science here.
 * Always returns 2–4 short strings, ready for an InsightCard.
 */
export function testRunInsights(batter: BatterParams, tray: Tray): string[] {
  const insights: string[] = [];
  const d = tray.diagnostics;

  // Nothing baked: the only honest thing to say.
  if (d.bakedCells === 0 || d.meanScore === null) {
    return ['The oven came back empty — no piece to taste this time.'];
  }

  const comment = tray.cells.find((cell) => cell.score !== null)?.comment ?? '';

  // 1) What the piece is, straight from the sim's own comment vocabulary.
  if (comment === CELL_COMMENTS.offBalance) {
    // Name the knob that wandered farthest from the ideal blend.
    const gaps: Array<[string, number]> = [
      ['chocolate', gapFromIdeal(batter.chocolate, IDEAL_RECIPE.chocolate)],
      ['flour', gapFromIdeal(batter.flour, IDEAL_RECIPE.flour)],
      ['binder', gapFromIdeal(batter.binder, IDEAL_RECIPE.binder)],
    ];
    gaps.sort((a, b) => b[1] - a[1]);
    insights.push(
      `The mix drifted far from the ideal brownie — the ${gaps[0][0]} is way off.`,
    );
  } else if (comment === CELL_COMMENTS.fudgyJustRight) {
    insights.push('Chocolate is in charge — rich and fudgy, just like you mixed it.');
  } else if (comment === CELL_COMMENTS.cakeyJustRight) {
    insights.push('Flour is in charge — light and cakey, just like you mixed it.');
  } else if (
    comment === CELL_COMMENTS.evenCrumb ||
    comment === CELL_COMMENTS.perfectBite
  ) {
    insights.push('A nicely balanced mix — the ideal brownie lives around here.');
  }

  // 2) Spreading evenness: the Test Oven forgives, bigger ovens will not.
  if (batter.evenness < EVENNESS_WARN_BELOW) {
    insights.push(
      'Your spreading was patchy — this little oven forgave it, bigger ovens won’t.',
    );
  }

  // 3) The verdict, straight from the tray's mean score.
  const mean = d.meanScore;
  if (mean >= VERDICT_GREAT_MIN) {
    insights.push('That’s a keeper — the little oven loved this piece.');
  } else if (mean >= VERDICT_OK_MIN) {
    insights.push('Close to ideal — a small tweak to the mix will polish it.');
  } else {
    insights.push('Well off the ideal recipe — nudge the mix back toward balance.');
  }

  // Cap at 4 lines (helper contract: 2–4 short strings).
  return insights.slice(0, 4);
}
