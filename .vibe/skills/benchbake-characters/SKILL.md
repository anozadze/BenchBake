---
name: benchbake-characters
description: BenchBake flat-2D character construction rules. Load before drawing or animating any person (baker, chef, staff, jury, players' avatar) in the Warm Bakery direction — covers natural proportions, torso/hands/feet construction, tool-gripping rules, the action pose library, and the character consistency checklist.
---

# BenchBake Characters (Warm Bakery flat-2D, v2)

## When
Any character or character-animation work in the Warm Bakery direction (owner decision
2026-11-30: characters must be natural — torso and feet, hands, a believable body — and must
actually HOLD their tools in their hands while animating an action). **v2 (wiring session,
owner-approved via the character-demo rev2 proposals):** the construction below replaces the
M12 shape — head ≈ 1/5 → **≈ 1/7**, blocky torso → **slim torso with a visible waist→hip
silhouette**, uniform strokes → **tapered limbs**, mitten hands → **realistic-but-flat hands
that wrap the tool**, plain shoe rects → **shoe with toe box + heel**, apron-as-torso →
**shirt + apron layering**. Style context: STYLE.md, `public/character-demo.html` (the
confirmed target), the extracted `--wb-*` palette. WCAG/44px floors stay binding.

The reference construction lives in `src/components/characters.tsx` (viewBox `0 0 72 150`,
floor line y=148) with the option matrix in `src/game/avatar.ts`; the demo's in-page
"Proposed construction-rule changes" list is the approval for this v2.

## Natural proportions (v2 — the core construction)

- **Head ≈ 1/7 of standing height** (head r=10.5 in a 150-unit figure; was 1/5). Hair sits ON
  the head circle, never replaces it. Face: two eyes, brow lines, smile; one ear.
- **Neck**: a short trunk rect connecting head to torso — never a floating head.
- **Shoulders ≈ 1.7 × head width**, slim. **Torso with a visible waist→hip silhouette**
  (shoulders 34u → waist 24u → hips 30u) so the body reads torso / waist / hips — this matters
  for female-presenting variants (long hair, ponytail, bun, bob all read through it).
- **Clothing layering**: a shirt base torso, then the apron as bib + waist skirt + shoulder
  straps OVER the shirt (straps cross the shoulders, not nothing). Sleeves end mid-forearm,
  skin forearm below.
- **Limbs taper**: upper arm 6.6u (sleeve) → forearm 4.4u (skin); thigh 7.4u → shin 5.6u;
  elbow/knee joints visibly overlap. Arms originate at the shoulder line.
- **Hands**: realistic-but-flat — palm ellipse + thumb + 3 finger separation lines (not a
  mitten blob, not a skeleton hand).
- **Legs**: two segments (hip→knee→ankle), trousers drawn over them.
- **Feet**: shoe with **toe box + heel**, both feet planted on the floor line (sole y=146.5,
  floor y=148) above the soft ground shadow. No floating figures.

## The option matrix (player avatar)
`src/game/avatar.ts` holds the owner-confirmed matrix: **4 skins (Porcelain/Honey/Caramel/
Cocoa) × 6 hairstyles (Short/Long/Bun/Curly/Ponytail/Bob) × 4 hair colors (Noir/Chestnut/
Auburn/Honey) × 4 aprons (Orange/Blue/Green/White) + 6 one-click presets (Sunny, Brook,
Meadow, Ember, Willow, Robin)**. The figure renderer takes the resolved variant; the picker
(`AvatarPicker` in characters.tsx) exposes the matrix with 44px aria-pressed buttons. Old
numeric saves coerce to the nearest preset (`LEGACY_AVATAR_MAP`).

## Tools live in the hands (grip rule — enforced, not aspirational)
When a character performs an action, the tool is IN a hand:

- The hand's palm wraps the tool's handle: draw the handle FIRST, the palm over it, the
  finger lines over the palm (handle → palm → finger lines). The tool's working end (spoon
  blade, peel blade, tray edge) sits where the action happens.
- Two-hand tools (tray, peel) get a second hand on the other end — both arms articulate.
- A tool is never pasted next to a character and never floats.

**Pose-contact verification (owner-requested by name):** the figure-local anchors for the
action poses live in `src/game/inGamePoses.ts` (imported by characters.tsx so drawing and
checks share one source); `src/game/inGamePoseContact.test.ts` runs the contact checks in
`npm test` — stir (spoon blade submerged in the bowl, gripping hand ON the handle, steadying
hand OUTSIDE the bowl on the rim), tray carry (both hands on the tray rear edge), peel load
(both hands on the handle, blade low + level at the oven mouth with the loaf on it), and
feet grounded — including negative tests proving a broken contact fails the suite. The demo
page's own copy of the checks is `public/character-poses.js` (+ `poseContact.test.ts`).

## Action pose library (keep consistent across all scenes)
Build each pose from the same construction in `src/components/characters.tsx`, parameterized
by the resolved avatar variant:

| Action | Pose essentials |
|---|---|
| Stand | Arms relaxed at the sides, gentle idle sway on the torso |
| Mixing / stirring | Lean toward the bowl, mixing arm bent at the elbow, spoon blade IN the batter, other hand on the bowl rim OUTSIDE the bowl |
| Tray carry / slide | Side stance, both hands on the tray's rear edge, one knee bent; the scene's slide group carries tray + palms together |
| Peel load | Baker beside the oven, BOTH hands on the long handle, blade low + level carrying the loaf toward the mouth, body leaning in, head watching, feet grounded |
| Peeking (oven window) | Head tilted toward the glass, hand at the brow |
| Tasting / judging (jury) | Upright, tasting spoon near the chin, other hand on a notepad |
| Explaining (staff comment / crowd cheer) | Facing the player, free hand palm-up |
| Writing notes (insight screen) | Slight lean over the pad, pencil gripped, head down |

## Animation rules
- Animate JOINTS, not the whole figure: rotate the forearm around the elbow, the lower leg
  around the knee (CSS transform on grouped segments with `transform-origin` at the joint,
  `transform-box: view-box`).
- Loop cycles (stirring, cheering) keep the tool's working end on its target through the whole
  cycle (the spoon stays in the bowl) — the tool lives inside the hand group, so the grip
  holds in every keyframe.
- Characters never slide rigidly across the floor — legs step (or the scene cuts).
- Respect `prefers-reduced-motion`: freeze at a natural keyframe pose, keep the grip correct.

## Consistency checklist (before any review pass)
1. Head:torso:legs match the v2 construction (head ≈ 1/7 height, waist→hip silhouette).
2. Every drawn hand grips what it should; the pose-contact tests pass (no floating tools).
3. Feet planted on the floor line with shoe + heel and a soft ground shadow; no floaters.
4. Same palette tokens, same outline weight, same uniform per role across scenes.
5. All poses derive from the pose library (no one-off invented bodies).
6. Phone-first: character legible at 375px; contrast of skin/uniform vs background audited
   (every figure shape carries the `--wb-ink` outline).
7. Record the role's construction choices (colors, uniform, body variants) in DECISIONS.md.
