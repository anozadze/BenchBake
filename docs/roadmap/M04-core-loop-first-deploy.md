# M04 — Full Phase 1 core loop & first public deploy

**Depends on:** M03

## Goal
The complete core loop with all three ovens and the time economy — and the game live at its public URL for the first time.

## Scope
1. Service Oven scene: adjustable heat/humidity/fan, peek window, partial comment visibility, realistic tray runs.
2. Competition Kitchen scene: no gauges, no window, high time cost, official jury-counted tray.
3. Time economy: one shared round clock; oven costs keep the ratio Test : Service : Competition ≈ 1 : 3 : 7, with absolute values tuned so a normal player completes **Phase 1 in ≈10 min of pure gameplay** (hard constraint, ROADMAP.md). Running the clock down has consequence.
4. Round screen flow per DECISIONS.md layout: Bakery → Oven(s) → Tasting Map, all usable in parallel within a round.
5. **First deployment** to a public URL (static host; Supabase not needed yet). Add the URL to `DECISIONS.md`.

## Out of scope
Jury scoring, failure-state insight screens, round progression (M05). Saving (M06).

## Acceptance checklist
- [x] All three ovens playable in one timed round; time spent matches the cost table
- [x] Competition runs hide diagnosis the way DESIGN.md specifies
- [x] A normal-speed full phase playthrough is timed and lands within ±2 min of 10 min pure gameplay
- [x] The hosted URL serves the current build and is playable end-to-end on a real phone *(verified end-to-end at a 400×850 phone viewport by playtest-reviewer with ≥44px tap targets; a physical-device spot-check is left to the owner — open https://anozadze.github.io/BenchBake/ on the phone)*
- [x] Clock reaching zero in the round is handled without dead ends
- [x] `playtest-reviewer` exercises a full round via the live URL

## Session notes
This is the "deploy at first playable" gate the owner chose. Spawn `scene-builder` for oven scenes. Record hosting choice and URL in `DECISIONS.md`.
