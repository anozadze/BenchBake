/**
 * BenchBake — round structure (M05).
 *
 * Pure data: the Phase 1 campaign is 2 qualifier rounds with rising service
 * stress, then the final judged by the jury (DESIGN.md core loop). The stress
 * is an ENVIRONMENTAL rush that belongs to the round — it is fed into the
 * Service Oven's simulation input automatically, so the player feels it
 * through the bake, the event banner and the oven's mood, not a number.
 *
 * Pacing (hard owner constraint, ROADMAP.md): 3 rounds × the 110s round
 * budget ≈ 10 min of pure gameplay including reading/tuning cadence
 * (measured in M04 at 10.95 min with the same budget).
 *
 * No React/DOM imports — pure data, consumable by the store and scenes.
 */

/** The two round shapes of the Phase 1 campaign. */
export type RoundKind = 'qualifier' | 'final';

/** One round of the campaign, in play order. */
export interface RoundDef {
  /** 0-based position in the campaign. */
  index: number;
  kind: RoundKind;
  /** Display name ("Qualifier 1", "The Final"). */
  label: string;
  /**
   * Environmental service-stress ("rush") 0–100 for this round. Fed to the
   * Service Oven simulation automatically; 0 = a calm kitchen.
   */
  serviceStress: number;
  /** Round-start event banner — the perceptible story of the round. */
  event: string;
  /** One-word stress badge for the oven scenes ("Calm", "Rush!", …). */
  stressWord: string;
}

/**
 * The campaign, in order. Stress rises between the qualifiers (acceptance:
 * "rising stress is perceptible between qualifiers"): Q2 sits above the sim's
 * CROWDED_TRAY_STRESS threshold (60), so a rushed, untuned Service Oven run
 * there is the "Crowded Tray" setup. The final keeps a mild finals buzz.
 */
export const ROUNDS: RoundDef[] = [
  {
    index: 0,
    kind: 'qualifier',
    label: 'Qualifier 1',
    serviceStress: 0,
    event: 'A quiet morning — the kitchen is all yours.',
    stressWord: 'Calm',
  },
  {
    index: 1,
    kind: 'qualifier',
    label: 'Qualifier 2',
    serviceStress: 65,
    event: 'The lunch rush hits! The Service Oven gets crowded — a hotter, patchier bake.',
    stressWord: 'Rush!',
  },
  {
    index: 2,
    kind: 'final',
    label: 'The Final',
    serviceStress: 30,
    event: "Finals day — the jury is in the room. Only the big oven's tray counts.",
    stressWord: 'Buzz',
  },
];

/** Mean official-tray score the final must reach to win the campaign. */
export const FINAL_WIN_MEAN = 70;

/** The round definition for a campaign index (clamped to the last round). */
export function roundDef(roundIndex: number): RoundDef {
  return ROUNDS[Math.min(Math.max(roundIndex, 0), ROUNDS.length - 1)];
}
