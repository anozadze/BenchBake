-- BenchBake M12 follow-up: GRANT fix-up for a project set up BEFORE the
-- migration files carried their own GRANTs (root cause of the live 401s).
--
-- Diagnosis (probed 2026-11-30 with the project's anon key against the live
-- project): `saves` exists but answers 401 "permission denied for table
-- saves" (code 42501 — the migration ran, no GRANT to anon existed);
-- `scores`, `scoreboard`, `room_events`, `room_live` answer PGRST205 "could
-- not find the table" (404) — those migrations were never applied at all.
--
-- How to apply to the LIVE project (SQL Editor, one file per query, IN ORDER):
--   1. 20261129_scores.sql
--   2. 20261129_scores_certification.sql
--   3. 20261130_rooms.sql
--   4. this file (20261130_grants.sql) — every object must exist by now
--
-- All statements are idempotent; re-running is safe. Fresh setups get the
-- same grants inline in each migration file, so they only need steps 1–3.

grant usage on schema public to anon;

grant insert, select, update on public.saves to anon;

grant insert, select on public.scores to anon;             -- append-only: no update/delete
grant select on public.scoreboard to anon;                 -- security_invoker view

grant insert, select on public.room_events to anon;        -- append-only: no update/delete
grant select on public.room_live to anon;                  -- security_invoker view

-- identity-column sequences (scores.id, room_events.id) need explicit usage
-- rights for anon INSERTs, or inserts fail even with the table grant.
grant usage, select on all sequences in schema public to anon;
