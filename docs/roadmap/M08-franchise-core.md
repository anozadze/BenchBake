# M08 — Phase 2: The Franchise (core loop)

**Depends on:** M05 (Phase 1 playable; M06/M07 can proceed in parallel)

## Goal
The winning Phase 1 recipe is handed to four franchise kitchens; the player writes instruction cards and iterates until all maps match.

## Scope
1. Phase 1 → Phase 2 transition exactly per DESIGN.md: recipe card + tasting map carry over; jury's closing line widens the goal; the **instruction card** is the only new mechanic.
2. Four franchise kitchens with distinct equipment profiles (oven distribution, hot spots, tray sizes, mixers) and silent habit quirks — as data in `src/game/` (profiles extend the simulation; formulas unchanged).
3. Instruction card editor: structured choices + settings (which steps exact, which freedoms allowed), expressed transferably ("middle rack, fan on").
4. Kitchen run → tasting maps in the same rendering as Phase 1, plus each kitchen's characterful staff comments.
5. Map comparison screen: your kitchen's map beside the four franchise maps.
6. Iteration structure: **up to 3 card/compare iterations** (hard pacing constraint, ROADMAP.md). All Phase 2 content except the drift episodes (M10) must fit a ≈6–7 min certification loop.

## Out of scope
Scoring/certification (M09), drift episodes (M10).

## Acceptance checklist
- [ ] A Phase 1 winner can hand over their actual recipe card and write instruction cards for all four kitchens
- [ ] Each kitchen's profile produces distinctly different maps under identical cards (quirks matter)
- [ ] Under-constrained cards visibly produce divergent maps; over-constrained cards cost time (the core tension works)
- [ ] No new science terms; kitchens speak in their own voices
- [ ] Card writing + kitchen runs + comparison for one iteration takes ≤ ~2 min at normal play (so 3 iterations fit the ≈6–7 min certification loop)
- [ ] `playtest-reviewer` runs a full Phase 2 iteration cycle

## Session notes
Spawn `sim-engineer` for kitchen profiles (keep them pure data + parameters), `scene-builder` for card editor and comparison screen. PHASE2.md is the source of truth.
