-- BenchBake M15: classroom live mode — room events + the teacher's live view.
-- Contract: docs/roadmap/M15-classroom-live-mode.md · Owner setup: docs/supabase-setup.md
-- Pattern: greenhouse benchmark (AndySAnker/self-driving-greenhouse src/js/4_board.js),
-- mirrored on the existing Supabase backend in the M07 style (append-only inserts,
-- view-based reads, offline-tolerant client).
--
-- Model: a player device with ?room=<name> in its link posts RARE progress events
-- (one per round start, one per finished campaign — a classroom shares one internet
-- address). The teacher's board (/#board) reads the `room_live` view below: the
-- newest event per player, where a FINISH always beats a still-playing progress
-- row. Append-only like `scores`: deliberately NO anon UPDATE/DELETE.
--
-- Owner-accepted tradeoff (honest limits at the bottom): a room NAME is shared
-- knowledge by design — anyone with the link can read the room's board and INSERT
-- noise rows into it. This is the greenhouse's own model ("Anyone who knows the
-- class name can see or add results, so use a name that is hard to guess").

create table public.room_events (
  id            bigint generated always as identity primary key,
  room          text        not null
                check (room ~ '^[a-z0-9_-]{1,40}$'),
  player_code   text        not null
                check (player_code ~ '^[0-9A-HJKMNP-TV-Z]{4}$'),
  player_name   text
                check (player_name is null or char_length(player_name) between 2 and 20),
  kind          text        not null check (kind in ('progress', 'finished')),
  round_index   int         check (round_index between 0 and 9),
  round_label   text        check (round_label is null or char_length(round_label) <= 40),
  final_score   int         check (final_score is null or final_score between 0 and 100),
  rounds_won    int         check (rounds_won is null or rounds_won between 0 and 3),
  rounds_lost   int         check (rounds_lost is null or rounds_lost between 0 and 3),
  duration_seconds int      check (duration_seconds is null or duration_seconds between 0 and 600),
  certification boolean     not null default false,
  source        text        not null default 'player' check (source in ('player', 'manual')),
  created_at    timestamptz not null default now()
);

comment on table public.room_events is
  'BenchBake classroom live mode (M15): rare progress events from player devices in a room (?room=<name> in the link). kind=''progress'' = "playing · <round>" at a round''s kitchen start; kind=''finished'' = one event per finished campaign (score + certification, the M09 grand-final repost appends a second one with the stamp). source=''manual'' = a result code the TEACHER typed on the board (the offline fallback: the code carries the result, decoded client-side). APPEND-ONLY (no anon UPDATE/DELETE), exactly like scores.';

comment on column public.room_events.room is
  'Sanitized room name from the link: lowercase [a-z0-9_-], 1–40 chars (greenhouse ?class= pattern). Shared knowledge by design — it must be typeable/shareable, so it is NOT a secret.';
comment on column public.room_events.player_code is
  'Canonical 4-char continue code of the posting campaign = the player identity on the board (same identity language as the global scoreboard).';
comment on column public.room_events.player_name is
  'Optional decided board name (M07 rules, 2–20 chars); null renders as "Anonymous baker". Progress events usually carry null (the name is decided at campaign end).';
comment on column public.room_events.kind is
  '''progress'' = still playing (round_index/round_label set, scores null); ''finished'' = campaign done (score/rounds/duration set, round fields null).';
comment on column public.room_events.source is
  '''player'' = posted by the playing device; ''manual'' = decoded from a result code typed on the teacher''s board (offline fallback).';

-- Board query: newest events for one room.
create index room_events_room_recent_idx on public.room_events (room, created_at desc);

-- The teacher's live board: the newest event per player in the room, with a
-- FINISH always beating a progress row for the same player (the greenhouse's
-- "never let a late progress update replace a final result") — so a late
-- progress post can never demote a finished result. security_invoker so the
-- view inherits the table's RLS (anon SELECT) instead of bypassing it.
create view public.room_live
  with (security_invoker = on) as
  select distinct on (room, player_code)
    id, room, player_code, player_name, kind, round_index, round_label,
    final_score, rounds_won, rounds_lost, duration_seconds,
    certification, source, created_at
  from public.room_events
  order by
    room,
    player_code,
    (kind = 'finished') desc, -- finished rows first per player...
    created_at desc,          -- ...then the newest one
    id desc;

-- Minimal RLS: anon INSERT (constrained by the table checks above) + SELECT
-- (the board is public read by design — the room link is the permission).
-- Deliberately NO UPDATE/DELETE policies for anon.
alter table public.room_events enable row level security;

create policy "room_events: anon insert" on public.room_events
  for insert to anon
  with check (true);

create policy "room_events: anon select" on public.room_events
  for select to anon
  using (true);

-- Table-level privileges for the anon role (see 20261129_saves.sql for why
-- these are required — policies alone yield 401 "permission denied").
-- Append-only by design: NO update/delete grant.
grant usage on schema public to anon;
grant insert, select on public.room_events to anon;
grant select on public.room_live to anon;                 -- security_invoker view
grant usage, select on all sequences in schema public to anon;

-- ---------------------------------------------------------------------------
-- HONEST LIMITS (mirroring the M06/M07 groundwork RLS notes):
--   * A room name is deliberately LOW-entropy shared knowledge (teachers type
--     it, share it, say it aloud) — unlike the 20-bit continue code. Anyone
--     with the anon key who guesses or knows "monday" can READ that room's
--     whole board and INSERT rows into it (fake players, fake scores 0–100).
--     The greenhouse accepts exactly this ("use a name that is hard to
--     guess"); the teacher should pick a name that is not obvious, and the
--     board's "Clear this screen" hides noise locally. Append-only means
--     abuse can only ADD rows, never edit or erase real ones.
--   * No rate limits / captcha / server-side validation — same reasoning as
--     M07: disproportionate at classroom scale (~100 devices). Revisit only
--     if abuse appears (edge-function rate limiter in front of inserts).
--   * "Clear this screen" is CLIENT-LOCAL by design: the teacher's hide must
--     not be a public DELETE (that would hand erasure to anyone with the key).
--     Server-side cleanup of noise is a dashboard/service_role operation.
--   * Progress events carry no personal data: room name, continue code,
--     optional board name, round label, scores.
-- ---------------------------------------------------------------------------
