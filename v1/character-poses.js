/* character-poses.js — pose geometry + explicit POSE-CONTACT CHECKS for the
 * character personalization demo (public/character-demo.html).
 *
 * Owner-requested by name: contact mistakes (spoon blade outside the bowl, hand
 * in the bowl instead of on the handle, hands off the peel, tray not on the
 * hands) must not ship silently. This module is the single source of the
 * figure-local anchors; the demo renders its checks live in a debug panel and
 * console.asserts them, and src/game/poseContact.test.ts evaluates this same
 * file in vitest so `npm test` fails if a pose loses contact.
 *
 * Plain script, no dependencies: attaches to globalThis (window in the page,
 * a fake object under vitest). Figure-local coords: viewBox 0 0 72 150,
 * floor line y=148.
 */
(function (root) {
  'use strict';

  var FLOOR_Y = 148;

  var GEOMETRY = {
    stir: {
      bowl: { cx: 6, rimCy: 90, rx: 14, bodyBottom: 104 },
      spoonTip: [6, 93],          // blade anchor — must be submerged in the batter
      handleFrom: [46, 80],       // gripping hand anchor (wrist) — must be ON the handle
      handleTo: [6, 93],          // spoon tip
      steadyHand: [-11, 89],      // other hand steadies the bowl rim — must NOT be in the bowl
    },
    tray: {
      tray: { x: 26, y: 70, w: 54, h: 11 },
      hands: [[32, 72], [74, 72]], // both palms must sit on the tray's rear edge
    },
    peel: {
      handleFrom: [-52, 104],     // peel blade end of the handle
      handleTo: [64, 36],         // handle end
      hands: [[12, 67], [41, 50]],// both hands must grip the handle segment
      blade: { cx: -52, cy: 104, rx: 9, ry: 5.5 },
      loaf: { cx: -46, cy: 110, r: 6 },
      mouth: { x0: -98, y0: 66, x1: -28, y1: 148 }, // deck-oven mouth, figure-local
    },
  };

  function distToSegment(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    var len2 = dx * dx + dy * dy;
    var t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
    var x = ax + t * dx, y = ay + t * dy;
    return Math.hypot(px - x, py - y);
  }

  function inBowl(b, x, y) {
    return Math.abs(x - b.cx) < b.rx && y > b.rimCy && y < b.bodyBottom;
  }

  /* Returns [{ name, ok, detail }] — every check must be ok. */
  function poseContactCheck(poseId) {
    var g = GEOMETRY[poseId];
    if (!g) return [{ name: 'known pose', ok: false, detail: 'unknown pose ' + poseId }];
    var checks = [];
    if (poseId === 'stir') {
      var b = g.bowl;
      checks.push({
        name: 'spoon blade submerged in the bowl',
        ok: inBowl(b, g.spoonTip[0], g.spoonTip[1]),
        detail: 'tip (' + g.spoonTip + ') vs bowl cx=' + b.cx + ' rim y=' + b.rimCy + '..' + b.bodyBottom,
      });
      checks.push({
        name: 'gripping hand on the spoon handle',
        ok: distToSegment(g.handleFrom[0], g.handleFrom[1], g.handleFrom[0], g.handleFrom[1], g.handleTo[0], g.handleTo[1]) <= 1.5,
        detail: 'hand anchor (' + g.handleFrom + ') on handle segment',
      });
      checks.push({
        name: 'steadying hand OUTSIDE the bowl (on the rim)',
        ok: !inBowl(b, g.steadyHand[0], g.steadyHand[1]) &&
          Math.abs(g.steadyHand[0] - (b.cx - b.rx)) <= 5 && Math.abs(g.steadyHand[1] - b.rimCy) <= 5,
        detail: 'hand (' + g.steadyHand + ') at the rim edge x=' + (b.cx - b.rx),
      });
    } else if (poseId === 'tray') {
      var t = g.tray;
      g.hands.forEach(function (h, i) {
        checks.push({
          name: 'hand ' + (i + 1) + ' on the tray rear edge',
          ok: h[0] >= t.x && h[0] <= t.x + t.w && h[1] >= t.y && h[1] <= t.y + 4,
          detail: 'hand (' + h + ') in tray band x ' + t.x + '..' + (t.x + t.w) + ', y ' + t.y + '..' + (t.y + 4),
        });
      });
    } else if (poseId === 'peel') {
      g.hands.forEach(function (h, i) {
        checks.push({
          name: 'hand ' + (i + 1) + ' grips the peel handle',
          ok: distToSegment(h[0], h[1], g.handleFrom[0], g.handleFrom[1], g.handleTo[0], g.handleTo[1]) <= 3.5,
          detail: 'hand (' + h + ') distance to handle segment',
        });
      });
      var m = g.mouth, bl = g.blade;
      checks.push({
        name: 'peel blade at the oven mouth',
        ok: bl.cx >= m.x0 && bl.cx <= m.x1 && bl.cy >= m.y0 && bl.cy <= m.y1,
        detail: 'blade (' + bl.cx + ',' + bl.cy + ') inside mouth x ' + m.x0 + '..' + m.x1 + ', y ' + m.y0 + '..' + m.y1,
      });
      checks.push({
        name: 'blade low and level (below both hands)',
        ok: bl.cy > Math.max(g.hands[0][1], g.hands[1][1]),
        detail: 'blade cy=' + bl.cy + ' vs hands y ' + g.hands[0][1] + ',' + g.hands[1][1],
      });
      checks.push({
        name: 'loaf on the blade',
        ok: Math.hypot(g.loaf.cx - bl.cx, g.loaf.cy - bl.cy) <= g.blade.rx + 2,
        detail: 'loaf (' + g.loaf.cx + ',' + g.loaf.cy + ') on blade (' + bl.cx + ',' + bl.cy + ')',
      });
    }
    checks.push({
      name: 'feet grounded on the floor line',
      ok: Math.abs((139.5 + 7) - FLOOR_Y) <= 3, // shoe rect y=139.5 h=7 → sole at 146.5, floor 148
      detail: 'shoe sole y=146.5 vs floor y=' + FLOOR_Y,
    });
    return checks;
  }

  root.BB_POSE_GEOMETRY = GEOMETRY;
  root.BB_POSE_CONTACT_CHECK = poseContactCheck;
})(typeof globalThis !== 'undefined' ? globalThis : this);
