/**
 * BenchBake — the three deliberate failure states (M05).
 *
 * Round logic owns WHEN a failure fires (DESIGN.md); this module owns the
 * evaluation glue over the sim's pure detectors and the friendly teaching
 * content for each insight screen. Failure screens are never red-alarm:
 * warm, forgiving, always teaching something (AGENT.md + STYLE.md §1).
 *
 * No React/DOM imports — pure data and pure functions.
 */

import {
  detectCompetitionGambler,
  detectCrowdedTray,
  detectTestOvenChampion,
  type OvenKind,
  type RunRequest,
  type Tray,
} from './simulation';

/** The three named failure states (DESIGN.md). */
export type FailureKind = 'testOvenChampion' | 'competitionGambler' | 'crowdedTray';

/** Everything an insight screen needs — pure content, plain English. */
export interface FailureInfo {
  kind: FailureKind;
  /** The named failure state, verbatim from DESIGN.md. */
  title: string;
  emoji: string;
  /** The one-line "what the jury/kitchen saw". */
  headline: string;
  /** What actually happened, in warm story language. */
  whatHappened: string;
  /** 2–3 diagnostic lessons — the "always teach something" part. */
  lessons: string[];
}

/**
 * Insight content for the three failure states. Tone: friendly, diagnostic,
 * no science terms, never punishing (AGENT.md language rules).
 */
export const FAILURES: Record<FailureKind, FailureInfo> = {
  testOvenChampion: {
    kind: 'testOvenChampion',
    title: 'Test Oven Champion',
    emoji: '🏆',
    headline: 'Impressive in miniature.',
    whatHappened:
      'Your little oven piece was near-perfect — and you went straight for the big\n' +
      'stage with it. The Competition tray collapsed.',
    lessons: [
      'A perfect miniature does not guarantee a perfect tray: the big oven is a different world.',
      'Validate the recipe in the Service Oven first — its window shows what the big oven will do.',
      'Small ovens forgive; big ovens remember.',
    ],
  },
  competitionGambler: {
    kind: 'competitionGambler',
    title: 'Competition Gambler',
    emoji: '🎲',
    headline: 'All the time went to the big dark oven.',
    whatHappened:
      'You spent the round on Competition runs — no window, no gauges, no notes.\n' +
      'The clock ran out before you learned anything you could act on.',
    lessons: [
      'The big oven shows no notes: a run there tells you WHAT went wrong, never WHY.',
      'Cheap runs in the little and mid ovens are how you learn; the big oven is how you win.',
      'Leave yourself time to diagnose before you gamble.',
    ],
  },
  crowdedTray: {
    kind: 'crowdedTray',
    title: 'Crowded Tray',
    emoji: '🍞',
    headline: 'The rush got you.',
    whatHappened:
      'During the rush, the Service Oven baked an untuned batter — hotter air,\n' +
      'patchier spreading. The tray came back raw in the middle and uneven.',
    lessons: [
      'Under service stress, bake only recipes you have already tuned.',
      'A rush cranks the heat and the unevenness — check the window before committing the whole round.',
      'When the kitchen fills up, slow down: one good tray beats three rushed ones.',
    ],
  },
};

/**
 * Evaluation input: everything the round end knows, nothing more.
 * Pure data in → FailureKind (or null) out.
 */
export interface RoundEndInput {
  /** Runs started this round, per oven (the round's time story). */
  runCounts: Partial<Record<OvenKind, number>>;
  /** This round's Test Oven tray, if one was baked. */
  testTray: Tray | undefined;
  /** This round's Competition Kitchen tray, if one was baked. */
  competitionTray: Tray | undefined;
}

/**
 * Which failure state fires at ROUND END, if any. Order matters: a collapsed
 * Competition tray with a perfect miniature is the more specific story, so
 * "Test Oven Champion" is checked before "Competition Gambler".
 *
 * Both detectors assume the round is over — the caller (round logic) only
 * invokes this once the round has ended.
 */
export function roundEndFailure(input: RoundEndInput): FailureKind | null {
  const { runCounts, testTray, competitionTray } = input;
  if (testTray && competitionTray && detectTestOvenChampion(testTray, competitionTray)) {
    return 'testOvenChampion';
  }
  if (detectCompetitionGambler(runCounts)) {
    return 'competitionGambler';
  }
  return null;
}

/**
 * Which failure state fires the moment a Service Oven tray lands, if any.
 * "Crowded Tray" is a tray moment (the rush ruined THIS tray), so it ends the
 * round on the spot instead of waiting for the clock.
 */
export function serviceTrayFailure(request: RunRequest, serviceTray: Tray): FailureKind | null {
  return detectCrowdedTray(request, serviceTray) ? 'crowdedTray' : null;
}
