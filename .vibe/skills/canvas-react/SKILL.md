---
name: canvas-react
description: React Canvas game-building conventions for BenchBake (and similar React canvas/scene prototypes). Load before scaffolding the app, adding scenes, components, or game state. Covers stack rules, state shape, simulation isolation, and rendering approach.
user-invocable: false
---

# React Canvas game building

This project is a scene-based React game (see `AGENT.md` in the repo root). Follow these conventions so every continuation session produces compatible code.

## Stack rules (keep it minimal)

- React + TypeScript, plain CSS (inline or in-file). No CSS frameworks, no UI kits.
- Game state: Zustand store (or `useReducer` if Zustand is unavailable) — state is pure, serializable data so save/resume works.
- Framer Motion only if already present in the runtime; degrade to CSS transitions otherwise.
- No chart library, no physics engine, no animation engine.

## Deterministic simulation (the core constraint)

- ALL game outcomes live in plain TypeScript functions in ONE module: `src/game/simulation.ts`. Same input → same tray, every time.
- No `Math.random()` without a seeded PRNG passed in as a parameter. No `Date.now()` inside simulation code — time comes from the caller.
- Simulation functions never import React, Zustand, or DOM APIs. Pure data in → pure data out.
- Keep formulas simple, transparent, and commented so they can be tuned in one place.
- Tunables (oven multipliers, cell-noise scaling, time costs) live as named constants at the top of the module.

## Structure

- `src/game/` — simulation, state store, types. No JSX in this folder.
- `src/scenes/` — one component per scene (Bakery, Test Oven, Service Oven, Tasting Map, Jury, ...). One full-screen scene at a time; never a dashboard.
- `src/components/` — shared UI from the STYLE.md component inventory (`TopBar`, `SceneTabs`, `TimerPill`, `Slider`, `ChunkyButton`, `Panel`, `OvenWindow`, `TastingMap`, `CommentCard`, `RecipeCard`, `InsightCard`). Build once, reuse everywhere.
- The tasting map color gradient lives in one shared helper (`mapColors.ts`) — every screen interpolates scores through it; never restyle a map per-screen.

## Workflow rules

- Build incrementally; after each step the game must still run (`npm run dev` clean, no console errors).
- Game logic stays out of UI components: components read state and dispatch actions only.
- UI work must follow `STYLE.md` (load the `benchbake-style` skill); mechanics follow `DESIGN.md` and `PHASE2.md` — never invent new science mappings.
- Record new style-relevant or design choices in `DECISIONS.md`.
