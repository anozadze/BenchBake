-- BenchBake M09: certification on the board — view tie-break update.
-- Spec: docs/roadmap/M09-certification-payoff.md · Design: docs/scoreboard-design.md
--
-- The board stays append-only (M07 decision): a player's certification stamp
-- cannot UPDATE their campaignEnd row, so a certified player's grand final
-- appends a SECOND row for the same code with certification = true. For that
-- row to actually surface on the best-per-code board, the view must prefer a
-- certified row over an uncertified one when the score itself ties (a repost
-- never changes the score — fudging it would corrupt the board's meaning).
--
-- This REPLACES the view definition from 20261129_scores.sql (same columns in
-- the same order, so CREATE OR REPLACE is safe; grants are kept). Rows posted
-- before this migration runs show the uncertified row until the owner applies
-- it — the certified row is still in the table, append-only and lossless.

create or replace view public.scoreboard
  with (security_invoker = on) as
  select distinct on (code)
    code, name, final_score, rounds_won, rounds_lost,
    duration_seconds, certification, created_at
  from public.scores
  order by code, certification desc, final_score desc, created_at asc;

comment on view public.scoreboard is
  'BenchBake global scoreboard: one row per code — the player''s best result,
certification preferred on an equal score (M09: the certified repost is a
second append-only row for the same code). Read-only through RLS-inheriting
security_invoker; the underlying scores table stays INSERT-only for anon.';

-- CREATE OR REPLACE keeps existing view grants, but re-assert for projects
-- where the view was created before grants were added to 20261129_scores.sql
-- (idempotent; the 20261130_grants.sql fix-up covers this too).
grant select on public.scoreboard to anon;
