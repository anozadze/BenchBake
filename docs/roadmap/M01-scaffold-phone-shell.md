# M01 — Project scaffold & phone-first shell

**Depends on:** nothing (first milestone)

## Goal
A runnable Vite + React + TypeScript app whose shell is navigable on a phone, styled with the locked BenchBake look — no game logic yet.

## Scope
1. Scaffold Vite + React + TypeScript in the repo root (`src/` per `canvas-react` skill structure: `src/game/`, `src/scenes/`, `src/components/`).
2. Move `design-demos/fonts/Baloo2-Variable.woff2` and `Quicksand-Variable.woff2` to `src/assets/fonts/`; self-host via `@font-face`, zero runtime network dependency.
3. Port the locked "Cozy Bakery" V1 palette and typography from `STYLE.md` into CSS custom properties (single tokens file).
4. Scene-shell navigation: a simple scene switcher (Bakery, Oven, Tasting Map, Jury, plus placeholder stubs) proving full-screen scene transitions — not a dashboard.
5. Phone-first viewport: correct meta viewport, tap-sized controls, scenes legible at 375px width.
6. Static build config verified (`npm run build`) so later hosting is trivial.

## Out of scope
Any game state, simulation, or real scene content. Placeholder stubs are fine.

## Acceptance checklist
- [ ] `npm run dev` and `npm run build` succeed from a clean install
- [ ] Fonts render offline (no font-related network request)
- [ ] All palette/typography values come from the tokens file, matching `STYLE.md`
- [ ] Scene shell navigates between all placeholder scenes with transitions
- [ ] Checked in a phone viewport (375px) and on desktop — no overflow, tap targets ≥ 44px
- [ ] `playtest-reviewer` run on the shell

## Session notes
Load skills `benchbake-style` and `canvas-react` before any UI work. Spawn `scene-builder` for the shell and tokens. Read `STYLE.md` first — it is binding.
