# BenchBake Restructure Proposal — "Greenhouse benchmark" pass

Date: 2026-11-29 (night). Owner decisions captured live: adopt **guided onboarding**,
**polished flat 2D** visuals (pixel-art disliked), **classroom live mode on top of Supabase**,
**restructure the roadmap**. Original goals in DESIGN.md / PHASE2.md / ROADMAP.md stay the
north star — the restructure changes the path, not the destination.

---

## 1. Benchmark comparison (self-driving greenhouse → BenchBake)

| Metric | Self-driving greenhouse | BenchBake today | Verdict |
|---|---|---|---|
| Footprint | ~118 KB game JS, one HTML file, python concat build, zero deps | ~500 KB bundle, Vite+React+TS, 103 tests, e2e harness | Greenhouse wins on simplicity; we win on rigor. **Adopt: trim deps, keep tests** |
| Visuals | three.js 3D voxel greenhouse, camera, keyboard | SVG scenes; pixel-art reskin (owner: "ugly") | **Adopt: polished flat 2D** (see §3) |
| Hidden model | One analytical formula + **decoy local optimum** that traps hill-climbing | Bell-curve sim, oven cross-effects, drift in M10 | Keep ours; **adopt the "designed trap" teaching pattern** |
| Economy | $12,000 explicit money: buy plants (N) vs planners (p) | Time budget (02:30) only | **Adopt: visible cost layer** (see §4) |
| Planners/AI | 4 planners (you/random/BO/BO+twin) — the lesson IS the formula | Player does all tuning manually | **Adopt: assistant planner as late-game unlock** (stretch) |
| Onboarding | Guided tour file (3c_tour), full tour R1, delta tour R2 | HintBar + flow card (added this pass) | **Adopt: real guided tour** (see §5) |
| Language | Lexend, short sentences, plain words, **Read aloud** | Characterful but denser copy; WCAG only | **Adopt: accessibility pass** |
| Classroom | ntfy.sh live board (12 h), result codes fallback, "playing · day N" progress, **audience poll page** | Supabase scoreboard + continue codes | **Adopt: Both worlds** (see §6) |
| Round structure | 2 rounds, multi-objective health, lab choice, sensors, breakdowns, halfway review | 3 rounds + Phase 2 franchise, drift episodes planned | Keep ours (deeper), **adopt halfway review + breakdowns** flavor |
| Testing/CI | Headless Playwright note in CLAUDE.md, no tests | 103 unit tests + 3 e2e suites + reviewer agent | Keep ours |

**The one-line takeaway:** the greenhouse beats us on *clarity, onboarding, and zero-friction
classroom use*; we beat it on *sim depth, engineering rigor, and progression*. Steal the first
three without giving up the second three.

## 2. Disposition of current lines

- **M09 (certification/fidelity/fragile-recipe payoff)** — LET IT FINISH tonight. It is the
  pedagogical core and survives any restructure. After integration+deploy, the chain PAUSES:
  M10–M13 are NOT auto-started (night loop enforces this).
- **Pixel-art reskin** — structurally keep (grouped tabs, FlowCard, TrayPopup, juice, tokens),
  visually REPLACE (owner dislikes the look). The string-grid renderer stays useful for icons.
- **M07 scoreboard, M06 continue codes** — keep as-is; classroom mode builds on them.

## 3. New art direction: "Warm Bakery" (polished flat 2D)

Replaces the pixel-art direction (and, effectively, M11's scope is untouched — this is M12's
polish moved earlier). Direction: smooth vector illustration, warm amber/cream/chocolate
palette (already extracted — see DECISIONS), soft shadows + 1–2 depth cues (parallax kitchen
shelves, subtle vignette), rounded friendly shapes, Lexend for UI text. A dedicated session
updates STYLE.md §10 and re-skins scenes; the pixel skill is retired to "icons only".

## 4. Restructured roadmap (proposal — owner approves before it becomes binding)

| # | Milestone | Content | Origin |
|---|---|---|---|
| M09 | Certification & fragile-recipe payoff | *(unchanged, in flight)* | original |
| **M14** | **Guided tour + accessibility** | First-time interactive tour (bakery → test → service → competition → jury), skippable, replayable from menu; Lexend UI font, short-sentence copy edit of all player-facing text, Read-aloud toggle (Web Speech API, off by default), plain-word glossary tooltips | greenhouse 3c_tour + style rules |
| **M15** | **Classroom live mode** | Room codes (`?room=name`): campaign progress posts to a lightweight live board (Supabase table, realtime or 10 s poll) — teacher-screen view `#board` shows "playing · round N", finished results join the existing scoreboard; result-code fallback when offline; keep rate limits rare like the greenhouse | greenhouse ntfy board, "Both worlds" answer |
| **M16** | **Economy & the designed trap** | Visible cost layer: ingredients/oven-time priced; buy more parallel trays (N) vs better planning (p) mirroring `P = 1−(1−p)^(N·t)`; a decoy local optimum in the sim (like the greenhouse's shade+ fertiliser bump) that punishes naive hill-climbing and makes the drift/fragile-recipe lesson sharper | greenhouse model.js |
| M10 | Drift episodes | *(as planned)* | original |
| M11 | Audio & SFX | *(as planned; assets already synthesized)* | original |
| M12 | Polish & QA | now includes: Warm Bakery re-skin (§3), bundle-size trim, Supabase 401 fix | merged |
| M13 | Final gate | unchanged: reviewer-clean, verified on live URL, debrief sheet accurate | original |

Sequencing: M09 → M14 → M15 → M16 → M10 → M11 → M12 → M13. (Onboarding and classroom first —
they change how every later milestone is *tested* with real students; economy after, since it
touches the sim once, in one place.)

## 5. Cheap wins available immediately (any session, <30 min each)

- Lexend via Google Fonts + font-display swap; prefers-reduced-motion already respected.
- "Read aloud" prototype on the insight screens (Web Speech API, no dependency).
- Supabase 401 diagnosis (owner checks the project dashboard — likely paused free tier).
- Remove `pngjs` + `check-live.mjs` leftovers if the palette work is done.

## 6. Risks / notes

- M16's economy touches the sim → do it in ONE dedicated milestone with the full tuning
  re-verification pass (the M05/M08 lesson), not as a side quest.
- Room boards inherit the M07 RLS honesty tradeoff; document like before.
- Keep the game fully playable offline per room feature (greenhouse's result-code fallback
  is the pattern).
