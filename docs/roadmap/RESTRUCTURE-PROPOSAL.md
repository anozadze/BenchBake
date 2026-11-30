# BenchBake Restructure Proposal — v2 (concept-corrected)

Date: 2026-11-30 (night, v3 — roadmap approved by owner; M17/M18 added). **Owner correction (binding):** BenchBake's CONCEPTS are frozen —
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

## Restructured roadmap (v3 — owner-approved 2026-11-30; missed feedback items M17/M18 added)

| Order | Milestone | Concept impact | Status |
|---|---|---|---|
| M09 | Certification & fragile-recipe payoff | none (paper's Phase-2 core) | ☑ integrated & live |
| **M14** | **Guided tour + accessibility** (tour over real scenes, Lexend, read-aloud, plain-language copy) | none — teaches the SAME content, friendlier | **in flight (night)** |
| **M15** | **Classroom live mode** (room codes, live teacher board, result-code fallback) — [spec](M15-classroom-live-mode.md) | none — infrastructure around the same game | ☑ built & verified (see DECISIONS 2026-11-30 M15 rows) |
| **M17** | **Butter & eggs sim split** (feedback pass #1 deferral: separate butter / eggs knobs) | per the paper — one tuning re-verification pass (jury, failures, franchise carry-over, M09 certification thresholds re-checked) | queued BEFORE M10 so later content tunes on the final sim |
| M10 | Drift episodes (per original spec) | none | queued (original chain position restored) |
| M11 | Audio & SFX (assets already synthesized) | none | queued |
| **M18** | **Competition MEA package + deeper progression** (feedback pass #1 deferrals) | teaching-content-adjacent → CONTENT DIGEST WITH OWNER REQUIRED (concept lock) | queued; owner defines the package |
| M12 | Polish & QA — includes the **Warm Bakery flat-2D re-skin** (visuals only; pixel renderer demoted to icons; realistic characters per the `benchbake-characters` skill), **avatar personalization** (feedback deferral), bundle trim, Supabase 401 fix | none — visual only | queued |
| M13 | Final gate (reviewer-clean, live-URL verified, debrief sheet) | none | queued (unchanged) |

Feedback-pass #1 deferrals — full accounting (the "not yet approved" test):
butter/eggs split → **M17**; Competition MEA package + deeper progression → **M18**;
avatar personalization → **M12**; grouped Ovens tab + persistent FlowCard + milestone popups +
full juice → implemented & live via the pixel line, re-skinned at **M12**. Nothing dropped.
M16 (greenhouse economy) remains retired — never returns without explicit owner discussion.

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
