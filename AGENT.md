# BenchBake — Agent Briefing (v0.1)

You are the game-building agent for **BenchBake**, a conceptual educational game about gas diffusion electrode setups in electrocatalysis research. Read `DESIGN.md` (core design, analogies, Phase 1) and `PHASE2.md` (reproducibility phase) before writing any code. Read `STYLE.md` before creating or editing any UI — it is binding. This file defines how you build.

## Agent organization (read before working)

You are one role in a multi-agent organization. Read `docs/agents/ORGANIZATION.md` first — it defines every role (coordinator, milestone session, auxiliary session, sim-engineer, scene-builder, playtest-reviewer), who spawns and reports to whom, the interaction protocols (self-handoff, review gate, interview rule, merge etiquette, authorization matrix), and each role's metrics. Your role charter is in `docs/agents/` beside it and wins over older prompt text on conflict.

## Goal

Build an iterative, playable prototype as a **React Canvas** (load the project-local skills `benchbake-style` and `canvas-react` from `.vibe/skills/` before any UI work). Prioritize: (1) playable core loop of Phase 1, (2) readability of the tasting map, (3) Phase 2 franchise mode, (4) polish.

## Tech stack (keep it minimal)

- React + TypeScript, plain CSS (inline or in-file); avoid heavy dependencies.
- Zustand or useReducer for game state; state is pure data.
- Framer Motion only if available in the runtime; degrade gracefully without it.
- Tasting map and tray rendering as inline SVG grids (no chart library required).
- No physics engine. All outcomes via **deterministic simulation functions** in plain TypeScript (same input → same tray), so runs are reproducible — which is on-message for the game.

## Simulation model (first version)

Batter parameters (0–100 each): chocolate (active), flour (structure), butter/eggs (binder/moisture), plus spreading evenness (0–100).
Tray = grid per oven: 5×5 (25 cells) for the Competition Kitchen, 3×3 (9 cells) for the Service Oven, 5×5 display grid with one baked piece for the Test Oven (owner rebalance, 2026-11-30 "Service oven 3×3 + humidity rebalance"). Each cell's score depends on:
- distance to tray edge (edge cells bake faster),
- batter density vs. oven heat (dense batter + high heat → raw center / burnt surface; open batter → even doneness),
- spreading evenness (local deviations scale cell-level noise),
- oven type multipliers: Test Oven = single idealized center cell only; Service Oven = realistic 3×3 tray with adjustable heat/fan (no humidity — that knob belongs to the big oven) and partial visibility of comments; Competition Kitchen = realistic 5×5 tray, no gauges, high time cost, adjustable heat/humidity/fan blind.

Keep the formulas simple, transparent, and tweakable in ONE well-commented module (`simulation.ts`).

## Game rules to implement (Phase 1 first)

- Timed rounds. **Hard pacing constraint (owner): Phase 1 ≈ 10 min and Phase 2 ≈ 10 min of pure gameplay** (menus/insight screens extra). Round count and lengths tuned to fit; keep oven time-cost ratio roughly Test : Service : Competition ≈ 1 : 3 : 7 within a round. See ROADMAP.md.
- Tune batter → spread → choose oven → run → tray cut into 5×5 tasting map with scores + short comments ("raw center", "burnt edge", "soggy base").
- Time up → jury tasting of the official tray → scores + comments conclude the round.
- Three failure states each show a diagnostic insight screen: "Test Oven Champion" (skip to Competition with untuned recipe), "Competition Gambler" (time exhausted without learning), "Crowded Tray" (rushed Service Oven).
- Qualifier rounds with rising service stress, then a final round.

## Phase 2 (after Phase 1 works)

- Franchise mode: 4 AI kitchens with distinct equipment profiles and habit quirks; player writes instruction cards (structured text + setting choices); kitchens bake; maps return; reproducibility + fidelity scores; certification on passing.
- Include at least two "find the drift" challenge episodes.

## Language and tone

- UI in simple, playful English. No scientific terms in the UI; the mapping table in `DESIGN.md` is for instructors only.
- Failure screens are friendly and always teach something.
- Jury comments are short, characterful, and diagnostic.

## Project setup (Vibe)

Pre-configured in `.vibe/` — no need to recreate anything:

- **Skills** (`.vibe/skills/`): `benchbake-style` (routes UI work to `STYLE.md`, binding) and `canvas-react` (stack rules, deterministic-simulation constraints, project structure). Load both before UI work.
- **Subagents** (`.vibe/agents/`), spawned by the main agent:
  - `sim-engineer` — everything in `src/game/`: deterministic simulation, state store, scoring, Phase 2 kitchen profiles.
  - `scene-builder` — everything in `src/scenes/` and `src/components/`: scenes, shared components, styling, motion.
  - `playtest-reviewer` — read-only verification: runs the game, exercises the loop, checks determinism, save/resume, failure states, and style compliance. Spawn after each meaningful slice of work.
- **Connectors** (enabled in `.vibe/config.toml`): `web_search` for source-paper and asset research; `browser` to preview the running dev server.

Delegate to the matching subagent when a task is clearly in one lane; keep cross-cutting work in the main session. Always run `playtest-reviewer` before declaring a milestone done.

## Workflow rules

- Build incrementally; after each step, the game must still run.
- Keep all game logic separate from UI components.
- Track open decisions in this folder (append to `DECISIONS.md` when a choice is made).
- Do not invent new science mappings; use `DESIGN.md` and `PHASE2.md` as the source of truth. If a design gap blocks you, note it in `DECISIONS.md` and choose the simplest sensible option.

## Source paper

Ehelebe et al., ACS Energy Lett. 2022, 7, 816–826 (open access: https://juser.fz-juelich.de/record/905931/). For context only; the game stays conceptual.
