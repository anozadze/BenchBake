# BenchBake — Game Design Document (v0.1)

A conceptual game that teaches students the key ideas behind gas diffusion electrodes (GDE) in electrocatalysis research, using everyday baking analogies. Based on: Ehelebe et al., *ACS Energy Letters* 7 (2022) 816, "Benchmarking Fuel Cell Electrocatalysts Using Gas Diffusion Electrodes: Inter-lab Comparison and Best Practices" (open-access copy: https://juser.fz-juelich.de/record/905931/).

Design principles:
- Conceptual, not scientific. No equations in the UI; every mechanic must be understandable without chemistry knowledge.
- The science mapping lives in the accompanying teaching material, not in the game language.
- Every game term must be understandable by a 14-year-old without a tooltip.
- Failing is part of the lesson: every wrong strategy rewards the player with a diagnostic insight.

## The dish: Brownies

A tray of brownies is the game's "catalyst layer":
- The **fudgy-to-cakey spectrum** is the main tuning knob (same ingredients, different balance, totally different result).
- **Edge pieces vs. center pieces bake differently** (crisp edges, gooey centers): position-dependent performance in an inhomogeneous layer. The tray is cut into a grid and scored per cell — the "tasting map".
- The **shiny crackly top** is a surface film that changes how the interior behaves (transport-blocking analogy).
- Structure of the batter decides whether the center "breathes" while the outside cooks (mass transport / flooding kernel).

## The analogy table

| Electrochemistry | Game world |
|---|---|
| Catalyst (e.g. Pt, expensive, active) | Chocolate (flavor-carrying heart) |
| Catalyst support (carbon) | Flour / structure builder |
| Ionomer / binder | Butter + eggs (connects, holds, wets) |
| Catalyst ink | Raw brownie batter (fudgy-cakey = catalyst:support:binder ratio) |
| Coating / printing the electrode | Spreading batter evenly in the tray |
| Mass transport through pores | Heat and moisture reaching the batter interior through its structure |
| Flooding | Wet, dense batter sealing its own center off |
| Drying out | Over-baked, crumbly surface |
| Layer inhomogeneity | Edge-vs-center differences on the tray map |
| Degradation / stability | Day-2 brownies (texture change after storage) — later levels |
| Electrochemical measurement | Tasting (jury scoring) |
| RDE / GDE / MEA | Test Oven / Service Oven / Competition Kitchen |

## The three setups (all usable in parallel each round)

- **Test Oven (= RDE):** small precision oven, one ramekin, built-in thermometer and glass door. One idealized piece, near-instant, full insight into why it turned out as it did. Fast screening with limited meaning for the final.
- **Service Oven (= GDE):** the game's centerpiece. Mid-size oven baking a real 3×3 tray under realistic service stress: adjustable heat and fan (humidity belongs to the big oven), visible timer, a window to peek through. Moderate time cost. Failures here are diagnosable via structured notes ("center raw, surface dry").
- **Competition Kitchen (= MEA):** big professional unit, full banquet 5×5 output, no gauges, no window. The only oven with a humidity (steam) knob. Eats most of the round's time. The only equipment whose tray the jury officially counts in the final.

## Core loop (Phase 1)

1. Timed kitchen session (all three setups usable, time is the only currency; oven cost ratio within a round roughly Test : Service : Competition ≈ 1 : 3 : 7). *Hard pacing constraint: Phase 1 ≈ 10 min and Phase 2 ≈ 10 min of pure gameplay total — round lengths and oven costs tuned to fit (see ROADMAP.md).*
2. Tune batter (chocolate : flour : butter/egg balance), spread evenly, choose oven, run.
3. Tray cut into a grid → **tasting map** (score per cell, e.g. 5-point scale, plus short comments like "raw center", "burnt edge").
4. Time is up → **jury tasting** of the official tray → scores + structured comments conclude the round.
5. Feedback informs the next batter.

Round structure: 2–3 qualifier rounds (rising difficulty and service stress, lengths tuned to the ≈10 min Phase 1 gameplay budget) → final round judged by the jury.

## Deliberate failure states (each rewards a diagnostic insight, not just a game-over)

- **"Test Oven Champion":** perfect miniature pieces, skips to the Competition Kitchen → tray collapses; jury: "Impressive in miniature."
- **"Competition Gambler":** burns all round time on big-oven runs → runs out of time before learning anything (no window, no diagnosis).
- **"Crowded Tray":** crams the Service Oven during a rush without tuning → uneven, raw-centered tray (mass transport failure).

## Part 2 — "The Franchise" (reproducibility)

See PHASE2.md. Summary: the winning recipe card from Phase 1 is sent to four franchise bakeries with different equipment and habits. The player writes instruction cards (the protocol); win when all four kitchens' tasting maps match. Teaches the paper's inter-lab comparison and best-practices message.

## Transition Phase 1 → Phase 2

1. The **recipe card + tasting map** from the Phase 1 final are the literal starting artifacts of Phase 2.
2. The jury's closing line widens the goal: "This is one kitchen, one day, one jury. Before this recipe enters the national cookbook, four other kitchens must be able to bake it."
3. Exactly one new mechanic is added: the **instruction card** (writing for others). Everything else is already mastered.
4. The tasting map becomes the shared comparison language across kitchens (same grid, same colors).
5. A fragile Phase 1 win fails honestly in Phase 2 ("my recipe was fragile") — the pedagogical payoff.

## Teaching debrief (for instructors, outside the game)

After playing, map back: RDE vs. GDE vs. MEA testing ladder; why GDE half-cells are the pragmatic bridge; catalyst/support/ionomer interplay; mass transport and flooding; layer homogeneity; protocol comparability across labs (inter-lab comparison, best practices).
