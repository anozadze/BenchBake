-- BenchBake M07 groundwork: global scoreboard table (append-only).
-- Spec: docs/roadmap/M07-global-scoreboard.md · Design: docs/scoreboard-design.md
-- Owner setup: docs/supabase-setup.md
--
-- Model: every finished Phase 1 campaign INSERTs one row. There is deliberately
-- NO anon UPDATE/DELETE (scores are append-only) and no FK to `saves` — the
-- continue code is a SOFT link: a player can finish offline / before any cloud
-- save exists, and a dangling code must not break submission. The board itself
-- is the view `scoreboard` below: best row per code, so "one board row per
-- code" (M07 acceptance) holds at display level while raw rows stay append-only.
--
-- Owner-accepted tradeoff (see comments at the bottom): the client is anonymous
-- and the public anon key can INSERT arbitrary rows. No accounts, no personal
-- data beyond display name + code + scores.

create table public.scores (
  id            bigint generated always as identity primary key,
  code          text        not null
                check (code ~ '^[0-9A-HJKMNP-TV-Z]{4}$'),
  name          text
                check (name is null or char_length(name) between 2 and 20),
  final_score   int         not null check (final_score between 0 and 100),
  rounds_won    int         not null default 0 check (rounds_won between 0 and 3),
  rounds_lost   int         not null default 0 check (rounds_lost between 0 and 3),
  duration_seconds int      not null default 0 check (duration_seconds between 0 and 600),
  certification boolean     not null default false,
  created_at    timestamptz not null default now()
);

comment on table public.scores is
  'BenchBake global scoreboard: one APPEND-ONLY row per finished Phase 1 campaign. `code` is the canonical 4-char continue code (no BAKE- prefix) and doubles as the player identity; it is a soft link to saves.code, not an FK (offline finishes must not fail). The public board dedupes to the best row per code via the `scoreboard` view. Append-only by design: a public leaderboard with anon UPDATE would let anyone rewrite anyone''s entry; INSERT-only means a bad actor can only ADD rows, never erase or edit existing ones. Phase 2 adds scoring columns in M09 (certification flag is reserved here).';

comment on column public.scores.code is
  'Canonical continue code (Crockford Base32, 4 chars) = the player identity. Soft link: no FK, so a code with no saves row is still submittable.';
comment on column public.scores.name is
  'Optional display name, 2–20 chars; null = "Anonymous baker" on the board. Only length is DB-enforced; charset/moderation is client-side (M07).';
comment on column public.scores.final_score is
  'Final Phase 1 jury score, 0–100 (mean of the official final-round tray, sim scale).';
comment on column public.scores.rounds_won is
  'Rounds (of 3) with a jury score at or above the win bar; client-computed at submit.';
comment on column public.scores.duration_seconds is
  'Oven-budget seconds consumed across the campaign (deterministic sim time, ≤ 330 in practice; 600 headroom). NOT wall-clock.';
comment on column public.scores.certification is
  'Phase 2 certification flag — reserved, filled by M09.';

-- Top-N + best-per-code lookups.
create index scores_board_idx on public.scores (final_score desc, created_at asc, code asc);

-- The public board: best row per code (highest score wins; earlier row breaks
-- ties, so a replay can only hold a player's place by genuinely beating it).
-- security_invoker so the view inherits the table's RLS (anon SELECT) instead
-- of bypassing it.
create view public.scoreboard
  with (security_invoker = on) as
  select distinct on (code)
    code, name, final_score, rounds_won, rounds_lost,
    duration_seconds, certification, created_at
  from public.scores
  order by code, final_score desc, created_at asc;

-- Minimal RLS: anon INSERT (constrained by the table checks above) + SELECT
-- (the board is public read). Deliberately NO UPDATE/DELETE policies for anon.
alter table public.scores enable row level security;

create policy "scores: anon insert" on public.scores
  for insert to anon
  with check (true);

create policy "scores: anon select" on public.scores
  for select to anon
  using (true);

-- Table-level privileges for the anon role (see 20261129_saves.sql for why
-- these are required — policies alone yield 401 "permission denied").
-- Append-only by design: NO update/delete grant. The identity column's
-- sequence needs explicit usage rights for anon INSERTs.
grant usage on schema public to anon;
grant insert, select on public.scores to anon;
grant select on public.scoreboard to anon;               -- security_invoker view
grant usage, select on all sequences in schema public to anon;

-- ---------------------------------------------------------------------------
-- HONEST LIMITS (what a determined abuser can still do), mirroring the M06
-- groundwork RLS notes:
--   * Anyone with the public anon key can INSERT unlimited rows with arbitrary
--     scores (0–100) and made-up codes — the checks cannot verify a run
--     actually happened. That is inherent to a keyless client; real mitigation
--     (captcha / edge-function rate limits / server-side validation) is out of
--     proportion for a classroom-scale game (~100 players).
--   * Impersonation: knowing someone's 4-char code (≈1 in 10⁴ blind guess at
--     N = 100 active players, see docs/continue-code-design.md) lets an abuser
--     ADD a higher fake score under that identity. They can NEVER lower or
--     erase the real score (append-only) — but the board's best-per-code view
--     would show the fake one. Accepted at this scale; revisit if abuse appears.
--   * Names are client-moderated only (length DB-enforced); short offensive
--     names are possible. No personal data is collected, so exposure is bounded.
--   * Cleanup of spam rows is a dashboard/service_role operation, same as saves.
-- ---------------------------------------------------------------------------
