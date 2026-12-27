# BenchBake — Project Guide (LLM-optimized summary)

> Written for AI-assisted rebuilds. This is the compact overview of the game as shipped (Dec 2025). For depth, see the docs listed at the bottom. Reference repo: https://github.com/anozadze/BenchBake — live build: https://anozadze.github.io/BenchBake/

## What it is

An educational browser game that teaches a real chemistry concept through a bakery metaphor: **baking = running electrochemical experiments on a Gas Diffusion Electrode (GDE)**. The GDE setup is a *bridging tool* between lab scales, and the game's central lesson is **protocol reproducibility between labs**: a lucky result is not a reproducible result, and only a well-specified protocol survives transfer to another kitchen.

**Concept lock (binding):** the teaching spine — GDE-bridging analogy, protocol reproducibility, two-phase structure — must keep its substance in any rebuild. Presentation, pacing, visuals, and game mechanics may change.

## Phase 1 — Solo campaign (≈10 min pure gameplay)

- 3 rounds, one per oven, 02:30 per round (Test 5 s / Service 15 s / Competition 50 s — a 1:3:10 ratio).
- Player builds a 4-knob batter (chocolate 40 / flour 35 / eggs 12 / butter 13 is the hidden ideal; the player never sees it — tolerance 45) and tunes oven dials.
- Ovens:
  - **Test Oven** — 5×5 tray, no dials (the untuned baseline everyone can bake).
  - **Service Kitchen** — 3×3 tray, dials: heat + fan.
  - **Competition Kitchen** — 5×5 tray, dials: heat + humidity + fan (humidity is this oven's exclusive feature).
- Each bake produces a heat/evenness **tasting map** (a grid the jury scores). A tuned recipe + sensible dials is required to beat the jury mean (win bar 70); blind dial-luck reliably fails. The Service map is revealed at 60% progress — a deliberate information-scarcity lesson.
- Failure states (each with a teaching insight screen): **gambler** (dial-luck without a recipe), **champion** (a great recipe, sloppily executed), **crowded** (too many goals at once). Insight screens name the failure honestly.

## Phase 2 — Franchise: the inter-lab comparison (≈10 min)

The player's kitchen joins a bakery franchise = a multi-lab study. The core mechanic: **your protocol is executed by other kitchens, and their outcomes judge your protocol, not your luck.**

- 4 franchise kitchens (each = an input transform: their equipment differs, e.g. a hotter oven, uneven trays, a weak-draft fan).
- The player sends **instruction cards** (their protocol, max 3 iterations, each costs time) instead of baking directly; kitchens bake in parallel.
- **Certification** (the endgame): the franchise's grand final certifies the player's protocol by two scores computed from maps only — **reproducibility** and **fidelity** (both 100 − 9 × mean per-piece deviation, thresholds 70/70). A fragile/lucky recipe can *never* certify (structurally proven: with seed = kitchen × day × recipe, evenness ≤ 70 has zero certifying plays); a robust recipe certifies in ~2 iterations. This honesty is the game's pedagogical core.
- **Drift episodes** ("Find the drift" ×2): between comparisons, another lab's results drift (e.g. an oven running hotter than its dial, +25 heat; tray-prep scatter, −45 evenness). The player compares maps + comments, names the culprit kitchen and the cause, and unlocks a best-practices rule. Wrong accusations get a friendly retry, no dead ends.
- **MEA (Model-Eliciting Activity)**: at the Competition Kitchen the player files a written protocol sheet (mix, dials, step order, optional note) and a post-bake justification; the artifact is shown next to the official tasting map at the jury reveal. Formative/ungraded — free text is never scored.
- Progression: 3 replay tiers (+15 stress each, the final stays unchanged), a persistent baker profile (5 ranks, New Baker → Master Baker), tier-replay from campaign end.

## Numbers (current tuning, all measured)

| Constant | Value |
|---|---|
| `IDEAL_RECIPE` (chocolate/flour/eggs/butter) | 40/35/12/13 |
| `RECIPE_TOLERANCE` | 45 |
| `TRAY_SIZE_BY_OVEN` (test/service/competition) | 5/3/5 |
| `OVEN_KNOBS` | test [] · service [heat, fan] · competition [heat, humidity, fan] |
| `FINAL_WIN_MEAN` (jury win bar) | 70 |
| `EDGE_HEAT_BONUS_MAX` (size-invariant edge→center gap) | 18 |
| `MAP_DEVIATION_TO_POINTS` | 9 |
| `CERTIFICATION_THRESHOLDS` (repro/fidelity) | 70/70 |
| Round budget | 02:30 (unit 5 s × 30) |
| `MAX_TIER` / stress per tier | 3 / +15 |
| Card iterations / costs | max 3, 10 s + 5 s |
| Pacing target (both phases) | 10 ± 2 min pure gameplay (measured 8.0) |

## Features inventory (the shipped app)

- **Onboarding**: intro story (3 beats, per new game, skippable/replayable), guided tour + read-aloud (Web Speech, off by default), plain-word copy (Lexend font).
- **Character**: name + avatar creator (4 skins × 6 hairstyles × 4 hair colors × 4 aprons + 6 presets), natural-proportion flat-2D characters, persisted.
- **Cloud (Supabase)**: cloud saves + `BAKE-XXXXX-XXXXX` continue codes (Crockford base32 + checksum), global scoreboard (certification flagged), classroom rooms (`?room=`) + teacher board (`/#board?room=`), offline-tolerant everywhere (the game never blocks on the network). Schema in `supabase/migrations/` (tables: saves, scores, room_events; views: scoreboard, room_live).
- **Audio**: 22 SFX + 3 ambient moods (Web Audio, zero deps), owner-composed background music, sound OFF by default.
- **A11y**: WCAG-checked contrast pairs, 44px targets, reduced-motion support, keyboard-complete.
- **Extras**: build badge + "new version available" toast (cache-busting without a service worker), EST. 1923 easter eggs, instructor debrief sheet (`/debrief.html`).
- **Visual style (current)**: "Warm Bakery" polished flat-2D (hand-drawn SVG, warm cocoa/cream palette). *This is the part scheduled for a full re-imagining (3D).*

## Known issues / rebuild goals (owner, Dec 2025)

1. **Too hard**: the current tuning makes success rare for new players. Target: a new player succeeds within 2–3 attempts — while still learning that luck ≠ robustness (keep the fragile-never-certifies honesty).
2. **Phase 2 to be re-created entirely**: the owner is not satisfied with how the inter-lab comparison plays; redesign it fresh (the concept lock applies).
3. **Visuals to be re-imagined**: realistic "handy-game" feel wanted — 3D graphics, Minecraft-style characters as one candidate direction.

## Where to look deeper

- `README.md` — how to run/build/test (React + TypeScript + Vite, vitest, Playwright-free e2e harness in `scripts/e2e/`).
- `docs/roadmap/` — every milestone spec incl. `M13-debrief-launch.md` (the final gate) and `RESTRUCTURE-PROPOSAL.md` (the roadmap history).
- `DESIGN.md`, `PHASE2.md`, `STYLE.md` — design source of truth; `DECISIONS.md` — the complete decision log (~150 rows, every choice with its reason).
- `docs/supabase-setup.md` — cloud schema + runbook.
- Reference photos: `ovens/` and `references/` (oven + character + kitchen targets of the current style).
