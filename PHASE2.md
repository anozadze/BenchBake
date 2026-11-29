# BenchBake — Part 2: "The Franchise" (v0.1)

Part 2 of BenchBake teaches **reproducibility across labs and setups** (the inter-lab comparison and best-practices message of the paper).

## Premise

After winning the Phase 1 final, the player's brownie concept becomes a franchise: four franchise bakeries must reproduce the winning tray. Each bakery has:

- **Different equipment:** different ovens (heat distribution, hot spots), different tray sizes, different mixers.
- **Different habits:** local routines like "we always bake a bit longer" or "we stir on high" — silent methodology drift.
- **Their own staff voice:** short, characterful feedback lines explaining what they did.

The player does **not** control the franchise kitchens. The player **writes instruction cards** — the protocol.

## Core loop

1. **Hand over the recipe card** created in Phase 1 (batter ratios, tray prep, oven settings, spreading instructions).
2. **Write instruction cards** for each franchise kitchen: which settings to use, which steps to follow exactly, which freedoms to allow.
3. Kitchens run; back come **tasting maps** (same grid/colors as Phase 1) plus their comments.
4. Compare maps: your kitchen's map vs. the four franchise maps.
5. Refine and resend. Win condition: **all four maps match yours within tolerance** (and match each other).

Optional deduction twist (from suggestion #2): some rounds, kitchens bake *each other's* batters; the player must tell batter effects apart from kitchen effects using the maps alone.

## Challenge episodes: "Find the drift" (from suggestion #5)

Short detective episodes: one franchise kitchen has silently drifted (thermostat off, changed tray coating, a "faster" stirring habit). The player compares maps, reads comments, and pinpoints the drift. Each solved case teaches one real best-practice rule:
- Calibrate your equipment.
- Document everything; don't improvise.
- Same material + same protocol = comparable results.
- A result you can't reproduce isn't a result.

## What makes an instruction card good (design guidance)

- **Complete** — no "bake until done": every ambiguity becomes a bug that produces different trays.
- **Transferable** — settings expressed so other ovens can follow them (e.g. "middle rack, fan on" rather than "my oven's knob at 3").
- **Minimal but sufficient** — over-constraining slows kitchens down (time cost); under-constraining breaks reproducibility. Tolerance vs. freedom is the core tension.

## Scoring

- **Reproducibility score:** statistical spread across the four kitchens' maps (visualized as overlap of the five maps).
- **Fidelity score:** how close the franchise average is to the player's original map.
- A "certified" stamp unlocks the grand final when both scores pass. Certification, not raw deliciousness, is the currency of Part 2.

## Failure carries over

If the player won Phase 1 with a lucky, fragile recipe, franchise kitchen #2 fails honestly. This is intended: the game's payoff moment is "my recipe was actually fragile."

## Instructor debrief mapping

- Four franchise kitchens = the four labs/setups in the paper (GDE-L, GDE-M, GDE-S, floating electrode).
- Instruction cards = the electrochemical protocol / best practices.
- Silent drift = uncalibrated, undocumented methodology differences.
- Map matching = comparable ORR activity results across labs.
- Certification = benchmarking only counts when reproducible.
