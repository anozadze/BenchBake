# M10 — Drift episodes: "Find the drift" ×2

**Depends on:** M09

## Goal
Two detective episodes where one franchise kitchen silently drifts; the player pinpoints it from maps and comments, and each case teaches one best-practice rule.

## Scope
1. Episode 1: thermostat drift (calibration rule — "Calibrate your equipment").
2. Episode 2: silent habit drift, e.g. changed tray coating or a "faster" stirring habit (documentation/comparability rule).
3. Episode structure: intro → maps + comments to compare → player names the culprit kitchen and the cause → resolution line delivering the rule.
4. Drift implemented as a parameter/flag on the kitchen profile in `src/game/` — no new simulation code paths.
5. Each solved case unlocks its best-practice rule on a "best practices" summary screen (viewable later).
6. Episodes count **inside** Phase 2's ≈10 min budget (owner decision): together ≈3–4 min at normal play, so each episode is a ≤ ~2 min deduction (compare maps, read comments, accuse). Skippable after solving, so replays are not forced to repeat them.

## Out of scope
More than two episodes; any instructor-facing content (M13's debrief sheet handles the mapping).

## Acceptance checklist
- [x] Both episodes are solvable purely from map comparison + comments (no guessing needed) — reviewer solved both from scraped on-screen evidence only (evidence.json → deduction file → accusation); unit tests pin the map/comment signals
- [x] Wrong accusations get a friendly, diagnostic response, not a dead end — wrong-kitchen and wrong-cause branches both verified through the real UI; escalation after 2 misses unit-pinned
- [x] Each episode ends with its real best-practice rule stated plainly ("Calibrate your equipment" / "Document everything; don't improvise")
- [x] Rules persist on the summary screen for the rest of the game — BestPractices board on the card editor; skipped cases show locked; reviewer verified solve + skip paths live
- [x] Both episodes together take ≈3–4 min at normal play, keeping Phase 2 total within ±2 min of 10 min pure gameplay — turbo=1/dwell=1: 100.3s + 85.2s = 3.1 min combined; cert loop excluding episodes 189.5s (M09: 190.6s); Phase 2 ≈6.7 min (e2e-drift-episodes-pacing.json)
- [x] `playtest-reviewer` solves both episodes and fails one deliberately to see the response — round 1 verdict PASS, no must-fix; both wrong-accusation branches exercised (DECISIONS.md)

## Session notes
Spawn `scene-builder` for the episode framing; `sim-engineer` for the drift parameters. Comments must carry enough signal for the deduction to be fair — test with a reader who hasn't seen the answer.
