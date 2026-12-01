# M13 — Instructor debrief sheet & launch hardening

**Depends on:** M12

## Goal
The teaching material that lives *next to* the game, and the final robustness pass. After this, the project is "done" per the owner's definition.

## Scope
1. Instructor debrief sheet (markdown/HTML next to the game, linked from the menu): the DESIGN.md/PHASE2.md analogy table, per-mechanic science mapping, discussion questions. Instructor-only language — never shown in-game.
2. Launch hardening: friendly error/edge-case states (lost network during save, corrupted save → recovery, empty leaderboard), page metadata (title, description, favicon, social preview).
3. Final content review: all UI copy re-checked against the tone rules (no science terms, friendly failures).
4. End-to-end verification of the owner's "done" definition: hosted URL, phone + desktop, continue code across devices, global board, Phase 1 + Franchise + episodes + audio + debrief.
5. Playtime verification of the hard pacing constraint: timed normal-speed playthroughs of Phase 1 ≈10 min and Phase 2 ≈10 min pure gameplay (±2 min each), measured on the live build.
6. Final `playtest-reviewer` full-campaign run against the live URL.

## Out of scope
Day-2 brownie "later levels" (not chosen as a stretch item; revisit only by owner decision).

## Acceptance checklist
- [x] Debrief sheet is accurate to the built game (every mechanic listed maps to a real one)
- [x] All hardening states exercised deliberately and recovered from
- [x] The owner's done-definition verified item by item on the live URL
- [x] Timed playthroughs confirm Phase 1 ≈10 min and Phase 2 ≈10 min pure gameplay (±2 min each)
- [x] Final reviewer run logged clean
- [x] `DECISIONS.md` contains the final state of every deferred choice

## Session notes
Spawn `playtest-reviewer` for the full verification. Keep the debrief sheet faithful to DESIGN.md — it is the bridge to the paper (Ehelebe et al. 2022).
