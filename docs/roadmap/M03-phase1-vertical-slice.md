# M03 — Phase 1 vertical slice

**Depends on:** M01, M02

## Goal
One playable path: tune batter → spread → run the **Test Oven** → see the tasting map. Proves simulation and UI talk to each other.

## Scope
1. Game state store (Zustand or useReducer; pure data) wiring batter params to simulation.
2. Bakery scene: batter tuning (fudgy–cakey spectrum) and spreading evenness controls, phone-first layout.
3. Test Oven scene: one quick run, full insight display of why the piece turned out as it did.
4. Tasting map component: continuous heat-map gradient over the 5×5 grid (SVG), per-cell score + short comment; same component reused everywhere later.
5. Kitchen clock visible, counting down during runs (no round logic yet — clock resets per run).

## Out of scope
Service/Competition ovens, jury, rounds, saving, deployment.

## Acceptance checklist
- [ ] A full Test Oven run is completable on a phone viewport, start to map
- [ ] Tasting map uses the locked continuous-gradient rendering; scores and comments readable at 375px
- [ ] Changing batter inputs visibly changes the map in the expected direction (fudgy vs. cakey sanity checks)
- [ ] Game logic lives in `src/game/`; scenes only render state
- [ ] `playtest-reviewer` completes a run and checks determinism (two identical runs → identical map)

## Session notes
Spawn `scene-builder` for scenes/components, `sim-engineer` for store wiring. The tasting map component is the shared Phase 2 comparison language — build it to STYLE.md exactly.
