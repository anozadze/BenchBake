# BenchBake 3D — rebuild plan

## What we are building

A phone-first 3D web game (plays in the browser on iPhone and Android, portrait, touch only, can be added to the home screen). Fresh build; the reference repo is only a rulebook. Game text stays in English, plain words, no chemistry terms on screen.

The teaching spine stays intact:

- Baking a tray of brownies = running an experiment on a Gas Diffusion Electrode.
- Test Oven / Service Kitchen / Competition Kitchen = the three lab scales; the Service Kitchen is the bridge that predicts the big one.
- Phase 1: blind dial-luck fails, a systematic recipe wins.
- Phase 2: other kitchens with different equipment bake from the player's written protocol; reproducibility and fidelity decide certification.
- A fragile recipe never certifies.

## Goal 1 — Fairer game dynamics (Phase 1)

The main problem, as reported by the owner: it is very hard to find any mix and dial combination that scores well on the medium and large oven (above 60) while the small oven tops out around 80. The reference rules show why: on the medium and large oven every piece starts from the mix score and only loses points (raw centre, burnt surface, soggy, crumbly, uneven spreading). Edge pieces bake 18 points ahead of the centre and a dense batter adds more lag, so no dial setting bakes edge and centre right at once; even the ideal mix is always penalised. The small oven ignores all of this, so it cannot guide the player to the others.

**New scoring shape (the core fix):**

- **A clean window exists.** For a good mix there is a broad zone of heat and fan (and steam on the large oven) where no piece is penalised. The edge-to-centre gap stays visible on the map but fits inside the tolerance once the fan is used sensibly.
- **Each dial has one readable job.** Heat moves the whole tray between raw and burnt, fan closes the edge-to-centre gap, steam protects the surface on the large oven. One tasting note maps to one dial.
- **Penalties do not pile up.** A piece is marked down for its worst fault, not the sum of all faults.
- **The small oven is an honest preview.** It can reach 100 and predicts the mix part of the medium and large score, so a good small-oven result carries over. What it cannot show is the dial work, which is the bridge lesson.
- **Score targets, checked by tests:** a mix within about 5 points per ingredient of the ideal with dials anywhere in the clean window scores 75+ on medium and large; the ideal mix reaches 90+ on all three ovens; a clearly sized share of all combinations (not a pinpoint) clears 60 on all three.

- **Oven slots instead of a stopwatch.** Each round has a day budget of oven slots, keeping the 1 : 3 : 10 cost ratio (Test / Service / Competition). Time is still the only currency, but nobody loses to thumb speed.
- **Tasting notes that point somewhere.** Every piece on the tasting map carries a plain hint ("raw centre", "falls apart", "burnt edge") and the Test Oven adds one direction hint for the mix ("needs more structure"). The ideal mix (40 / 35 / 12 / 13) stays hidden.
- **Sweet-spot width = robustness.** A well-balanced mix has a wide plateau; an off-balance mix has a narrow one. That width is the recipe's robustness and becomes the core of Phase 2.
- **Lab notebook.** Every bake is logged automatically (mix, dials, map). One tap restores an earlier entry. Systematic play is the easy path.
- **The jury re-bakes.** At the final, the jury does not taste the player's best tray. They bake the written recipe again themselves. A lucky tray no longer wins; a recipe that works every time does. This is the "luck is not robustness" lesson inside Phase 1.
- **Retry keeps knowledge.** A failed round restarts only that round, notebook intact, with an honest insight screen (Gambler, Miniature Champion, Crowded Tray) naming what went wrong.
- **Rounds.** Round 1 Test Oven (find the mix), Round 2 Service Kitchen (learn heat and fan, see that it predicts the big oven), Round 3 Final in the Competition Kitchen (heat, steam, fan; no window). Win bar stays 70.

Difficulty is tuned by simulated players, not by feel. These targets must hold before the phase counts as done:

| Simulated player | Target |
|---|---|
| Follows the hints, new to the game | wins the campaign within 2–3 attempts in at least 8 of 10 runs |
| Good mix, dials in the clean window | 75+ on medium and large oven, every time |
| Turns dials at random, ignores notes | wins in fewer than 1 of 20 runs |
| Fragile recipe (narrow sweet spot) | certifies in Phase 2: never, across every possible protocol |

## Goal 2 — Phase 2 re-imagined: "The Ring Bake"

The hub of Phase 2 is a **franchise map**: a small 3D town map with the four kitchens placed on it. It unlocks the moment Phase 1 is won. Tapping a kitchen on the map switches the scene and the player "visits" that kitchen: its own room, its own oven and baker. The player can visit any kitchen, as often as they like, in every round, and a map button is always one tap away.

Each kitchen has a quirk the player cannot see at first (oven runs hot, weak fan, different tray, a staff habit like "we always bake a bit longer"). Visiting is how the player finds it: small visible clues sit in the room (an oven glowing too bright, a dented tray, a note on the wall), and probes are used on the spot.

```text
 Write protocol  ->  4 kitchens bake live  ->  Compare maps
                     (franchise map: tap a kitchen to visit it)
       ^                                           |
       |        Investigate (limited probes)  <----+
       +---- revise (max 3 rounds) ----> Certification -> Surprise kitchen
```

1. **Build the protocol from step cards.** The Phase 1 recipe arrives as the starting card. The player fills a limited number of slots, and for each step chooses how it is written:
   - loose ("bake until done") — fast, leaves room for habits
   - in my oven's terms ("dial on 7") — precise but does not transfer
   - transferable ("check with an oven thermometer", "weigh the batter per tray", "middle rack, fan on") — costs a slot and bake time, cancels a specific quirk
2. **Watch the ring bake.** All four kitchens bake at once. On the map each kitchen shows its progress and then its finished tray; the player can travel to any of them to watch the bake up close. The four tasting maps stack into one overlap view, so agreement and disagreement are visible at a glance.
3. **Investigate on site.** Visiting is free; probes are limited. A few probes per round (thermometer, scale, a chat with the baker) are used inside the kitchen being visited and reveal its quirk. This folds the old separate "find the drift" episodes into the main loop: find the cause, then fix it in the protocol. A wrong guess costs a probe, never a dead end.
4. **Best-practice stamps.** Each quirk neutralised unlocks one rule: calibrate your equipment; document everything; same material and protocol give comparable results; a result you cannot reproduce is not a result.
5. **Certification.** Two scores from the maps only, same maths as the reference: reproducibility (spread between kitchens) and fidelity (kitchen average vs. the player's reference tray), each 100 − 9 × mean per-piece deviation, both must reach 70. Maximum three protocol rounds.
6. **Grand final: the surprise kitchen.** A fifth, never-seen kitchen appears on the map and bakes the certified protocol. A robust protocol holds; this is the payoff for "certified, not lucky".
7. **Fragile recipes fail honestly.** If the Phase 1 recipe has a narrow sweet spot, the kitchens' differences are always wider than it, so no protocol can certify it. The game says so plainly ("the recipe is fragile, not the kitchens") and offers a short "back to the bench" step to harden the recipe, then returns to the ring bake.

## Goal 3 — Three art directions, switchable live

One scene layout, three looks, switched from a button in the game at any time; the choice is remembered on the device.

| Look | Feel | Notes |
|---|---|---|
| Block Bakery | voxel, Minecraft-like bakers and ovens, chunky pixels | lightest on phones |
| Clay Kitchen | soft stylised low-poly, rounded toy shapes, warm cocoa and cream | middle ground |
| Real Bakehouse | realistic steel, wood and brownie surfaces with photographic materials and studio light | heaviest on phones; bakers shown as simple figures unless real character models are supplied |

Tactile handling in all three: drag ingredient scoops into the bowl, swipe to spread batter in the tray (how evenly it is spread matters), turn oven dials with a thumb, slide the tray in, tap pieces of the baked tray to taste them.

## Build order

1. **Rules first.** The baking simulation, round structure, jury, protocol cards, kitchens, certification and the simulated-player tests. No graphics yet; the three difficulty targets above are checked here.
2. **Phase 1 playable** in the Clay Kitchen look, with notebook, tasting map, jury and insight screens.
3. **Phase 2 playable**: franchise map with the four visitable kitchens, ring bake, probes, stamps, certification, surprise kitchen, back-to-the-bench.
4. **The other two looks** and the live switch.
5. **Phone polish**: sound (off by default), short intro, progress saved on the device, performance pass on the phone budget.

## Not in this first version

Present in the reference, left for later so the core game lands first: online saves with continue codes, global scoreboard, classroom rooms and teacher board, avatar creator, guided tour with read-aloud, replay tiers and baker ranks, the written protocol sheet shown at the jury, background music. Each can be added afterwards; the online ones need Lovable Cloud.

## Technical details

- New web app in this project (it currently contains no app), TanStack Start + React 19, three.js via React Three Fiber and drei, postprocessing; the game route renders client-side only.
- `src/game/` holds all rules as plain TypeScript with no React or three.js imports; seeded randomness so every bake is repeatable; vitest tests for each rule, including an exhaustive sweep proving zero certifying protocols for fragile recipes and the bot win-rate targets.
- Constants carried over from the reference: ideal mix 40/35/12/13, tray sizes 5/3/5, dials per oven, win bar 70, deviation factor 9, thresholds 70/70, max 3 protocol rounds, cost ratio 1:3:10. Edge gap, plateau widths, noise and penalties are re-tuned against the bots and the score targets; the edge-to-centre gap of 18 is kept only if the clean window survives it.
- The four franchise kitchens share one kitchen scene with per-kitchen layout, props and clue data, so only the visited kitchen is drawn at a time; the map is its own light scene. Both follow the active look.
- Themes as packs behind one interface (geometry/models, materials, lighting, post effects per scene slot); the scene code is shared. Voxel and clay looks are procedural; the realistic look uses CC0 scanned materials and an HDR environment.
- Phone budget: pixel ratio capped at 1.5, instanced repeated meshes, one shadow-casting key light, checked with the 3D skill's phone-tier verification. Smoothness, touch feel and sound can only be judged on a real phone.
- UI overlay (maps, cards, notebook) in HTML over the canvas, 44 px touch targets, reduced-motion respected.
- Progress stored on the device in the first version.

## Optional ideas

- Cross-bake twist: kitchens bake each other's batter.
- Instructor debrief page mapping the game back to RDE / GDE / MEA.
