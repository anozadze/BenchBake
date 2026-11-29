# M02 — Deterministic simulation core

**Depends on:** M01 (project scaffold exists; can start in parallel with UI work if needed)

## Goal
The complete game "physics" in one pure, well-commented TypeScript module — no UI. Same input → same tray, always.

## Scope
1. `src/game/simulation.ts` (single module, heavily commented) implementing the AGENT.md model:
   - Batter params 0–100: chocolate (active), flour (structure), butter/eggs (binder/moisture), spreading evenness.
   - Tray = 5×5 grid; per-cell score from edge distance, density-vs-heat, evenness-scaled noise, oven multipliers.
   - Three oven models: Test (single idealized center cell), Service (realistic, adjustable heat/humidity/fan, partial comment visibility), Competition (realistic, no gauges, high time cost).
2. Seeded PRNG so runs are reproducible and testable (seed derived from run inputs).
3. Cell comments from a fixed vocabulary ("raw center", "burnt edge", "soggy base", …) — short, characterful, diagnostic.
4. Time-cost constants per oven, expressed as **ratios within a round** (Test : Service : Competition ≈ 1 : 3 : 7), not absolute minutes — absolute values are tuned in M04/M05 to fit the hard pacing constraint (Phase 1 ≈ 10 min pure gameplay, see ROADMAP.md).
5. Unit tests proving determinism (same seed twice = byte-identical tray) and covering each failure mode.

## Out of scope
Anything rendering, state store wiring, or round logic. Pure functions + tests only.

## Acceptance checklist
- [x] Same inputs + seed → identical tray object (property test)
- [x] Each of the three failure states ("Test Oven Champion", "Competition Gambler", "Crowded Tray") is reachable and detectable from simulation outputs
- [x] Formulas are simple enough to read in one sitting; magic numbers named
- [x] Unit tests pass (`npm test` or equivalent)
- [x] Time costs are tunable constants driven by one pacing budget (no baked-in absolute minutes)
- [x] `sim-engineer` subagent used; module reviewed against DESIGN.md analogy intent (no chemistry terms in outputs)

## Session notes
Spawn `sim-engineer`. Keep formulas tweakable — M03–M05 will require balance iterations. Do not invent science mappings; DESIGN.md is the source of truth.
