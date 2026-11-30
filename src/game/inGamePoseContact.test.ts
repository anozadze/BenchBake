/**
 * inGamePoseContact.test.ts — pose-contact verification for the IN-GAME
 * figure poses (wiring session). This is the game-side port of the
 * owner-requested checks that live for the demo page in
 * public/character-poses.js + src/game/poseContact.test.ts: the game's own
 * figure anchors (src/game/inGamePoses.ts, imported by
 * src/components/characters.tsx so the drawing and the checks share one
 * source) must keep contact in stir (mix), tray carry and peel load —
 * `npm test` fails if a pose loses contact, and the negative tests prove the
 * checks actually catch a broken contact.
 */

import { describe, expect, it } from 'vitest';

import {
  FIGURE_FLOOR_Y,
  POSE_ANCHORS,
  SHOE_SOLE_Y,
  checkPoseContact,
  type InGamePose,
} from './inGamePoses';

const POSES: InGamePose[] = ['stir', 'tray', 'peel'];

describe('in-game pose-contact checks (src/game/inGamePoses.ts)', () => {
  it('every in-game action pose keeps full contact', () => {
    for (const pose of POSES) {
      const checks = checkPoseContact(pose);
      expect(checks.length, pose).toBeGreaterThan(0);
      for (const c of checks) expect(c.ok, `${pose}: ${c.name} — ${c.detail}`).toBe(true);
    }
  });

  it('stir: blade submerged, gripping hand on the handle, steadying hand outside the bowl on the rim', () => {
    const names = checkPoseContact('stir').map((c) => c.name);
    expect(names).toContain('spoon blade submerged in the bowl');
    expect(names).toContain('gripping hand on the spoon handle');
    expect(names).toContain('steadying hand OUTSIDE the bowl (on the rim)');
  });

  it('tray: both hands on the tray rear edge', () => {
    const checks = checkPoseContact('tray');
    expect(checks.filter((c) => c.name.includes('tray rear edge'))).toHaveLength(2);
    expect(checks.every((c) => c.ok)).toBe(true);
  });

  it('peel: both hands on the handle, blade low at the mouth, loaf on the blade', () => {
    const names = checkPoseContact('peel').map((c) => c.name);
    expect(names).toContain('hand 1 grips the peel handle');
    expect(names).toContain('hand 2 grips the peel handle');
    expect(names).toContain('peel blade at the oven mouth');
    expect(names).toContain('blade low and level (below both hands)');
    expect(names).toContain('loaf on the blade');
  });

  it('feet grounded: shoe sole sits on the floor line in every pose', () => {
    expect(Math.abs(SHOE_SOLE_Y - FIGURE_FLOOR_Y)).toBeLessThanOrEqual(3);
    for (const pose of POSES) {
      const feet = checkPoseContact(pose).find((c) => c.name === 'feet grounded on the floor line');
      expect(feet?.ok, pose).toBe(true);
    }
  });

  it('negative: a spoon blade outside the bowl is caught', () => {
    const broken = structuredClone(POSE_ANCHORS);
    broken.stir.spoonTip = [46, 60]; // blade pulled out of the batter
    const checks = checkWith(broken, 'stir');
    expect(checks.find((c) => c.name === 'spoon blade submerged in the bowl')?.ok).toBe(false);
  });

  it('negative: a hand off the peel handle is caught', () => {
    const broken = structuredClone(POSE_ANCHORS);
    broken.peel.hands = [
      [12, 90],
      [41, 50],
    ] as typeof broken.peel.hands;
    const checks = checkWith(broken, 'peel');
    expect(checks.find((c) => c.name === 'hand 1 grips the peel handle')?.ok).toBe(false);
  });

  it('negative: a tray hand off the tray edge is caught', () => {
    const broken = structuredClone(POSE_ANCHORS);
    broken.tray.hands = [
      [32, 95],
      [74, 72],
    ] as typeof broken.tray.hands;
    const checks = checkWith(broken, 'tray');
    expect(checks.find((c) => c.name === 'hand 1 on the tray rear edge')?.ok).toBe(false);
  });

  it('the grounding tolerance itself is sane (sole within 3u of the floor)', () => {
    // the feet check is `Math.abs(SHOE_SOLE_Y - FIGURE_FLOOR_Y) <= 3`; a shoe
    // drawn 8u too high (sole at 138) would fail it:
    expect(Math.abs(138 - FIGURE_FLOOR_Y) > 3).toBe(true);
    expect(Math.abs(SHOE_SOLE_Y - FIGURE_FLOOR_Y) <= 3).toBe(true);
  });
});

/** Run the contact checks against a (possibly broken) anchor table. */
function checkWith(anchors: typeof POSE_ANCHORS, pose: InGamePose) {
  const table = POSE_ANCHORS as unknown as Record<string, unknown>;
  const original = table[pose];
  table[pose] = anchors[pose];
  try {
    return checkPoseContact(pose);
  } finally {
    table[pose] = original;
  }
}
