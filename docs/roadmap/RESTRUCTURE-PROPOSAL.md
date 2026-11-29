# BenchBake Restructure Proposal — v2 (concept-corrected)

Date: 2026-11-30 (night, v2). **Owner correction (binding):** BenchBake's CONCEPTS are frozen —
the learning goals come from the owner's shared paper and stay exactly as designed: Phase 1
teaches the significance of the GDE setup as a bridging tool; Phase 2 teaches reproducibility
of protocols between labs (the franchise). **Nothing from other projects' teaching concepts
(economy formulas, planners/Bayesian optimization, decoy optima, multi-objective scoring) may
enter the game unless the owner explicitly discusses it first.**

From the self-driving-greenhouse benchmark, ONLY two things are adopted (owner questionnaire):
**the visuals** (polished flat 2D "Warm Bakery", replacing the pixel direction) and **the
gameplay feel of onboarding** (guided tour, plain language, read-aloud → M14, already in flight).

## v1 → v2 changes

- **M16 (economy & designed trap) DROPPED entirely** — it imported greenhouse teaching concepts
  (N·p economy, decoy local optimum). Never resurfaces without explicit owner discussion.
- M15 (classroom live mode) stays a candidate but is INFRA around the unchanged game
  (no concept change) — owner approves separately.
- Everything else unchanged. M14 is in flight tonight (pure onboarding, no concept change).

## Restructured roadmap (v2 — awaiting owner approval)

| Order | Milestone | Concept impact | Status |
|---|---|---|---|
| M09 | Certification & fragile-recipe payoff | none (paper's Phase-2 core) | ☑ integrated & live |
| **M14** | **Guided tour + accessibility** (tour over real scenes, Lexend, read-aloud, plain-language copy) | none — teaches the SAME content, friendlier | **in flight (night)** |
| **M15** | **Classroom live mode** (room codes, live teacher board, result-code fallback) | none — infrastructure around the same game | awaits owner approval |
| M10 | Drift episodes (per original spec) | none | queued (original chain position restored) |
| M11 | Audio & SFX (assets already synthesized) | none | queued |
| M12 | Polish & QA — now includes the **Warm Bakery flat-2D re-skin** (visuals only; pixel renderer demoted to icons), bundle trim, Supabase 401 fix | none — visual only | queued |
| M13 | Final gate (reviewer-clean, live-URL verified, debrief sheet) | none | queued (unchanged) |

## Warm Bakery art direction (visuals only — the demo)

Polished flat 2D: smooth vector illustration (no pixel grids), warm amber/cream/chocolate
palette (extracted from the owner's earlier inspiration image: #f0c070, #e07000, #c05000,
#f0e0b0, outlines #202020), soft shadows, 1–2 gentle depth cues (layered shelves, vignette),
rounded friendly shapes, Lexend for UI text. **Demo page for owner confirmation:
`/warm-bakery-demo.html` (local: docs/../public/warm-bakery-demo.html; also deployed for
phone viewing).** The demo re-imagines the REAL game's UI (top bar, grouped tabs, hint bar,
mix sliders, oven window, staff comment) — same information architecture, new skin. It is a
direction probe, not a spec: the M12 re-skin session will follow STYLE.md + the owner's
confirmation notes.

## Concept lock (standing rule, goes into DECISIONS.md on approval)

The game's teaching content — GDE-bridging analogy, protocol reproducibility, two-phase
structure, jury/failure pedagogy — may only change via explicit owner discussion citing the
paper. Benchmarks/inspirations may influence PRESENTATION (visuals, onboarding, accessibility,
classroom plumbing) but never the conceptual model.
