# M06 — Save/resume & continue code (Supabase)

**Depends on:** M05 (a game worth saving)

## Goal
Progress follows the player between phone and computer via a short continue code. No accounts, no downloads.

## Scope
1. Supabase project (free tier): one table for saves (code → save JSON), minimal schema documented in `DECISIONS.md`.
2. Local autosave every meaningful state change (device storage) as the primary path.
3. Continue code generation (e.g. `BAKE-7F3K` format), shown in the UI; entering it on any device resumes the exact game state.
4. Resume flow on app start: continue where left off / start new / enter code.
5. Offline-tolerant behavior: game fully playable without network; cloud sync retries and merges safely (single-player state, last-write-wins per code).

## Out of scope
Scoreboard (M07). Any personal data beyond a code and save state.

## Acceptance checklist
- [ ] Save on phone → resume on desktop via code, and vice versa (verified in browser dev tools + device emulation at minimum)
- [ ] Game works fully with network disabled; reconnects sync without loss
- [ ] Codes are unguessable enough for a classroom (≥ 1 in 10⁶ per format)
- [ ] Save schema documented in `DECISIONS.md`
- [ ] `playtest-reviewer` verifies save/resume determinism (resumed run produces identical future trays)

## Session notes
Keep Supabase client isolated in `src/game/` or a thin service module — scenes never touch the network directly. Free-tier keys in the client are acceptable at this scale; note the tradeoff in `DECISIONS.md`.
