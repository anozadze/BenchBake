---
name: benchbake-characters
description: BenchBake flat-2D character construction rules. Load before drawing or animating any person (baker, chef, staff, jury, players' avatar) in the Warm Bakery direction — covers natural proportions, torso/hands/feet construction, tool-gripping rules, the action pose library, and the character consistency checklist.
---

# BenchBake Characters (Warm Bakery flat-2D)

## When
Any character or character-animation work in the Warm Bakery direction (owner decision
2026-11-30: characters must be natural — torso and feet, hands, a believable body — and must
actually HOLD their tools in their hands while animating an action). Style context: STYLE.md,
`public/warm-bakery-demo.html`, the extracted palette (DECISIONS.md). WCAG/44px floors stay binding.

## Natural proportions (the core correction to the demo)
The demo's baker was a head + dress blob. From now on every human figure has:

- **Head** ≈ 1/5 of standing height (not 1/3). Hair/hat sit ON the head circle, don't replace it.
- **Neck**: 2–3px trunk connecting head to torso — never a floating head.
- **Torso**: shoulders ≈ 1.6 × head width; slightly tapered to the waist; apron/knife jacket
  drawn ON the torso (apron straps go over the shoulders, not around nothing).
- **Arms**: upper arm + forearm as two segments with an elbow joint; sleeves end mid-forearm
  (rolled up), then skin. Arms originate at the shoulder line, not the torso edge midpoint.
- **Hands**: simplified but present — a rounded palm shape (≈ 1/4 head) with a thumb notch;
  mitten-style is fine, NO invisible/gloved-into-nothing hands.
- **Legs**: two segments (hip→knee→ankle), trousers or skirt drawn over them;
  **feet**: simple shoe shapes (rounded rect + heel) grounded on the floor line — feet plant
  where the shadow is. No floating figures: every standing character casts a soft ground shadow.

## Tools live in the hands (grip rule)
When a character performs an action, the tool is IN a hand:

- The hand's palm shape wraps the tool's handle: draw handle first, hand over it, 1–2 finger
  lines over the handle. The tool's working end (spoon bowl, whisk, tray edge) sits where the
  action happens (in the bowl, in the oven, on the counter).
- Two-hand tools (tray, mixing bowl) get a second hand on the other end — both arms articulate.
- A tool is never pasted next to a character, and never floats: if the character "mixes",
  the spoon is in the bowl AND in the hand.

## Action pose library (keep consistent across all scenes)
Build each pose from the same construction; store as reusable SVG snippets (one file, e.g.
`src/components/characters.tsx`), parameterized by palette tokens:

| Action | Pose essentials |
|---|---|
| Mixing | Slight lean toward the bowl, mixing arm bent ~90° at the elbow, spoon in bowl, other hand steadies the bowl rim |
| Sliding tray into oven | Side stance, both hands on the tray edge, one knee bent, tray half-in the oven mouth |
| Peeking (oven window) | Head tilted toward the glass, hand shielding eyes OR resting on the oven handle |
| Tasting / judging (jury) | Seated or upright, hand holding a tasting spoon near the chin, other hand on a notepad |
| Explaining (staff comment) | Facing the player, gesturing palm-up with the free hand, tool resting |
| Writing notes (insight screen) | Slight lean over the pad, pencil grip (pencil in hand), head down |

## Animation rules
- Animate JOINTS, not the whole figure: rotate the forearm around the elbow, the lower leg
  around the knee (CSS transform on grouped segments with `transform-origin` at the joint).
- Loop cycles (stirring, walking) use 3–5 keyframes; keep the tool's working end on its
  target through the whole cycle (spoon stays in the bowl).
- Characters never slide rigidly across the floor — legs step (or the scene cuts).
- Respect `prefers-reduced-motion`: freeze at a natural keyframe pose, keep the grip correct.
- Gripe-check every frame: hand palm overlaps handle in every keyframe (no frames where the
  tool detaches).

## Consistency checklist (before any review pass)
1. Head:torso:legs proportions match the reference construction (head ≈ 1/5 height).
2. Every drawn hand grips what it should; no floating tools, no missing hands.
3. Feet planted on the floor line with a soft ground shadow; no floating figures.
4. Same palette tokens, same outline weight, same apron/uniform per role across scenes.
5. All poses derive from the pose library (no one-off invented bodies).
6. Phone-first: character legible at 375px; contrast of skin/uniform vs background audited.
7. Record the role's construction choices (colors, uniform, body variants) in DECISIONS.md.
