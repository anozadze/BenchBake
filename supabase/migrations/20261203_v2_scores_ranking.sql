-- BenchBake v2 — leaderboard ranking columns (owner order, 2026-12-03).
-- Apply ONCE in the Supabase dashboard (SQL Editor → paste → Run), after
-- 20261202_v2_scores.sql. Idempotent: safe to re-run.
-- Phase 1 board ranks by score, then LESS oven time used (time_used asc).
-- Phase 2 board ranks by final fidelity (score), then mean reproducibility.

alter table public.v2_scores
  add column if not exists time_used int,
  add column if not exists repro int;

-- Ranking indexes (drop + recreate so the ordering columns are covered).
drop index if exists v2_scores_phase_score_idx;
create index if not exists v2_scores_phase1_rank_idx
  on public.v2_scores (phase, score desc, time_used asc nulls last)
  where phase = 'phase1';
create index if not exists v2_scores_phase2_rank_idx
  on public.v2_scores (phase, score desc, repro desc nulls last)
  where phase = 'phase2';
