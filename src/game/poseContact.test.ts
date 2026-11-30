/**
 * Pose-contact checks for the character demo (owner-requested by name:
 * "build an explicit pose-contact verification … so contact mistakes can't
 * ship silently"). Evaluates the SAME module the demo page loads
 * (public/character-poses.js) and asserts every pose keeps contact:
 * stir = spoon blade submerged in the bowl + gripping hand on the handle +
 * steadying hand outside the bowl; tray = both hands on the tray edge;
 * peel = both hands on the peel handle + blade at the oven mouth, low +
 * loaf on the blade; all poses = feet grounded. Negative tests prove the
 * checks actually fail when the geometry loses contact.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const SRC = readFileSync(
  fileURLToPath(new URL('../../public/character-poses.js', import.meta.url)),
  'utf8',
);

/** Evaluate the poses module in a fresh scope and return its exports. */
function loadModule(source: string = SRC): {
  geometry: Record<string, unknown>;
  check: (pose: string) => { name: string; ok: boolean; detail: string }[];
} {
  const sandbox: Record<string, unknown> = {};
  // the module attaches to `globalThis`; evaluate with a shadowed globalThis
  const fn = new Function('globalThis', `${source}`);
  fn(sandbox);
  return {
    geometry: sandbox.BB_POSE_GEOMETRY as Record<string, unknown>,
    check: sandbox.BB_POSE_CONTACT_CHECK as (pose: string) => { name: string; ok: boolean; detail: string }[],
  };
}

describe('pose-contact checks (public/character-poses.js)', () => {
  it('every pose keeps full contact', () => {
    const { geometry, check } = loadModule();
    for (const pose of Object.keys(geometry)) {
      const checks = check(pose);
      expect(checks.length, pose).toBeGreaterThan(0);
      for (const c of checks) expect(c.ok, `${pose}: ${c.name} — ${c.detail}`).toBe(true);
    }
  });

  it('stir: blade must be submerged and the hand on the handle, not in the bowl', () => {
    const { check } = loadModule();
    const names = check('stir').map(c => c.name);
    expect(names).toContain('spoon blade submerged in the bowl');
    expect(names).toContain('gripping hand on the spoon handle');
    expect(names).toContain('steadying hand OUTSIDE the bowl (on the rim)');
  });

  it('detects a spoon blade outside the bowl (negative test)', () => {
    // move the spoon tip out of the batter, as the owner's bug report described
    const broken = SRC.replace('spoonTip: [6, 93]', 'spoonTip: [46, 60]');
    expect(broken).not.toBe(SRC);
    const { check } = loadModule(broken);
    const blade = check('stir').find(c => c.name === 'spoon blade submerged in the bowl');
    expect(blade?.ok).toBe(false);
  });

  it('detects a hand off the peel handle (negative test)', () => {
    const broken = SRC.replace('hands: [[12, 67], [41, 50]]', 'hands: [[12, 90], [41, 50]]');
    expect(broken).not.toBe(SRC);
    const { check } = loadModule(broken);
    const hand = check('peel').find(c => c.name === 'hand 1 grips the peel handle');
    expect(hand?.ok).toBe(false);
  });

  it('detects a tray hand off the tray edge (negative test)', () => {
    const broken = SRC.replace('hands: [[32, 72], [74, 72]]', 'hands: [[32, 95], [74, 72]]');
    expect(broken).not.toBe(SRC);
    const { check } = loadModule(broken);
    const hand = check('tray').find(c => c.name === 'hand 1 on the tray rear edge');
    expect(hand?.ok).toBe(false);
  });
});
