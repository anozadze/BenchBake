---
name: benchbake-pixelart
description: BenchBake pixel-art style rules. Load before drawing or editing any illustration, avatar, icon, or animation in the Minecraft-like visual direction — covers the palette, the SVG pixel-grid technique, animation rules, and the consistency checklist.
---

# BenchBake Pixel-Art Direction

## When
Any visual asset work in the owner-adopted Minecraft-like direction (owner decision 2026-11-29,
inspiration: `docs/style-inspiration-minecraft.png`). Supersedes the "flat simple shapes" look;
does NOT supersede STYLE.md's WCAG contrast floors or 44px targets — those stay binding.

## Palette (extracted from the inspiration image — do not eyeball)
Extracted programmatically from `docs/style-inspiration-minecraft.png`
(`pngjs` is a devDependency; re-extract with a small script if the reference changes):
warm ambers/oranges dominate, deep browns for shade, near-black (#101010/#202020) outlines,
creams (#f0e0b0, #f0d0a0) for highlights. Map onto the existing CSS variables where a color
already exists (keep var(--choc)/var(--cocoa) roles); introduce new hexes only as
pixel-art palette tokens in one place, documented in the STYLE.md amendment section.

## SVG pixel-grid technique
- Hand-authored inline SVG (current approach — no asset pipeline, keeps everything in-repo
  and styleable). Draw on a coarse pixel grid (e.g. 16×16 or 24×24 units scaled up).
- Every rect/path lands on the grid; no anti-aliased diagonals — use stepped paths.
- Set `shape-rendering="crispEdges"` on pixel elements so edges stay sharp at any scale.
- Blocky, chunky proportions (Minecraft feel): big heads, square hands, thick outlines
  (2px equivalent at display size), simple 2–3 tone shading per object (base + shadow + highlight).
- One consistent light source (top-left in the reference), same outline color everywhere (#101010 family).

## Animation
- Animations are chunky and stepped (stepped keyframe timing, `steps(N)` or discrete frames),
  not smooth tweens — Minecraft sprites move in frames.
- Keep the existing feedback-pass animations (avatar reactions, oven glow, tray toast) but
  restyle them to stepped motion; respect `prefers-reduced-motion`.

## Consistency checklist (before any review pass)
1. Every scene (Bakery, Test/Service/Competition ovens, Tasting Map, Jury, Insight, Start) uses
   the same grid size, outline color, and palette tokens — no half-reskinned app.
2. Contrast: every text/background pair re-audited numerically after the reskin (§9 floors).
3. 44px targets unchanged; pixel art never shrinks touch targets.
4. Phone-first: assets legible at 375px width.
5. DECISIONS.md row appended (palette mapping + any new tokens).
