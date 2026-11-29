Game state, deterministic simulation and types live here (from M02 on).
No JSX in this folder.

- `simulation.ts` — the single pure simulation module (M02): batter → oven run →
  5×5 tray with scores, comments, comment visibility, diagnostics, pacing
  budget ratios and failure-state detectors. All tunables are named constants
  at the top. Same input + seed → byte-identical tray. See `simulation.test.ts`.
- State store, scoring glue and save/resume arrive with later milestones.
