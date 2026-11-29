# M09 — Certification, fidelity & the fragile-recipe payoff

**Depends on:** M08

## Goal
Phase 2 has its win condition and its teaching payoff: reproducibility/fidelity scoring, certification, and the honest failure of a lucky Phase 1 recipe.

## Scope
1. Reproducibility score: spread across the four kitchens' maps, visualized as overlap of the five maps.
2. Fidelity score: franchise average vs. the player's original map.
3. Certification gate: both scores pass → "certified" stamp; updates the M07 leaderboard's certification status. Thresholds tuned so a normal player certifies within the **≈6–7 min certification loop** of at most 3 iterations (hard pacing constraint, ROADMAP.md) — achievable but not free.
4. Fragile-recipe payoff: a Phase 1 win that relied on a narrow/lucky recipe fails honestly in Phase 2 (franchise kitchen #2's map collapses) — verify this emerges from the simulation, force it only if it doesn't.
5. Grand final scene for certified recipes.

## Out of scope
Drift episodes (M10).

## Acceptance checklist
- [ ] Both scores computed from maps only, no hidden inputs; thresholds tuned so certification is achievable but not free
- [ ] A fragile Phase 1 recipe demonstrably fails in Phase 2; a robust one certifies
- [ ] A timed normal-speed certification run (handover → certify, excluding drift episodes) lands within ±1 min of the ≈6–7 min loop target
- [ ] Certified players appear on the leaderboard with the certification flag
- [ ] The grand final is reachable and concludes Phase 2
- [ ] `playtest-reviewer` certifies with a robust recipe and fails with a fragile one

## Session notes
Spawn `sim-engineer` for score definitions (keep them explainable on screen), `scene-builder` for overlap visualization. The overlap view must stay readable on a phone.
