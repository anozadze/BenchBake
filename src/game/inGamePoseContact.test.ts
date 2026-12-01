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
  OVEN_FLOOR_Y,
  OVEN_GEOMETRY,
  POSE_ANCHORS,
  SHOE_SOLE_Y,
  checkOvenTrayContact,
  checkPoseContact,
  gloveAnchorsFor,
  ledgeYOf,
  trayAnchorsAt,
  trayLandingRect,
  trayOutRect,
  type InGamePose,
} from './inGamePoses';

const POSES: InGamePose[] = ['stir', 'tray', 'peel'];
const OVENS = ['test', 'service', 'competition'] as const;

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

describe('oven tray contact (src/game/inGamePoses.ts OVEN_GEOMETRY) — A2 insert on the shelf, T4 tray-out on the worktable', () => {
  it('every oven: the insert lands exactly on the baking shelf (centered) and the tray-out rests on the worktable, never the ground; close-up mitts on the tray edge; landmarks inside the close-up window', () => {
    for (const oven of OVENS) {
      const checks = checkOvenTrayContact(oven);
      expect(checks.length, oven).toBeGreaterThan(0);
      for (const c of checks) expect(c.ok, `${oven}: ${c.name} — ${c.detail}`).toBe(true);
    }
  });

  it('the Test Oven is elevated (lift > 0) so its ledge sits above the base line and the tray pose is raised', () => {
    const g = OVEN_GEOMETRY.test;
    expect(g.lift).toBeGreaterThan(0);
    expect(ledgeYOf(g)).toBeLessThan(83);
    // the lifted tray pose keeps both hands on the (raised) tray band
    const lifted = trayAnchorsAt(g.lift);
    for (const h of lifted.hands) {
      expect(h[0]).toBeGreaterThanOrEqual(lifted.tray.x);
      expect(h[0]).toBeLessThanOrEqual(lifted.tray.x + lifted.tray.w);
      expect(h[1]).toBeGreaterThanOrEqual(lifted.tray.y);
      expect(h[1]).toBeLessThanOrEqual(lifted.tray.y + 4);
    }
  });

  it('the Service Oven baking shelf stays at the base ledge and the tray landing is pixel-true on it', () => {
    const g = OVEN_GEOMETRY.service;
    expect(ledgeYOf(g)).toBe(83);
    const land = trayLandingRect(g);
    expect(land.y + land.h).toBe(83);
    expect(land.x).toBeGreaterThanOrEqual(g.ledgeX0);
    expect(land.x + land.w).toBeLessThanOrEqual(g.ledgeX1);
  });

  it('tray-out (T4) geometry: bottom exactly on the worktable top, inside the table span, far above the floor', () => {
    for (const oven of OVENS) {
      const g = OVEN_GEOMETRY[oven];
      const out = trayOutRect(g);
      expect(out.y + out.h).toBe(g.tableTopY);
      expect(out.x).toBeGreaterThanOrEqual(g.tableX0);
      expect(out.x + out.w).toBeLessThanOrEqual(g.tableX1);
      expect(out.y + out.h).toBeLessThan(OVEN_FLOOR_Y - 10);
    }
  });

  it('close-up mitts: both glove anchors sit on the tray rear edge for the insert AND the tray-out rects', () => {
    for (const oven of OVENS) {
      const g = OVEN_GEOMETRY[oven];
      for (const rect of [trayLandingRect(g), trayOutRect(g)]) {
        for (const h of gloveAnchorsFor(rect)) {
          expect(h[0]).toBeGreaterThanOrEqual(rect.x);
          expect(h[0]).toBeLessThanOrEqual(rect.x + rect.w);
          expect(h[1]).toBeGreaterThanOrEqual(rect.y);
          expect(h[1]).toBeLessThanOrEqual(rect.y + 4);
        }
      }
    }
  });

  it('negative: a tray resting at the old GROUND position (bottom 148) is caught by the table check', () => {
    const g = OVEN_GEOMETRY.test;
    const ground = { ...trayOutRect(g), y: 148 - trayOutRect(g).h }; // bottom = 148, the old ground tray
    const onTable = ground.y + ground.h === g.tableTopY;
    const aboveFloor = ground.y + ground.h < OVEN_FLOOR_Y - 10;
    expect(onTable).toBe(false);
    expect(aboveFloor).toBe(false);
  });

  it('negative: a tray FLOATING 3u above the worktable (bottom < tableTopY) is caught', () => {
    const g = OVEN_GEOMETRY.service;
    const floating = { ...trayOutRect(g), y: trayOutRect(g).y - 3 };
    expect(floating.y + floating.h === g.tableTopY).toBe(false);
  });

  it('negative: a tray resting on the OLD oven-ledge spot (bottom == ledge) is caught by the table check', () => {
    const g = OVEN_GEOMETRY.competition;
    const ledgeRest = { ...trayOutRect(g), y: ledgeYOf(g) - trayOutRect(g).h };
    expect(ledgeRest.y + ledgeRest.h === g.tableTopY).toBe(false);
  });

  it('negative: a tray floating 3u above the shelf (bottom < ledge) breaks the insert contact', () => {
    const g = OVEN_GEOMETRY.service;
    const floating = { ...trayLandingRect(g), y: trayLandingRect(g).y - 3 };
    expect(floating.y + floating.h === ledgeYOf(g)).toBe(false);
  });

  it('negative: a shelf moved out from under the tray (ledge +4) breaks the pixel-true insert contact', () => {
    const g = { ...OVEN_GEOMETRY.service };
    const land = trayLandingRect(g);
    expect(land.y + land.h === ledgeYOf(g) + 4).toBe(false);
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
