# BenchBake — Visual Style Guide (v1.0)

**Decided 2026-11-29.** This file is binding for all future BenchBake sessions: before creating or editing any UI, follow it. Do not introduce new colors, fonts, or layout patterns beyond what is written here — extend this file first (append + decision log) if something new is truly needed.

Source demos (keep for reference, do not ship): `design-demos/`.

## 1. Identity & tone

- **Style name: "Cozy Bakery."** Warm, forgiving, mentor-like. The oven glows; the jury feels like a kind judge, not an examiner.
- Fun first (owner decision): motion, juice, and tactile feedback are welcome; pedagogy lives in the content, not in sterile presentation.
- Audience: university students on laptops. Density can be moderate; mouse-first.
- Failing is friendly: never red-alarm aesthetics for failure states; use the warm palette + diagnostic copy.

## 2. Layout system

**Scene-based screens** (owner decision): one full-screen scene at a time, never a single dashboard.

- Top bar (present on every scene): game wordmark left, round/qualifier context center-left, kitchen timer right (pill-shaped, dark chocolate background).
- Scene navigation: rounded tabs directly under the top bar; active tab merges visually with the page background.
- Scenes: **Bakery** (batter tuning) → **Service Oven** → **Tasting Map** → **Jury**. Test Oven and Competition Kitchen are scenes of their own, same chrome.
- Scene body grid: `left controls (≈300px) · center stage (flex) · right feedback panel (≈320px)`, max-width 1280px, centered. Panels are rounded cards (radius 16–20px) with a soft offset shadow (`0 6px 0 rgba(107,74,47,.12)`) — chunky, tactile, not glossy.
- Primary buttons: accent fill, darker same-hue bottom edge (`box-shadow: 0 4px 0 <darker>`), pressing translates down 3px. Secondary: soft tan fill, same mechanics.
- Sliders are the universal input for batter tuning; accent-colored thumb.

## 3. Color tokens

Locked palette (owner-verified against V1 in `design-demos/palette-compare.html`):

```css
:root {
  /* surfaces */
  --bg:        #f6e8d2;  /* page background, warm cream */
  --panel:     #fffaf0;  /* cards */
  --panel-soft:#f9f0de;  /* secondary fills, ghost buttons, comment wells */

  /* inks */
  --choc:      #4a2c1a;  /* headings, primary text on light */
  --cocoa:     #6b4a2f;  /* secondary text, icons */
  --tan:       #a9825f;  /* muted text, labels */

  /* oven glow (single accent) */
  --accent:      #e8833a;
  --accent-dark: #b9612a;  /* button bottom edges, pressed states */

  /* tasting map semantic colors */
  --good: #7aa05a;  --mid: #e8833a;  --bad: #c85a4a;
}
```

Rules:
- One accent only (oven-glow orange). Never introduce a second saturated accent hue.
- The oven interior and the Competition Kitchen use dark browns (`#3c2413`, `#5d3d24`) with `#ffe9d2` text; this is the only sanctioned "dark" context in the UI.
- Failure/error text may use `--bad`; success may use `--good`. No other semantic colors.

## 4. Typography

Self-hosted variable fonts (owner decision: zero network dependency at runtime). Files live in `assets/fonts/`:

- `Baloo2-Variable.woff2` → display font: headings, buttons, timer, map scores.
- `Quicksand-Variable.woff2` → body font: copy, labels, comments.

```css
@font-face {
  font-family: 'Baloo 2';
  src: url('/assets/fonts/Baloo2-Variable.woff2') format('woff2');
  font-weight: 400 800;
  font-display: swap;
}
@font-face {
  font-family: 'Quicksand';
  src: url('/assets/fonts/Quicksand-Variable.woff2') format('woff2');
  font-weight: 300 700;
  font-display: swap;
}
```

Scale: scene titles 18–20px (Baloo 2, `--choc`), panel headings 16–18px, body 13–14px, map cell scores 16–18px (Baloo 2, white), timer 18–20px. System fallback stack: `'Baloo 2','Quicksand',system-ui,sans-serif`.

## 5. The tasting map — shared visual language

The map is the game's data language across Phase 1, the jury, and all Phase 2 franchise comparisons. It must be pixel-identical everywhere (owner decision: **continuous heat-map**).

- SVG grid, 5×5, gap 5px, cell radius 8px.
- Cell fill = continuous gradient by score 1→5: `#c85a4a` → `#e8833a` → `#7aa05a` (interpolate in a shared helper, e.g. `mapColors.ts`, so every screen matches).
- Big score number inside each cell (Baloo 2, white, 16–18px); hover/tap reveals the cell's jury comment.
- Selected cell: `outline: 3px solid var(--choc)`.
- The same color function colors every map-like surface: jury final tray, franchise comparison grids, drift-episode maps. Never restyle per-screen.

## 6. Motion & juice

- Prefer Framer Motion if present in the runtime; degrade to CSS transitions otherwise (per AGENT.md).
- Sanctioned patterns: button press (translate + shadow collapse), tray/bake reveal (cells pop in with 30–50ms stagger), timer pill pulse in the last 2 minutes, jury comment cards sliding in. Nothing faster than 150ms or slower than 400ms.
- **Ambient scene loops (sanctioned 2026-11-29, owner feedback pass):** decorative loops in the inline-SVG scene illustrations — oven-glow pulse while baking (1.6s), steam wisps on a fresh bake (2.6s), stirring spoon in the Bakery (3s). These are dressing, not interaction feedback; they never gate input and are disabled under `prefers-reduced-motion` (see `src/styles/motion.css`).
- **Pixel story & banner loops (sanctioned 2026-11-29, owner landing-page request):** `PixelStory` (`src/components/pixelstory.css`) — kick-off story scenes ~4.2s each with a 500ms scale/fade recede, score-bubble pops (320ms), tray slide (1.4s), oven glow-in (900ms); ambient banner loops (stir 900ms, bob 1.2s, cheer 600ms, steam 2.2s, glow 2.4s, confetti 2.4s). All decorative, never gate input, all off under `prefers-reduced-motion`.
- No screen-shake or harsh flash on failure; use a warm dim + the diagnostic insight card.

## 7. Component inventory (single source of shapes)

Build these once, reuse everywhere: `TopBar`, `SceneTabs`, `TimerPill`, `Slider`, `ChunkyButton` (primary/ghost + warm-trio tones `good`/`cocoa`, 2026-11-29), `Panel` (card), `OvenWindow` (rounded, 8px `--choc` border, radial glow), `TastingMap`, `CommentCard`, `RecipeCard`, `InsightCard` (failure diagnostics), `PixelStory`/`PixelBakeryBanner` (warm pixel-art scenes, 2026-11-29). Oven dials/settings render as small rounded stat chips.

## 8. Icons, illustration, sound

- Icons: emoji in demo/mockups; scene tabs, scene titles and the hint bar use emoji symbols per scene (🥣 Bakery, 🥮 Test Oven, 🍞 Service Oven, 🏆 Competition Kitchen, 🗺️ Tasting Map, ⚖️ Jury) — adopted 2026-11-29 after owner feedback that scenes did not "show the actual things". One icon set (e.g. Lucide, stroke style, `--cocoa`) still replaces these before the Phase 1 polish gate — track in DECISIONS.md.
- Illustration: inline-SVG scene illustrations in a warm line style, brown ink, palette tokens only (`OvenIllustration`, `BakeryIllustration`) — sanctioned 2026-11-29 after owner feedback ("ovens and bakery should have real images and animations"). No raster/external assets.
- **Warm pixel art (sanctioned 2026-11-29, owner pick):** the landing story + banner (`PixelStory`) are hand-built SVG pixel scenes (25×14 cell grid, `shape-rendering: crispEdges`) in BenchBake-warm token colors — the owner explicitly chose the warm palette over a classic Minecraft look. Tone fills for the warm-trio buttons derive darker same-hue values via `color-mix(... % var(--choc))` from existing tokens (no new palette entries); `--panel` text on them stays ≥ 4.5:1.
- Sound: optional; cozy, soft. Off by default, toggle in top bar. Defer until core loop works.

## 9. Accessibility floor

- Text contrast ≥ 4.5:1 for body copy (Quicksand on cream passes at `--ink`/`--cocoa`; do not use `--tan` for body copy).
- Accent-colored **text** on light backgrounds must use `--accent-dark` (`#b9612a`, ≈3.6:1 on cream); raw `--accent` (`#e8833a`) is only 2.25:1 on cream and is reserved for fills, shadows and non-text decoration (found by M01 playtest review, 2026-11-29). Known open item: primary button label (`--panel` on `--accent` ≈ 2.6:1) — decide a sanctioned treatment before the M12 polish gate.
- All interactive elements keyboard-reachable; map cells focusable.
- Never encode game meaning in color alone — the map keeps score numbers visible for this reason.
