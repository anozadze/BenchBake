# M07 — Global scoreboard

**Depends on:** M06 (Supabase + continue code exist)

## Goal
A global leaderboard on the hosted game: the continue code doubles as the player's identity.

## Scope
1. Supabase leaderboard table: player display name + code, final Phase 1 jury score, Phase 2 certification status (added to in M09).
2. Name setup screen: player picks a display name once; the code is the auth (entering a code always shows/resumes that player).
3. Board scene: top scores, player's own entry highlighted; readable on a phone.
4. Score entry rules documented (what counts as a run: Phase 1 final jury score).
5. Abuse-light approach appropriate for a student audience (rate limits, no personal data).

## Out of scope
Phase 2 scoring columns beyond the certification flag (M09 fills those). Social features.

## Acceptance checklist
- [x] Finishing Phase 1 writes exactly one board row per code; replays update the player's own best
- [x] Board renders on phone and desktop; own row highlighted
- [x] No way to write arbitrary rows from the client beyond a legit finished run (basic rules enforced where cheap)
- [x] Privacy: nothing stored beyond name + code + scores
- [x] `playtest-reviewer` completes a run and confirms the board reflects it

## Session notes
Spawn `scene-builder` for the board scene. Keep name moderation simple (basic length/character rules); note the approach in `DECISIONS.md`.
