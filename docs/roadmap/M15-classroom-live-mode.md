# M15 — Classroom live mode (infrastructure around the unchanged game)

Owner-approved restructure row (docs/roadmap/RESTRUCTURE-PROPOSAL.md v3): "Classroom live mode
(room codes, live teacher board, result-code fallback) — none [concept impact] — infrastructure
around the same game." CONCEPT LOCK (DECISIONS.md 2026-11-30): the teaching content is frozen;
M15 adds classroom plumbing only, mirroring the greenhouse benchmark's pattern
(AndySAnker/self-driving-greenhouse `src/js/4_board.js`) on the existing Supabase backend.

## Scope (contract)

1. **Room codes**: a room name read from the URL (`?room=monday`), sanitized exactly like the
   greenhouse's class name (lowercase, `[^a-z0-9_-]` stripped, ≤ 40 chars). The player's
   campaign posts RARE progress events to the room: campaign/round start ("playing ·
   Qualifier 1"), each round end (the next round's "playing · …"), and finish (score +
   certification). No room on the link ⇒ the whole feature is invisible (no posts, no UI).
2. **Teacher board**: `/#board` boots a standalone class-board screen (no game, no tour, no
   save writes) reading the same `?room=`; inside the game the Scoreboard scene gains a room
   toggle. Rows: who is playing at which round, finished results with score + certification —
   newest first. Polls every ~10 s (plain setInterval; NO realtime dependency). "Clear this
   screen" hides rows on that one screen only (local timestamp, never a delete).
3. **Result-code fallback** (greenhouse fallback, mirrored exactly): the finish flow always
   shows a short self-contained result code (continue-code style: Crockford Base32 + checksum,
   `BAKE-XXXXX-XXXXX`) that CARRIES the result; when the post cannot go out the status line
   becomes "Give this code to your teacher — it holds your results.", and the board has an
   "Add a result code" form (teacher types name + code; decodes locally, no network needed).
4. **Offline-tolerant**: no Supabase env ⇒ posts skip, the game never blocks, the board shows
   the M07 warm offline panel. Verified against `scripts/e2e/mock-supabase.mjs` (extended for
   rooms) — the live deployment's 401 keys are the owner's fix and never block this milestone.

## Out of scope (binding)

- No teaching-content, sim, store-shape, pacing or Phase-structure changes (concept lock;
  the save format stays untouched — the room is URL-derived per session, never saved state).
- No Supabase Realtime dependency (poll only). No new npm dependencies.
- No changes to the M07 global board's data flow (its rows, fetch-on-open, held-name logic).
- No moderation, auth, or rate limiting beyond the M06/M07 tradeoffs (documented honestly).

## Acceptance checklist

- [x] A player opening `?room=<name>` posts rare progress events (start / each round end /
      finish) to `room_events`; re-posts are suppressed across reloads; a classroom's posts
      stay few (≈ 4 per campaign).
- [x] `/#board` shows the room's live activity for that room: playing rows with their round,
      finished rows with score + certification, newest first; refreshes every ~10 s; the
      in-game Scoreboard scene offers the same view via a room toggle (global board one tap
      away); no room ⇒ no toggle, scene byte-identical to M14.
- [x] "Clear this screen" hides rows locally only (a fresh event after clearing still shows);
      it never deletes anything server-side.
- [x] Offline finish: the campaign-end screen shows the result code + the give-it-to-your-
     -teacher line; the teacher board decodes a typed code into a finished row with no
      network; invalid codes fail inline.
- [x] No Supabase env: game fully playable, no posts attempted, board shows the warm offline
      panel (M07 pattern); /#board without a room explains the missing `?room=`.
- [x] Numeric WCAG audit of every new text/background pair (§9 floors), 44px targets,
      keyboard focus states; phone-first (teacher may project a phone) and clean at 1280×800.
- [x] `npm test` and `npm run build` green; new e2e `scripts/e2e/classroom.mjs`: two devices
      join one room, progress posts appear on the board, a finish lands with score, and the
      offline fallback round-trips a result code through manual entry.
