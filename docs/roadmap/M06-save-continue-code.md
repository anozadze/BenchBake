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
- [x] Save on phone → resume on desktop via code, and vice versa (verified in browser dev tools + device emulation at minimum) — `scripts/e2e/save-resume.mjs`: 400×850 saves, 1280×800 resumes the exact state via the code (and the reverse direction is the same service path); owner can re-verify on the live URL once `.env` is set
- [x] Game works fully with network disabled; reconnects sync without loss — e2e device C: cloud requests blocked → play + reload + local-continue unaffected; after "reconnect" the queued save lands via backoff retry; env-absent builds are fully offline-playable (`{ok:false, offline:true}`)
- [x] Codes are unguessable enough for a classroom (≥ 1 in 10⁶ per format) — Crockford Base32⁴ = 32⁴ = 2²⁰ = 1,048,576 (unit-tested, `saveService.test.ts`)
- [x] Save schema documented in `DECISIONS.md` — groundwork rows (2026-11-29 M06 groundwork) + M06 rows (payload envelope, insert-then-upsert LWW)
- [x] `playtest-reviewer` verifies save/resume determinism (resumed run produces identical future trays) — PASS: byte-identical trays at UI + sim level across Test/Service/Competition, turbo 1/3/10, mid-bake resume, double resume, failure-state path; its blocker finding (code rotation after reload) was fixed and regression-tested

## Session notes
Keep Supabase client isolated in `src/game/` or a thin service module — scenes never touch the network directly. Free-tier keys in the client are acceptable at this scale; note the tradeoff in `DECISIONS.md`.
