-- BenchBake M06 groundwork: saves table for continue-code save/resume.
-- Design: docs/continue-code-design.md · Owner setup: docs/supabase-setup.md
--
-- Owner-accepted tradeoff: the client is anonymous (no accounts) and the only
-- protection for a save is the unguessability of its 4-character code
-- (20 bits, see docs/continue-code-design.md). No personal data is stored
-- beyond the code and the game state itself.

create table public.saves (
  code        text        primary key
              check (code ~ '^[0-9A-HJKMNP-TV-Z]{4}$'),
  save        jsonb       not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.saves is
  'BenchBake save/resume: one row per continue code. `code` is the canonical 4-char code WITHOUT the display-only "BAKE-" prefix. `save` is the full serializable game state (deterministic sim inputs included). Last-write-wins: clients upsert the whole save.';

comment on column public.saves.code is
  'Canonical continue code, 4 chars, Crockford-Base32 minus I/L/O/U (uppercase, no dashes).';

-- Keep updated_at honest for last-write-wins debugging, no client trust needed.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger saves_touch_updated_at
  before update on public.saves
  for each row execute function public.touch_updated_at();

-- Minimal RLS for anonymous client access. The anon key ships in the client
-- bundle (free tier, classroom scale); unguessable codes are the protection.
-- The game needs: create a save, read it back by code, overwrite it (LWW).
-- No delete policy: saves persist; cleanup is a dashboard-only operation.
alter table public.saves enable row level security;

create policy "saves: anon insert" on public.saves
  for insert to anon
  with check (true);

create policy "saves: anon select" on public.saves
  for select to anon
  using (true);

create policy "saves: anon update" on public.saves
  for update to anon
  using (true)
  with check (true);

-- Table-level privileges for the anon role. RLS policies alone do NOT grant
-- access: a table created through the SQL editor has no default grants for
-- anon, and PostgREST then answers 401 "permission denied for table saves"
-- even with a valid policy (this was the live deployment's 401 at M15 — the
-- migration had run, the grants did not exist). Grants are idempotent.
grant usage on schema public to anon;
grant insert, select, update on public.saves to anon;
