---
name: benchbake-e2e
description: BenchBake e2e verification. Load before running or extending the scripted playthrough harness (scripts/e2e/full-round.mjs), measuring pacing, or verifying campaign paths — covers turbo mode, dwell model, and the pacing gate recipe.
---

# BenchBake E2E Harness

## When
Any automated playthrough: pacing gates (M05/M09/M13 acceptance: timed campaign within ±2 min of target), win/loss path verification, failure-state triggering, reviewer support.

## Running
- Harness: `node scripts/e2e/full-round.mjs --path win --turbo 10` (paths: `win`, `loss-*` for the failure states; check `--help` / the file header for current flags).
- It starts its own vite server (free-port scan), drives puppeteer in a 400×850 phone viewport, and tears down Windows-safely.
- **Turbo rule:** all e2e iteration runs at `--turbo 10` (or higher). Use `--turbo 1` ONLY for the official pacing measurement — it takes real wall-clock time (~10 min); run it in the background and continue other work.
- The store reads `?turbo=N` (URL param) and divides every round-clock constant. Sim formulas and production defaults are untouched; a unit test pins turbo-mode tray-identity.

## Pacing gate recipe
1. Real-time run at turbo=1, sequential feedback-loop play (test → read → tune → service → read → competition) — NOT parallel-everything; that measures the longest countdown, not the game.
2. Dwell model lives in the harness (M04-cadence: reading/tuning/navigation times). Do not invent new dwell constants — extend the existing model.
3. Oven durations are exact (from the store's round budget); only dwell is modeled. Log the caveat + numbers in DECISIONS.md.
4. Target: total pure gameplay within ±2 min of the phase target in ROADMAP.md (Phase 1 ≈ 10 min; Phase 2 has its own split — see M08/M09/M10 specs).

## Extending
- New campaign path → add a path script inside full-round.mjs (or its path modules), reusing the shared helpers (atomic clicks inside one DOM evaluation — the auto-end race is real).
- Store constants may change between milestones: derive budgets/expected times from the store's exported constants, never hardcode seconds.
- A stray debug file or timing artifact must never be committed — check `git status` before committing.
