# BenchBake — Decision Log

| Date | Decision | Rationale |
|---|---|---|
| 2026-11-29 | Game name: BenchBake | Chosen by the project owner |
| 2026-11-29 | Dish: brownies | Owner preference; supports fudgy-cakey formulation knob and edge-vs-center inhomogeneity map |
| 2026-11-29 | Phase 2 concept: "The Franchise" (#1), with map-deduction (#2) and drift episodes (#5) | Cleanest inter-lab comparison analogy; continuous transition via recipe/instruction cards |
| 2026-11-29 | Forcing function: time (possibly money) | Closer to competition setting and lab reality |
| 2026-11-29 | UI language: plain everyday English, science mapping only in instructor material | Keep the game conceptual and accessible |
| 2026-11-29 | Played on student laptops; audience: university students | Owner interview |
| 2026-11-29 | Layout: scene-based full screens (Bakery → Service Oven → Tasting Map → Jury), never one dashboard | Owner choice; matches timed kitchen loop |
| 2026-11-29 | Art direction: "Cozy Bakery" (chosen over Modern Flat, Pixel Arcade, Dark Lab Kitchen after visual demos) | Owner pick; friendliest tone fits fun-first goal |
| 2026-11-29 | Primary project goal: fun first — the lesson lands by itself; not a course kit, not a showcase | Owner interview |
| 2026-11-29 | Session shape: two sittings (Phase 1, then Franchise); needs save/resume | Owner interview |
| 2026-11-29 | Palette: V1 warm balanced (locked in STYLE.md, verified via palette-compare demo) | Owner pick over punchy/softer variants |
| 2026-11-29 | Typography: self-hosted variable woff2 (Baloo 2 + Quicksand); zero runtime network dependency | Owner decision; files in design-demos/fonts/ to be moved to assets/fonts/ at build start |
| 2026-11-29 | Tasting map: continuous heat-map gradient (not discrete bands, not numbers-only); same rendering in all phases | Owner pick; map is the shared Phase 2 comparison language |
| 2026-11-29 | New project skill `benchbake-style` (.vibe/skills/) routes future sessions to STYLE.md before UI work | AGENT.md referenced a canvas-react skill that is not installed here |
| 2026-11-29 | Markdown files standardized to ALL-CAPS names (STYLE.md → renamed from Style.md); all references updated | 4 of 5 files already ALL CAPS; single rename is the minimal consistent convention |
| 2026-11-29 | Added project skill `canvas-react` (.vibe/skills/): stack rules, deterministic-simulation constraints, src/ structure | Fills the gap AGENT.md referenced; makes React Canvas conventions durable across sessions |
| 2026-11-29 | Added project subagents (.vibe/agents/): sim-engineer, scene-builder, playtest-reviewer | One lane per workstream (game logic / UI / verification); reviewer run before milestones |
| 2026-11-29 | Project config .vibe/config.toml: connectors enabled (web_search for paper/asset research, browser for dev-server preview) | Continuation sessions get research and live-preview capability out of the box |
| 2026-11-29 | "Done" definition: hosted game, playable phone (phone-first) + desktop, cloud progress saves, global scoreboard, Phase 1 + Phase 2, stretch = audio & SFX + instructor debrief sheet | Owner interview (roadmap session) |
| 2026-11-29 | Save model: continue code (e.g. BAKE-7F3K) doubling as scoreboard identity; no accounts, no downloads | Owner pick; lightest cross-device option |
| 2026-11-29 | Scoreboard: global leaderboard, final Phase 1 jury score + Phase 2 certification flag | Owner pick over personal-bests-only |
| 2026-11-29 | Backend: Supabase free tier (saves + leaderboard tables) | Owner pick; adequate at student scale, free-tier keys in client accepted, tradeoff noted |
| 2026-11-29 | Mobile priority: phone-first — every scene designed for portrait phone, desktop is the adaptation | Owner pick |
| 2026-11-29 | Deployment: first public deploy once Phase 1 loop is playable (roadmap M04), then continuous | Owner pick; catches hosting/phone issues early |
| 2026-11-29 | Roadmap format: ROADMAP.md index + one spec file per milestone in docs/roadmap/ (M01–M13); each spec has scope, out-of-scope, acceptance checklist | Owner pick; small discrete specs for step-by-step sessions |
| 2026-11-29 | No deadline; playtesting = self + agents only; stretch items = audio & SFX, debrief sheet (day-2 brownies and tray gallery not chosen) | Owner interview (roadmap session) |
| 2026-11-29 | **Hard pacing constraint: Phase 1 ≈ 10 min and Phase 2 ≈ 10 min of pure gameplay** (menus/insight screens extra); supersedes the old "30-min session" examples in AGENT.md/DESIGN.md | Owner hard constraint |
| 2026-11-29 | Phase 1 shape: 2–3 qualifiers + final; round lengths and oven costs agent-tuned (M04/M05) to land ≈10 min, oven ratio Test:Service:Competition ≈ 1:3:7 | Owner pick ("agent tunes to 10 min") |
| 2026-11-29 | Phase 2 shape: up to 3 instruction-card iterations; certification loop ≈6–7 min; two drift episodes together ≈3–4 min, both inside the Phase 2 budget | Owner picks ("up to 3 iterations", "episodes inside budget") |
| 2026-11-29 | Interview mode adopted for all sessions: interview the owner for the real goal, small discrete specs, explicit owner verification of key decisions | Owner instruction (M01 session) |
| 2026-11-29 | Node.js LTS v26.13.1 installed via winget (was absent on the machine); gh CLI v2.106.0 installed for GitHub access | Prerequisite for M01 build verification; owner approved both installs |
| 2026-11-29 | Hosting target: GitHub Pages, public repo `anozadze/BenchBake`; Vite `base: '/BenchBake/'` set in vite.config.ts (one-line change if repo/host changes) | Owner pick over Vercel/Netlify; free Pages requires public repo |
| 2026-11-29 | Git initialized (branch `main`); origin = github.com/anozadze/BenchBake; owner pre-approved commits/pushes for the session | Owner pick; 13-milestone project needs versioning |
| 2026-11-29 | M01 shell scene set: all six STYLE.md scenes (Bakery, Test/Service/Competition Ovens, Tasting Map, Jury) as placeholder stubs, not the 4 named in the M01 spec | Owner pick; matches STYLE.md's full scene list |
| 2026-11-29 | Accent-colored text (wordmark, active tab) uses `--accent-dark`, not `--accent` (fails 3:1 on cream); `--accent` reserved for fills/shadows. Recorded in STYLE.md §9. Open: primary button label contrast (≈2.6:1) — decide before M12 | playtest-reviewer M01 finding; a11y floor |
| 2026-11-29 | Favicon: `public/favicon.svg` (chocolate-bar mark) via `%BASE_URL%` link — keeps the console clean on every load | playtest-reviewer M01 finding |
| 2026-11-29 | `ChunkyButton` press state is CSS `:active` (works for mouse + keyboard) in `ChunkyButton.css`, not JS mouse handlers | playtest-reviewer M01 finding |
| 2026-11-29 (M02) | Per-cell and all scores are 0–100 everywhere in the simulation (no 1–5 scale); M03 decides display | Owner decision recorded in M02 task; keeps the sim forward-compatible for the tasting map |
| 2026-11-29 (M02) | Comment visibility modeled as DATA (`commentRevealed` per cell): Test = all revealed, Service = seeded ~60%, Competition = none | DESIGN.md says "partial comment visibility" / "no gauges" without specifying mechanics; data-not-UI keeps scenes dumb and the sim pure |
| 2026-11-29 (M02) | Test Oven idealization: only the center cell (2,2) is baked (others score/comment = null), oven settings ignored, zero noise; score = pure recipe quality | DESIGN.md "one idealized piece, full insight"; simplest faithful model of the RDE stand-in |
| 2026-11-29 (M02) | Service-stress ("rush") added as `serviceStress` input (0–100) on the Service Oven: +heat, +noise | DESIGN.md's "Crowded Tray" failure needs a rush input; nothing in the docs defines how cramming manifests, so stress = hotter + more uneven |
| 2026-11-29 (M02) | Failure states exposed as pure detector functions over tray diagnostics (`detectTestOvenChampion`, `detectCrowdedTray`, `detectCompetitionGambler`) + numeric thresholds in `FAILURE_THRESHOLDS` | Round logic (M05) owns when failures fire; the sim only owns detection data, per M02 scope |
| 2026-11-29 (M02) | Time costs = one named ratio constant `ROUND_TIME_RATIO` {test:1, service:3, competition:7}, round budget = 11 ratio units, helpers `ovenTimeCost/timeLeft/canAfford`; NO absolute minutes | Hard pacing constraint; absolute round lengths tuned in M04/M05 |
| 2026-11-29 (M02) | Seed derivation: FNV-1a over a canonical input string; explicit `seed` overrides; PRNG = mulberry32 | Determinism without Date/Math.random; seed travels on the tray for reproducibility (on-message for the game) |
| 2026-11-29 (M02) | Density model: chocolate+flour = heavy load that lags interior doneness (fan relieves part of the lag); binder+wet+humidity under low doneness = "soggy base" | DESIGN.md flooding/drying analogies; simplest transport-blocking model without new science mappings |
| 2026-11-29 (M03) | Map cell pop-in = diagonal wave: each cell's delay is (row+col)×25ms with a 180ms pop, so a full 25-cell tray reveals in ≤ 400ms total | STYLE.md §6 asks both "30–50ms stagger" and a 150–400ms total; a per-cell 30–50ms × 25 cells would exceed the total, so the stagger is applied per diagonal wave and the 400ms total wins |
| 2026-11-29 (M03) | Empty (never-baked) map cells fill with the exact `--panel-soft` hex (#f9f0de) returned by `mapColors.scoreToColor(null)`; the hex is mirrored from the token, not a new color | SVG fill needs a literal string; documented in mapColors.ts so the mirror stays honest |
| 2026-11-29 (M03) | Map score numerals use plain white (#fff) on the heat-map fill | Already sanctioned by STYLE.md §5 ("big score number, Baloo 2, white"); noted so it isn't mistaken for a new palette entry |
| 2026-11-29 (M03) | State store = useReducer + React context (`src/game/store.ts`), no Zustand | M03 spec allows either; Zustand is not installed and AGENT.md says keep dependencies minimal; state stays pure serializable data either way |
| 2026-11-29 (M03) | `TEST_RUN_SECONDS = 10` in store.ts — the Test Oven countdown runs 10s per run; clock resets on every `startRun` | M03 scope: clock counts down during runs, no round logic; Test is the cheapest oven (near-instant); absolute round lengths are M04/M05 tuning |
| 2026-11-29 (M03) | `mapColors.scoreToColor` maps the 0–100 sim score continuously onto STYLE.md §5's bad→mid→good gradient (0 = #c85a4a, 50 = #e8833a, 100 = #7aa05a) | M02 locked scores at 0–100 while STYLE.md speaks of a 1→5 gradient; continuous 0–100 is the simplest faithful reading and keeps the map identical everywhere |
| 2026-11-29 (M03) | The one-second kitchen tick lives in App's GameShell, not in the Test Oven scene | The clock is a kitchen-wide fixture (scope item 5); a scene-local interval froze the countdown when navigating mid-run (playtest-reviewer M03 finding 3) |
| 2026-11-29 (M03) | Reviewer M03 fixes applied: map-hint text `--tan`→`--cocoa` (2.9:1 < 4.5:1 body-copy floor, §9); slider `<input>` itself is the 44px touch target; hint copy no longer mentions the jury (M05 feature) | Minor findings, fixed rather than logged; reviewer's remaining notes accepted as-is: empty-cell hex mirrors `--panel-soft` (documented), unused `clearRun` kept as forward API, small `mmss` duplication |
