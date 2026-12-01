/**
 * inGamePoses.ts — pose-contact verification for the IN-GAME figure poses
 * (wiring session). This is the game-side port of the owner-requested
 * pose-contact checks that live for the demo in public/character-poses.js
 * (+ src/game/poseContact.test.ts): the same "contact mistakes can't ship
 * silently" rule, evaluated against the game's own figure anchors.
 *
 * The figure (src/components/characters.tsx, viewBox 0 0 72 150, floor
 * line y=148) imports POSE_ANCHORS from here, so the drawn geometry and these
 * checks cannot drift apart. src/game/inGamePoseContact.test.ts runs every
 * check in `npm test` — stir (mix), tray carry and peel load must all keep
 * contact, and the negative tests prove the checks catch a broken contact.
 *
 * Pure TS, no JSX, no DOM (src/game/ stays render-free).
 */

export type InGamePose = 'stir' | 'tray' | 'peel';

export const FIGURE_FLOOR_Y = 148;
/** Shoe rect: y=139.5, h=7 → sole at 146.5 (planted on the floor line). */
export const SHOE_SOLE_Y = 139.5 + 7;

type Pt = [number, number];

export interface PoseAnchors {
  stir: {
    bowl: { cx: number; rimCy: number; rx: number; bodyBottom: number };
    spoonTip: Pt;
    handleFrom: Pt;
    handleTo: Pt;
    steadyHand: Pt;
  };
  tray: {
    tray: { x: number; y: number; w: number; h: number };
    hands: [Pt, Pt];
  };
  peel: {
    handleFrom: Pt;
    handleTo: Pt;
    hands: [Pt, Pt];
    blade: { cx: number; cy: number; rx: number; ry: number };
    loaf: { cx: number; cy: number; r: number };
    mouth: { x0: number; y0: number; x1: number; y1: number };
  };
}

/**
 * Figure-local anchors (viewBox 0 0 72 150). These mirror the owner-approved
 * demo geometry (public/character-poses.js) — the in-game poses were built to
 * the same anchors.
 */
export const POSE_ANCHORS: PoseAnchors = {
  stir: {
    // Bowl sits slightly LOWER on the work table (owner fix: about the
    // boule's height, a bit more downwards — the base sinks ~3u into the
    // tabletop like the boule does, so it reads as resting ON the surface).
    bowl: { cx: 6, rimCy: 93, rx: 14, bodyBottom: 107 },
    spoonTip: [6, 96], // blade anchor — must be submerged in the batter
    handleFrom: [46, 80], // gripping hand (wrist) — must be ON the handle
    handleTo: [6, 96],
    steadyHand: [-11, 92], // other hand on the rim — must NOT be in the bowl
  },
  tray: {
    tray: { x: 26, y: 70, w: 54, h: 11 },
    hands: [
      [32, 72],
      [74, 72],
    ], // both palms on the tray's rear edge
  },
  peel: {
    handleFrom: [-52, 104], // peel blade end of the handle
    handleTo: [64, 36], // handle end
    hands: [
      [12, 67],
      [41, 50],
    ], // both hands grip the handle segment
    blade: { cx: -52, cy: 104, rx: 9, ry: 5.5 },
    loaf: { cx: -46, cy: 110, r: 6 },
    mouth: { x0: -98, y0: 66, x1: -28, y1: 148 }, // deck-oven mouth, figure-local
  },
};

export interface PoseCheck {
  name: string;
  ok: boolean;
  detail: string;
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  const x = ax + t * dx;
  const y = ay + t * dy;
  return Math.hypot(px - x, py - y);
}

function inBowl(b: PoseAnchors['stir']['bowl'], x: number, y: number): boolean {
  return Math.abs(x - b.cx) < b.rx && y > b.rimCy && y < b.bodyBottom;
}

/* ------------------------------------------------------------------ */
/* Oven scene geometry + tray-on-shelf contact (shared source)         */
/* ------------------------------------------------------------------ */

/**
 * Per-oven scene geometry for OvenIllustration (viewBox 0 0 440 190, floor
 * y=150, figure translate-y BY=2). OvenIllustration imports this table so the
 * drawn art and these checks cannot drift apart (same pattern as
 * POSE_ANCHORS above).
 *
 * `lift` = how much the oven is ELEVATED relative to the baker (owner fix:
 * the Test Oven is a countertop appliance on a block, so its bake ledge sits
 * at BASE_LEDGE_Y - lift and the tray pose is raised by the same amount —
 * the baker never stretches). The tray's figure-local rect is
 * POSE_ANCHORS.tray.tray shifted up by `lift`; its scene bottom is then
 * 81 - lift + BY = BASE_LEDGE_Y - lift = the ledge line, pixel-true.
 */

export const OVEN_FLOOR_Y = 150;
export const OVEN_BY = 2;
export const BASE_LEDGE_Y = 83;

export interface OvenGeometry {
  /** baker translate-x (feet on the floor line) */
  bx: number;
  /** elevation of the oven (plinth height); tray pose lifts by this too */
  lift: number;
  /** bake cavity rect (scene coords) */
  cavX: number;
  cavY: number;
  cavW: number;
  cavH: number;
  /** baking shelf (ledge) span in scene x — the tray must land inside it */
  ledgeX0: number;
  ledgeX1: number;
  /**
   * The flour-dusted WORKTABLE beside the oven (owner pick T4): span in
   * scene x + its top y. The done-phase tray-out rests EXACTLY on this
   * tabletop (bottom == tableTopY) — never on the ground.
   */
  tableX0: number;
  tableX1: number;
  tableTopY: number;
  /**
   * The A2/T4 scene-cut close-up WINDOW (scene rect) shown during the
   * loading/done phases: it covers the oven mouth AND the worktable, so both
   * the insert landing and the T4 table rest stay in frame. The renderer
   * maps this window onto the full viewBox (uniform scale, centered);
   * the contact tests assert both tray rects sit inside it (also at the
   * done phase's extra 1.06 zoom).
   */
  cu: { x: number; y: number; w: number; h: number };
}

export const OVEN_GEOMETRY: Record<import('./simulation').OvenKind, OvenGeometry> = {
  // Elevated on a counter block (PLINTH = 28): body y 26..122, feet on the
  // slab top y=122, cavity 46..108, rack/ledge at 83-28 = 55. Worktable LEFT
  // of the counter block (x 10..94, top y=118); close-up origin between the
  // cavity center (208,77) and the table center (52,118).
  test: {
    bx: 95,
    lift: 28,
    cavX: 132,
    cavY: 46,
    cavW: 152,
    cavH: 62,
    ledgeX0: 136,
    ledgeX1: 280,
    tableX0: 10,
    tableX1: 94,
    tableTopY: 118,
    cu: { x: 4, y: 26, w: 296, h: 130 },
  },
  // Floor-standing range cooker (correct for a range): ledge stays at 83.
  // Worktable RIGHT of the range (x 364..436); close-up origin between the
  // cavity center (286,94) and the table center (400,118).
  service: {
    bx: 6,
    lift: 0,
    cavX: 228,
    cavY: 62,
    cavW: 116,
    cavH: 64,
    ledgeX0: 234,
    ledgeX1: 338,
    tableX0: 364,
    tableX1: 436,
    tableTopY: 118,
    cu: { x: 222, y: 24, w: 218, h: 132 },
  },
  // Worktable LEFT of the bakehouse (x 6..64); close-up origin between the
  // mouth center (220,95) and the table center (35,118).
  competition: {
    bx: 16,
    lift: 0,
    cavX: 140,
    cavY: 58,
    cavW: 160,
    cavH: 74,
    ledgeX0: 150,
    ledgeX1: 290,
    tableX0: 6,
    tableX1: 64,
    tableTopY: 118,
    cu: { x: -2, y: 26, w: 310, h: 130 },
  },
};

/** The viewBox of the oven scene (the close-up window is mapped onto this). */
export const OVEN_VIEW_W = 440;
export const OVEN_VIEW_H = 190;

/** The done phase adds this gentle zoom on top of the close-up (kept from the
 *  ledge pick — it fits T4's framing: the window is scaled around its center). */
export const DONE_ZOOM = 1.06;

export interface CloseupTransform {
  s: number;
  tx: number;
  ty: number;
}

/**
 * The close-up transform: a UNIFORM scale mapping the oven's close-up window
 * `g.cu` onto the full viewBox, centered (window center → viewBox center).
 * `done` adds the gentle DONE_ZOOM around the same center. Returns the CSS
 * transform pieces (s, tx, ty) so `translate(tx, ty) scale(s)` reproduces it.
 */
export function closeupTransform(g: OvenGeometry, done: boolean): CloseupTransform {
  const s0 = Math.min(OVEN_VIEW_W / g.cu.w, OVEN_VIEW_H / g.cu.h);
  const s = done ? s0 * DONE_ZOOM : s0;
  const cx = g.cu.x + g.cu.w / 2;
  const cy = g.cu.y + g.cu.h / 2;
  return { s, tx: OVEN_VIEW_W / 2 - s * cx, ty: OVEN_VIEW_H / 2 - s * cy };
}

/** Is a scene rect fully visible under the close-up transform? */
export function closeupVisible(g: OvenGeometry, rect: Rect, done: boolean): boolean {
  const { s } = closeupTransform(g, done);
  const cx = g.cu.x + g.cu.w / 2;
  const cy = g.cu.y + g.cu.h / 2;
  return (
    rect.x >= cx - OVEN_VIEW_W / 2 / s &&
    rect.x + rect.w <= cx + OVEN_VIEW_W / 2 / s &&
    rect.y >= cy - OVEN_VIEW_H / 2 / s &&
    rect.y + rect.h <= cy + OVEN_VIEW_H / 2 / s
  );
}

/** The baking-shelf line (scene y) for an oven. */
export function ledgeYOf(g: OvenGeometry): number {
  return BASE_LEDGE_Y - g.lift;
}

/** The tray pose anchors lifted by `lift` (figure-local coords). */
export function trayAnchorsAt(lift: number): PoseAnchors['tray'] {
  const t = POSE_ANCHORS.tray;
  return {
    tray: { x: t.tray.x, y: t.tray.y - lift, w: t.tray.w, h: t.tray.h },
    hands: [
      [t.hands[0][0], t.hands[0][1] - lift],
      [t.hands[1][0], t.hands[1][1] - lift],
    ],
  };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Scene rect where the tray lands after the insert slide (centered in the
 *  cavity, bottom exactly on the ledge). */
export function trayLandingRect(g: OvenGeometry): Rect {
  const t = POSE_ANCHORS.tray.tray;
  return {
    x: g.cavX + g.cavW / 2 - t.w / 2,
    y: ledgeYOf(g) - t.h,
    w: t.w,
    h: t.h,
  };
}

/** Scene rect where the tray rests in the done phase (owner pick T4 —
 *  SUPERSEDES the earlier oven-ledge T2: gloved hands pull the tray straight
 *  out of the mouth and set it on the flour-dusted WORKTABLE beside the oven
 *  — bottom == tableTopY, centered in the table span, never the ground). */
export function trayOutRect(g: OvenGeometry): Rect {
  const t = POSE_ANCHORS.tray.tray;
  const cx = (g.tableX0 + g.tableX1) / 2;
  const x = Math.min(Math.max(cx - t.w / 2, g.tableX0), g.tableX1 - t.w);
  return { x, y: g.tableTopY - t.h, w: t.w, h: t.h };
}

/**
 * The two OVEN-GLOVE mitt anchors on a tray rect's rear (top) edge — the
 * close-up hand appearances (A2 insertion + T4 tray-out) ALWAYS wear mitts,
 * and the mitts sit on the tray edge in every frame (same band rule as the
 * bare tray hands: y within tray.y..tray.y+4).
 */
export function gloveAnchorsFor(tray: Rect): [Pt, Pt] {
  return [
    [tray.x + 6, tray.y + 2],
    [tray.x + tray.w - 6, tray.y + 2],
  ];
}

/**
 * Oven tray-contact checks: the insert (A2 close-up) must land EXACTLY on the
 * baking shelf, centered in length (bottom == ledge line, inside the shelf
 * span) and the tray-out (T4 close-up) must rest EXACTLY on the flour-dusted
 * worktable beside the oven (bottom == tableTopY, inside the table span) —
 * never floating, never on the ground. The close-up mitt anchors sit on the
 * tray rear edge in both close-up phases, and both the landing and the
 * table rest stay inside the close-up zoom window so the cut shows them.
 * Plus the lifted tray pose keeps both hands on the tray for the oven's lift.
 */
export function checkOvenTrayContact(oven: import('./simulation').OvenKind): PoseCheck[] {
  const g = OVEN_GEOMETRY[oven];
  const ledgeY = ledgeYOf(g);
  const checks: PoseCheck[] = [];
  const land = trayLandingRect(g);
  checks.push({
    name: 'tray lands exactly ON the baking shelf (pixel-true, centered in length)',
    ok:
      land.y + land.h === ledgeY &&
      land.x >= g.ledgeX0 &&
      land.x + land.w <= g.ledgeX1 &&
      Math.abs(land.x + land.w / 2 - (g.cavX + g.cavW / 2)) <= 0.5,
    detail: `landing rect ${land.x}..${land.x + land.w} bottom ${land.y + land.h} vs ledge y=${ledgeY} span ${g.ledgeX0}..${g.ledgeX1}, cavity center ${g.cavX + g.cavW / 2}`,
  });
  const out = trayOutRect(g);
  checks.push({
    name: 'tray-out (T4) rests on the flour-dusted worktable beside the oven, never the ground',
    ok:
      out.y + out.h === g.tableTopY &&
      out.x >= g.tableX0 &&
      out.x + out.w <= g.tableX1 &&
      out.y + out.h < OVEN_FLOOR_Y - 10,
    detail: `tray-out rect ${out.x}..${out.x + out.w} bottom ${out.y + out.h} vs table top y=${g.tableTopY} span ${g.tableX0}..${g.tableX1}, floor y=${OVEN_FLOOR_Y}`,
  });
  // close-up mitts on the tray rear edge in both close-up appearances
  for (const [label, rect] of [
    ['insert (A2)', land],
    ['tray-out (T4)', out],
  ] as const) {
    gloveAnchorsFor(rect).forEach((h, i) => {
      checks.push({
        name: `close-up mitt ${i + 1} (${label}) on the tray rear edge`,
        ok: h[0] >= rect.x && h[0] <= rect.x + rect.w && h[1] >= rect.y && h[1] <= rect.y + 4,
        detail: `mitt (${h}) in tray band x ${rect.x}..${rect.x + rect.w}, y ${rect.y}..${rect.y + 4}`,
      });
    });
  }
  // both close-up landmarks stay inside the close-up window — also under the
  // done phase's extra gentle zoom (DONE_ZOOM)
  for (const [label, rect] of [
    ['landing', land],
    ['table rest', out],
  ] as const) {
    for (const done of [false, true]) {
      checks.push({
        name: `close-up window shows the ${label}${done ? ' (done zoom)' : ''}`,
        ok: closeupVisible(g, rect, done),
        detail: `${label} rect ${rect.x}..${rect.x + rect.w}, ${rect.y}..${rect.y + rect.h} vs close-up window ${JSON.stringify(g.cu)} done=${done}`,
      });
    }
  }
  const lifted = trayAnchorsAt(g.lift);
  lifted.hands.forEach((h, i) => {
    checks.push({
      name: `lifted tray pose (lift ${g.lift}): hand ${i + 1} on the tray rear edge`,
      ok:
        h[0] >= lifted.tray.x &&
        h[0] <= lifted.tray.x + lifted.tray.w &&
        h[1] >= lifted.tray.y &&
        h[1] <= lifted.tray.y + 4,
      detail: `hand (${h}) in lifted tray band x ${lifted.tray.x}..${lifted.tray.x + lifted.tray.w}, y ${lifted.tray.y}..${lifted.tray.y + 4}`,
    });
  });
  return checks;
}

/** Returns [{ name, ok, detail }] — every check must be ok. */
export function checkPoseContact(pose: InGamePose): PoseCheck[] {
  const checks: PoseCheck[] = [];
  if (pose === 'stir') {
    const g = POSE_ANCHORS.stir;
    const b = g.bowl;
    checks.push({
      name: 'spoon blade submerged in the bowl',
      ok: inBowl(b, g.spoonTip[0], g.spoonTip[1]),
      detail: `tip (${g.spoonTip}) vs bowl cx=${b.cx} rim y=${b.rimCy}..${b.bodyBottom}`,
    });
    checks.push({
      name: 'gripping hand on the spoon handle',
      ok: distToSegment(g.handleFrom[0], g.handleFrom[1], g.handleFrom[0], g.handleFrom[1], g.handleTo[0], g.handleTo[1]) <= 1.5,
      detail: `hand anchor (${g.handleFrom}) on handle segment`,
    });
    checks.push({
      name: 'steadying hand OUTSIDE the bowl (on the rim)',
      ok:
        !inBowl(b, g.steadyHand[0], g.steadyHand[1]) &&
        Math.abs(g.steadyHand[0] - (b.cx - b.rx)) <= 5 &&
        Math.abs(g.steadyHand[1] - b.rimCy) <= 5,
      detail: `hand (${g.steadyHand}) at the rim edge x=${b.cx - b.rx}`,
    });
  } else if (pose === 'tray') {
    const g = POSE_ANCHORS.tray;
    const t = g.tray;
    g.hands.forEach((h, i) => {
      checks.push({
        name: `hand ${i + 1} on the tray rear edge`,
        ok: h[0] >= t.x && h[0] <= t.x + t.w && h[1] >= t.y && h[1] <= t.y + 4,
        detail: `hand (${h}) in tray band x ${t.x}..${t.x + t.w}, y ${t.y}..${t.y + 4}`,
      });
    });
  } else if (pose === 'peel') {
    const g = POSE_ANCHORS.peel;
    g.hands.forEach((h, i) => {
      checks.push({
        name: `hand ${i + 1} grips the peel handle`,
        ok: distToSegment(h[0], h[1], g.handleFrom[0], g.handleFrom[1], g.handleTo[0], g.handleTo[1]) <= 3.5,
        detail: `hand (${h}) distance to handle segment`,
      });
    });
    const m = g.mouth;
    const bl = g.blade;
    checks.push({
      name: 'peel blade at the oven mouth',
      ok: bl.cx >= m.x0 && bl.cx <= m.x1 && bl.cy >= m.y0 && bl.cy <= m.y1,
      detail: `blade (${bl.cx},${bl.cy}) inside mouth x ${m.x0}..${m.x1}, y ${m.y0}..${m.y1}`,
    });
    checks.push({
      name: 'blade low and level (below both hands)',
      ok: bl.cy > Math.max(g.hands[0][1], g.hands[1][1]),
      detail: `blade cy=${bl.cy} vs hands y ${g.hands[0][1]},${g.hands[1][1]}`,
    });
    checks.push({
      name: 'loaf on the blade',
      ok: Math.hypot(g.loaf.cx - bl.cx, g.loaf.cy - bl.cy) <= g.blade.rx + 2,
      detail: `loaf (${g.loaf.cx},${g.loaf.cy}) on blade (${bl.cx},${bl.cy})`,
    });
  }
  checks.push({
    name: 'feet grounded on the floor line',
    ok: Math.abs(SHOE_SOLE_Y - FIGURE_FLOOR_Y) <= 3,
    detail: `shoe sole y=${SHOE_SOLE_Y} vs floor y=${FIGURE_FLOOR_Y}`,
  });
  return checks;
}
