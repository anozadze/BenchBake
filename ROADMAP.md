# BenchBake — Roadmap

From an empty repo to the owner's definition of "final game", in small, session-sized milestones (order restructured 2026-11-29/30: M14–M18 slotted around the parked M10–M13). This index is the entry point; each milestone has its own spec in this folder.

## The goal (owner interview, 2026-11-29)

**Done means:** a hosted game playable on phone (phone-first) and computer, with progress saving via a Supabase **continue code** (no downloads, no accounts), a **global scoreboard** where the continue code doubles as the player identity, Phase 1 + Phase 2 (The Franchise) complete, plus the chosen stretch items (**audio & SFX**, **instructor debrief sheet**). Fun first — the lesson lands by itself. No deadline; playtesting is self + agents. **First deployment happens once the Phase 1 loop is playable** (end of M04), then continuously.

## Pacing constraint (hard, owner-verified 2026-11-29)

**Phase 1 ≈ 10 min and Phase 2 ≈ 10 min of *pure gameplay*** (menus, intros and failure-insight screens are extra on top). Normal playing speed, measured, not estimated.

- **Phase 1:** 2–3 qualifier rounds + final; round lengths and per-oven time costs are tuned (M04/M05) to land the full phase at ≈10 min of gameplay. Keep the oven cost ratio roughly Test : Service : Competition ≈ 1 : 3 : 7 within a round.
- **Phase 2:** up to 3 instruction-card iterations. Certification loop sized to ≈6–7 min, the two drift episodes together ≈3–4 min — both inside the same ≈10 min budget.
- Playtime measurement is part of the acceptance criteria of M05, M09 and M13 (timed full playthroughs at normal speed).

## Milestones

| # | Milestone | Depends on | Spec | Status |
|---|---|---|---|---|
| M01 | Project scaffold & phone-first shell | — | [M01](M01-scaffold-phone-shell.md) | ☑ |
| M02 | Deterministic simulation core | — | [M02](M02-simulation-core.md) | ☑ |
| M03 | Phase 1 vertical slice (Test Oven → tasting map) | M01, M02 | [M03](M03-phase1-vertical-slice.md) | ☑ |
| M04 | Full core loop (3 ovens, time economy) + **first public deploy** | M03 | [M04](M04-core-loop-first-deploy.md) | ☑ |
| M05 | Rounds, jury tasting & failure insights | M04 | [M05](M05-rounds-jury-failures.md) | ☑ |
| M06 | Save/resume & continue code (Supabase) | M05 | [M06](M06-save-continue-code.md) | ☑ |
| M07 | Global scoreboard | M06 | [M07](M07-global-scoreboard.md) | ☑ |
| M08 | Phase 2: The Franchise (instruction cards, 4 kitchens) | M05 | [M08](M08-franchise-core.md) | ☑ |
| M09 | Certification, fidelity & fragile-recipe payoff | M08 | [M09](M09-certification-payoff.md) | ☑ |
| M14 | Guided tour & accessibility | M09 | [M14](M14-guided-tour-accessibility.md) | ☑ |
| M15 | Classroom live mode | M14, owner approval | *(spec pending — [RESTRUCTURE-PROPOSAL](RESTRUCTURE-PROPOSAL.md))* | ☐ |
| M17 | Butter/eggs split (batter model refinement) | M15 | [M17](M17-butter-eggs-split.md) | ☐ |
| M10 | Drift episodes "Find the drift" ×2 | M17 | [M10](M10-drift-episodes.md) | ☐ |
| M11 | Audio & SFX | M10 | [M11](M11-audio-sfx.md) | ☐ |
| M18 | Competition MEA package & deeper progression | M11, owner digest | *(DRAFT — [M18](M18-mea-progression-DRAFT.md))* | ☐ |
| M12 | Phone & polish QA pass (incl. Warm Bakery re-skin) | M18 | [M12](M12-phone-polish-qa.md) | ☐ |
| M13 | Instructor debrief sheet & launch hardening | M12 | [M13](M13-debrief-launch.md) | ☐ |

Restructured 2026-11-29/30 (owner decisions, benchmark = self-driving greenhouse): M16 was retired by concept-lock v2 (no outside teaching concepts); plan v3 APPROVED — final order M14 → M15 → M17 → M10 → M11 → M18 → M12 → M13; M15+ start only with owner approval. See DECISIONS.md.

Status legend: ☐ not started · ◐ in progress · ☑ done (checklist in the spec file all ticked).

## How to work through it (for any future session)

1. Read `AGENT.md`, then `DESIGN.md` and `PHASE2.md`; `STYLE.md` is binding for UI.
2. Pick the first milestone with status ☐ whose dependencies are ☑. M01 and M02 can run in parallel.
3. Work only from that milestone's spec file: its **Scope** is the contract, **Out of scope** is binding, the **Acceptance checklist** is the definition of done.
4. Load skills `benchbake-style` + `canvas-react` before UI work; use the `sim-engineer` / `scene-builder` / `playtest-reviewer` subagents as noted in each spec.
5. When done: tick every acceptance checkbox in the spec, mark the milestone ☑ here, and append any new choices to `DECISIONS.md`. The game must still run after every step.
6. If a spec gap blocks you: choose the simplest sensible option, note it in `DECISIONS.md`, and continue.

## Verification gates

- **M04** — first public deploy; the URL lands in `DECISIONS.md` and becomes the standing live build.
- **M09** — the fragile-recipe payoff is the pedagogical core; verify it deliberately, not by hope.
- **M12** — not done until the reviewer's issue list is empty.
- **M13** — final gate: the owner's done-definition verified item by item on the live URL.
