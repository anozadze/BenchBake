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

> **M14 amendment (2026-11-29, guided tour & accessibility):** the BODY font becomes **Lexend** (the greenhouse benchmark's dyslexia-friendly choice) via `--font-body: 'Lexend','Quicksand',system-ui,sans-serif`, loaded from Google Fonts with `font-display: swap` (the one sanctioned runtime font fetch; self-hosted Quicksand remains the offline fallback). **Baloo 2 stayed the display face until the M12 Warm-Bakery pass** — re-skinned to Lexend 800 at M12 (see §12); Baloo 2 is retired. All §9 floors apply unchanged to Lexend text.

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

Added M09 (same token language, no new colors/fonts): `OverlapMap` — the five Phase 2 maps overlaid into one 5×5 grid (fill = `scoreToColor` of the per-piece average, white Baloo 2 numerals, `--choc` 3px ring where the piece's score spread exceeds 10 — divergence is never color-alone); display-only. `CertifiedStamp` — the certification stamp: `--choc` border + label, decorative `--good` check badge (§9: `--good` is 2.5–2.9:1 on light surfaces and must not carry text).

Added M10 (same token language, no new colors/fonts): `BestPractices` — the season's earned best-practice rules as a Panel list (earned rule: body copy + ✓ prefix in `--choc`, `--cocoa` 4px left border; skipped/locked case: `--tan` 4px border — both pairs numerically ≥ 3:1 non-text), rendered on the card editor. `ChunkyButton` gains a `dark` variant — `--choc` fill with `--panel` text (12.1:1), identical mechanics — for NEW screens' primary actions while the accent-fill pair (§9 known-open ≈2.6:1) waits on the M12 decision (same treatment §11 sanctioned for the tour).

## 8. Icons, illustration, sound

- Icons: emoji in demo/mockups; scene tabs, scene titles and the hint bar use emoji symbols per scene (🥣 Bakery, 🥮 Test Oven, 🍞 Service Oven, 🏆 Competition Kitchen, 🗺️ Tasting Map, ⚖️ Jury) — adopted 2026-11-29 after owner feedback that scenes did not "show the actual things". One icon set (e.g. Lucide, stroke style, `--cocoa`) still replaces these before the Phase 1 polish gate — track in DECISIONS.md.
- Illustration: inline-SVG scene illustrations in a warm line style, brown ink, palette tokens only (`OvenIllustration`, `BakeryIllustration`) — sanctioned 2026-11-29 after owner feedback ("ovens and bakery should have real images and animations"). No raster/external assets.
- **Warm pixel art (sanctioned 2026-11-29, owner pick):** the landing story + banner (`PixelStory`) are hand-built SVG pixel scenes (25×14 cell grid, `shape-rendering: crispEdges`) in BenchBake-warm token colors — the owner explicitly chose the warm palette over a classic Minecraft look. Tone fills for the warm-trio buttons derive darker same-hue values via `color-mix(... % var(--choc))` from existing tokens (no new palette entries); `--panel` text on them stays ≥ 4.5:1.
- Sound: optional; cozy, soft. Off by default, toggle in top bar. Defer until core loop works.

> **M11 amendment (2026-11-30, audio wiring):** the sound toggle is a 44px round TopBar button (🔇/🔊 glyph, `aria-pressed` carries the state) rendered on every screen with audio — kitchen scenes, jury/insight/campaign-end, the franchise shell, the start screen and the class board — placed just left of the read-aloud toggle and reusing its exact token pair (`--cocoa` on `--panel-soft` = 7.01:1; `--oven-text` on `--choc` = 10.70:1) plus the same `:focus-visible` accent-dark ring (`.sound-toggle` in tokens.css). No new colors. The state persists in the save (`soundOn`, default false = OFF per §8); playback unlocks on the first pointerdown/keydown (autoplay policy); all cues/ambient live behind `src/game/audio.ts` per `docs/audio-design.md` — scenes only request named cues. The ambient background music is a single owner-provided licensed track (`public/audio/music.wav` — see `MUSIC-CREDIT.txt`); the three synthesized pads were removed at the owner's request (2026-11-30). Sound remains OFF by default.

## 9. Accessibility floor

- Text contrast ≥ 4.5:1 for body copy (Quicksand on cream passes at `--ink`/`--cocoa`; do not use `--tan` for body copy).
- Accent-colored **text** on light backgrounds must use `--accent-dark` (`#b9612a`, ≈3.6:1 on cream); raw `--accent` (`#e8833a`) is only 2.25:1 on cream and is reserved for fills, shadows and non-text decoration (found by M01 playtest review, 2026-11-29). Known open item: primary button label (`--panel` on `--accent` ≈ 2.6:1) — **RESOLVED at M12**: primary buttons now use `--wb-shade` fill + white label = 4.78:1 (see §12).
- All interactive elements keyboard-reachable; map cells focusable.
- Never encode game meaning in color alone — the map keeps score numbers visible for this reason.

---

## 10. Pixel-art direction — "Blocky Bakery" (owner Minecraft-style pass, 2026-11-29)

> **M12 demotion (2026-11-30, owner confirmation):** this direction now applies to ICONS and
> small glyphs only (`pixel.tsx` sprite renderer). Scene illustrations and characters are
> Warm Bakery flat 2D again — see §12. The §10 palette tokens stay for the icon layer.

**Owner decision (interview, one round):** the app's graphics were too simple. New direction:
Minecraft-like pixel art per `docs/style-inspiration-minecraft.png` (warm chunky pixel kitchen,
blocky baker with hat + apron, tiled warm background, limited palette, soft 2–3 tone shading).
Binding rules live in `.vibe/skills/benchbake-pixelart/SKILL.md`; this section amends (does not
replace) §§1–9.

**Scope (owner-confirmed):**
- **Illustrations + icons only** — `BakerAvatar`, `BakeryIllustration`, `OvenIllustration`,
  `OvenWindow` (chrome of the window), `QuantityIcons`, and every UI-owned icon (scene tabs,
  titles, hint bar, dial icons, list bullets). The UI chrome (ChunkyButton, Panel, SceneTabs,
  TimerPill, TopBar, sliders) keeps its §2 look — rounded, warm, unchanged.
- **§5 tasting map is NOT pixelated** — the continuous heat-map is the shared data language
  (owner decision §5 stands; pixel-identical everywhere).
- **Hand-drawn inline SVG kept in-repo** (owner-confirmed over sprite sheets): string-grid
  sprites rendered by `src/components/pixel.tsx` (run-length merged rects,
  `shape-rendering="crispEdges"`). No raster assets, no pipeline.

**Palette:** the locked §3 palette stays for ALL text/UI. The illustration layer additionally
uses the pixel-art tokens extracted programmatically from the inspiration image (defined in
`src/styles/tokens.css`, used only by `pixel.tsx` + the scene illustrations — never for text,
so the §9 floors are untouched):

```css
--px-outline: #202020;     /* sprite outlines (near-black, reference #101010/#202020) */
--px-amber: #f0b050;       /* wall tiles, wood base */
--px-amber-soft: #f0c070;  /* mid amber */
--px-amber-deep: #e07000;  /* deep amber / wood shade */
--px-shadow: #c05000;      /* deepest shade */
--px-cream: #f0e0b0;       /* highlight */
--px-cream-soft: #f0d0a0;  /* soft highlight */
```

Roles map onto existing tokens where one exists: browns = `--cocoa`/`--tan`, glow/orange =
`--accent`/`--accent-dark`, oven interior = `--oven-dark`/`--oven-warm`, greenery = `--good`.

**Technique & consistency:**
- Coarse pixel grid (icons ≈ 10–16 units; scene illustrations on a 5px unit grid); every rect
  on-grid; no anti-aliased diagonals — stepped shapes only; thick near-black outlines.
- Blocky Minecraft proportions: big square head, chunky hat, 2–3 tone shading per object
  (highlight top-left — one shared light source), shared `ChefFigure` for every baker.
- Game-data emoji (franchise kitchen profiles, failure-card icons) are NOT changed in
  `src/game/` — they render through the `PixelFromEmoji` alias table so they draw as pixel
  icons too; unknown emoji fall back to the emoji glyph.
- **Animation is stepped**: `steps(N)` discrete frames (glow flicker, steam puffs, spoon stir,
  door drop, tray slide, map pop-in, popup pop-in, score count-up in 8 steps via
  `useCountUp`). All loops remain decorative, never gate input, and are off under
  `prefers-reduced-motion` (§6 stands).
- Every scene shares the same grid, outline color and tokens — no half-reskinned app.

---

## 11. Guided-tour overlay (M14, 2026-11-29)

The spotlight overlay (`GuidedTour`) is sanctioned UI built ONLY from existing tokens:

- Spotlight: a rounded hole (radius 14px, +6px breathing room, 4px `--choc` ring) over the
  target element; the dim is a warm chocolate veil (`rgba(46,26,12,.62)` via the hole's
  box-shadow) — same "warm dim" language as §6's failure backdrop, never a hard blackout.
- Step card: `--panel` card, `--radius`, `--shadow-panel` + 3px `--choc` focus ring. Title
  Baloo 2 800 18px `--choc`; body Lexend 14px `--choc`; step count/skip in `--cocoa`.
- Tour buttons reuse the ChunkyButton mechanics (min-height 44px, 4px bottom edge, 3px
  press). The primary action ("Next"/"Done") is a **`--choc` fill with `--panel` text**
  (12.1:1) — NOT the accent fill: `--panel` on `--accent` is the §9 known-open ≈2.6:1 pair,
  and new UI must meet the floor today. The accent fill stays untouched everywhere else
  (the M12 polish gate owns that global decision).
- Targets are marked with `data-tour="<name>"` attributes in the scenes; the tour never
  restyles the spotlighted elements themselves.
- Keyboard contract: Esc skips, ←/→ move, Tab is trapped in the card; focus sits on the
  step card (which names the target — a focused slider would eat the arrow keys); step
  changes announce via a visually-hidden `aria-live="polite"` region; `prefers-reduced-
  motion` disables the glide/pulse.
- Read-aloud toggle: a 44px round TopBar button (🔈/🔊 emoji glyph — the pixel layer is
  intentionally NOT extended in M14; M12 owns icon consistency), state via `aria-pressed`.

---

## 12. Warm Bakery re-skin (M12, 2026-11-30 — owner-confirmed direction)

**Concept lock holds: the re-skin changes PRESENTATION ONLY** — never content, layout
information architecture, or the sim. The confirmed visual reference is
`public/warm-bakery-demo.html` (smooth flat 2D, warm extracted palette, soft shadows,
gentle depth cues, Lexend, NO pixel grids on scene illustrations, NO blob characters).
The §10 pixel-art direction is **demoted to icons/small glyphs** (owner confirmation):
`src/components/pixel.tsx` keeps rendering the UI icon set (scene tabs, titles, hint bar,
dial/ingredient icons, `PixelFromEmoji` aliases); scene illustrations and characters are
Warm Bakery flat 2D again. §5's tasting map stays a continuous heat-map, pixel-identical
everywhere.

**New palette tokens** (illustration layer + chrome accents only, defined once in
`src/styles/tokens.css`; text keeps the §3 inks so every §9 pair is computed on unchanged
inks — numeric audit in DECISIONS.md M12 rows):

```css
--wb-amber:#f0c070; --wb-orange:#e07000; --wb-shade:#c05000; --wb-deep:#8a3d08;
--wb-cream:#f0e0b0; --wb-ink:#202020; --wb-paper:#fdf6e9; --wb-border:#f0e2c2;
--wb-glow:#fbe8c8; --wb-tile-a:#f3e3c6; --wb-tile-b:#f0dfbf; --wb-tab:#fff4dc;
--wb-tab-border:#ecd7ac; --wb-hint:#fff7e6; --wb-hint-border:#e7cf9d;
--wb-topbar-a:#fbe3b7; --wb-topbar-b:#f8d9a0; --wb-topbar-border:#eed9ae;
--wb-pill-text:#fff7e8; --wb-shadow:0 10px 24px rgba(90,55,20,.14),0 2px 6px rgba(90,55,20,.10);
```

**Chrome language (one consistent look across all scenes):** page = soft top glow over faint
warm tiles on `--bg`; TopBar = amber gradient with a chocolate-bar logo mark; scene tabs =
pill cards, active = `--wb-tab` fill + `--wb-tab-border` + `--wb-shadow`; panels/cards =
`--panel` paper + 1.5px `--wb-border` hairline + `--wb-shadow` (soft, not the old offset);
hint bar = dashed `--wb-hint` card; timer pill = `--choc` with `--wb-pill-text` label and an
inset bottom edge. Buttons keep the §2 chunky press mechanics.

**Typography:** the display face becomes **Lexend 800** (the demo uses Lexend for
everything; the M14 note's "until M12 re-skins typography" clause fires now):
`--font-display: 'Lexend','Quicksand',system-ui,sans-serif`. Baloo 2 is retired (the woff2 is
removed from the bundle); Quicksand stays the self-hosted offline fallback; the Google Fonts
Lexend fetch remains the one sanctioned runtime font request (M14).

**§9 known-open RESOLVED:** the primary button label pair (`--panel` on `--accent` ≈ 2.6:1)
is replaced by `--wb-shade` (#c05000) fill + pure white label = **4.78:1** (AA small text),
with a `--wb-deep` bottom edge. The `dark` (--choc) variant stays for ceremony screens.
Also fixed at M12: `.slider__value` moved `--accent-dark` → `--choc` (4.20:1 at 15px/800 was
below the 4.5 small floor — the M17-flagged pair; now 12.11:1).

**Motion:** smooth and gentle (flat 2D, no stepped pixel frames): glow/steam/stir loops,
door swing, pop-ins and the score count-up all ease in `src/styles/motion.css` /
`useCountUp.ts`; `prefers-reduced-motion` freezes every loop at a natural pose.

**Characters (binding: `.vibe/skills/benchbake-characters`):** all human figures are built
in `src/components/characters.tsx` — natural proportions (head ≈ 1/5), neck, apron torso,
two-segment arms with mitten hands that GRIP their tools (tool drawn inside the hand group,
palm over the handle, finger lines over it — grip-correct in every keyframe), two-segment
legs, grounded feet + soft shadow; the pose library (stand / mix / tray / peek / judge /
explain / write) is reused per scene; joint-based smooth animation with reduced-motion
freeze. The demo's blob-baker is gone. The player picks one of **6 avatar variants** (skin
tone + apron color, `src/game/avatar.ts`) on the start screen; the pick persists in the save
(`GameState.avatar`, coerce default) and the baker appears in the Bakery and oven scenes,
the jury and the insight screens.

**Scene illustrations:** layered flat-2D inline SVG (`BakeryIllustration`,
`OvenIllustration`) with soft shadows + 1–2 depth cues (wall gradient, counter layering,
vignette), `--wb-*` tokens + `--wb-ink` outlines, rounded friendly shapes.

---

## 13. Warm Bakery wiring session (2026-11-30 late — owner-confirmed demo queue integrated)

The owner-approved demo pages are now the in-game targets (presentation only; concept lock
held — no teaching content, layout information architecture, or sim changes):

- **Intro story**: `vibe/landing-pixel-intro` (0b6f357) folded in and restyled from pixel-art
  to Warm Bakery flat-2D — `src/components/WarmStory.tsx` (+ `warmstory.css`) keeps the
  interview-confirmed 3 beats (mix + tray into the Service Oven → jury tasting with score
  bubbles → cheering crowd at the franchise bakery), ~4.2s/scene, 500ms recede, skippable
  (`story-skip`). It plays before a fresh campaign ONCE per device (persisted
  `benchbake-story-seen` localStorage flag), is skipped deterministically on any `?turbo=…`
  harness URL, and is replayable from the start screen (`start-story`). The start screen also
  carries the uniform warm-trio option cards (Continue = orange, Start over = green,
  Resume-by-code = tan; 6px top borders, bottom-pinned actions) over the calm
  `WarmBakeryBanner` loop. `ChunkyButton` gained the `tone` prop (`good`/`cocoa`,
  color-mix-derived from existing tokens, label ≥ 4.5:1).
- **Characters v2** (`.vibe/skills/benchbake-characters` amended — the demo rev2 proposals are
  the approval): `src/components/characters.tsx` now builds the figure at viewBox
  `0 0 72 150` — head ≈ 1/7, slim shoulders ≈ 1.7× head width with a waist→hip silhouette,
  tapered limbs, realistic-flat gripping hands, shoe + heel feet on the floor line, shirt +
  apron layering, 6 hairstyles. The player picks the full matrix (4 skins × 6 hairstyles ×
  4 hair colors × 4 aprons + 6 presets) in `AvatarPicker`; the choice persists as
  `GameState.avatar` (an `AvatarChoice`; legacy numeric saves coerce via
  `LEGACY_AVATAR_MAP`). Pose-contact checks for the in-game stir/tray/peel poses live in
  `src/game/inGamePoses.ts` and run in `npm test` (`inGamePoseContact.test.ts`).
- **Ovens**: `OvenIllustration` renders the three owner-approved oven-demo designs (Test =
  black countertop electric with glass door + 3 dials; Service = white wood-fired range with
  flame firebox + bake compartment; Competition = dark steel bakehouse oven with arched
  mouth, brass rail, leaning peel). In the wood-fired ovens the bake tray sits on the stone
  ledge ABOVE the flame chamber — never inside the fire. The M12 close-out tray insert is
  unchanged: one slide group, tray + both palms, slides fully in and centered.
- **Bakery scene**: `BakeryIllustration` is the kitchen-demo rebuild — layered depth (night
  window, light shafts, stocked shelves, glowing brick oven), flour-dusted work table with
  the batter bowl centered on its surface and the baker reaching accordingly.
- **Easter egg** (owner's EST. 1923 rolling pin, `references/easter-egg/`): founding plaque on
  the start screen, flour-dusted rolling-pin shelf prop in the bakery, "EST. 1923" engraving
  on the jury table, and a 1923 flavor line on the start screen. Decorative/flavor only —
  never in teaching content (concept lock).

---

## 14. Oven insertion demo + bakery polish session (2026-11-30 late — append-only)

- **Owner-confirmation demo page** `public/oven-insertion-demo.html` joins the public demo
  family (`warm-bakery-demo` / `character-demo` / `oven-demo` / `kitchen-demo`): standalone,
  dependency-free, `--wb-*` illustration layer + locked §3 text inks, the one sanctioned
  Google-Fonts Lexend fetch, 44px controls, every loop frozen under `prefers-reduced-motion`
  (panels hold a natural keyframe). It presents the insertion/tray-out options for the owner
  to pick; **nothing in it is game wiring**. A tiny `window.__seek(panel, t)` hook renders a
  panel at an exact loop time for review screenshots.
- **In-game art fixes (owner-ordered, presentation only)**: the Bakery batter bowl renders
  IN FRONT of the spoon (batter surface + bowl front wall layered after the baker) and sits
  slightly lower on the work table; the Test Oven stands ELEVATED on a counter block
  (countertop appliance) so the insert is a short reach; the Service/Competition baking
  shelves and every tray landing/tray-out rect come from one geometry table
  (`src/game/inGamePoses.ts` `OVEN_GEOMETRY`) that the pose/tray-contact tests assert against.
- **Tray-out language (owner pick "oven ledge")**: the done phase slides the tray partially
  out onto the oven's own ledge (`bb-tray-out`, cosmetic 0.9s) and rests it there — never on
  the ground — with a gentle `bb-zoom-done` camera zoom (scale 1.06) toward the browning
  tray. Both live in `src/styles/motion.css` and freeze under `prefers-reduced-motion`.
  Timing windows are unchanged (2s loading phase, 1.9s `bb-tray-in`).

---

## 15. Owner picks wiring + menu polish (2026-11-30 late — append-only)

The owner reviewed the live demos and picked the final options plus three menu
changes; wired in this session (presentation + menu flow only — concept lock
held, no teaching-content/sim changes):

- **Oven insertion = A2, tray-out = T4** (owner: "My pick is A2 and T4, but
  always with oven gloves over the hands"; targets = the A2/T4 panels of
  `public/oven-insertion-demo.html`). The oven scenes' loading and done phases
  are now SCENE-CUT CLOSE-UPS at the oven front (`OvenIllustration`): a
  per-oven close-up window (`OVEN_GEOMETRY.cu` in `src/game/inGamePoses.ts`)
  is mapped onto the viewBox by `closeupTransform()`; only two arms + the
  tray are drawn, and **every close-up hand is an oven-glove MITT**
  (`GloveMitt` in `characters.tsx`, `--wb-orange`/`--wb-shade`, class
  `bb-mitt`) gripping the tray's rear edge in every frame. A2 insert: the tray
  slides fully in (`bb-tray-in`, original 1.9s) centered in the cavity length
  on the bake ledge, then the door closes at the phase cut. T4 tray-out
  (supersedes the earlier oven-ledge T2): gloved hands pull the tray out and
  set it on the flour-dusted worktable prop beside the oven (drawn in every
  phase; `trayOutRect` = table contact, asserted by the tray-contact tests
  incl. ground/floating negatives); the gentle done zoom (1.06) is kept, folded
  into the close-up scale. Timing windows unchanged (2s loading / 1.9s insert
  / cosmetic 0.9s tray-out) — pacing untouched. Reduced-motion freezes the
  tray-out at its end pose (on the table).
- **Avatar editor as a menu**: avatar selection from the start screen opens a
  full overlay (`AvatarEditor`): left category menu (line icons + chevrons;
  Presets/Skin/Hairstyle/Hair color/Apron), center grid of square rounded
  option tiles (selected = 3px `--wb-shade` border), right large live preview
  on a platform + "Finished editing" pill. Keyboard reachable, ≥44px targets,
  §9 pairs, zones stack vertically ≤760px (responsive styles live in the
  stylesheet, never inline). The `avatar-*` data-testids are unchanged (now
  inside the overlay) — the e2e contract is stable.
- **Music on the main menu**: with sound ON, `public/audio/music.wav` starts
  at the start screen (module autoplay rules unchanged: unlock on first
  pointerdown/keydown starts the recorded mood; toggle ON at the menu starts
  it immediately; OFF stops everywhere; OFF by default; /#board stays
  music-free).
- **Story on every new game** (owner: "play the bakery story (3 scenes) by
  default when starting a new game"): WarmStory plays by default on each NEW
  campaign; the suppression flag is session-scoped
  (`benchbake-story-seen-session`), skippable + replayable as before, still
  auto-skipped on ?turbo harness URLs.
