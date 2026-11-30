# Supabase setup — owner walkthrough (M06 groundwork)

One-time setup, ~10 minutes, free tier. This creates the cloud save backend for the continue-code feature. After this, the M06 session implements the client side (see [continue-code-design.md](continue-code-design.md)).

## 1. Create the Supabase project

1. Go to <https://supabase.com> and sign up / log in (GitHub login works).
2. Click **New project**.
   - **Name:** `benchbake`
   - **Database password:** let it generate one, store it somewhere safe (you won't need it for this feature).
   - **Region:** pick the one closest to your players (for a classroom, that's you).
   - **Plan:** Free.
3. Wait ~2 minutes for provisioning.

## 2. Run the migration

1. In the project sidebar, open **SQL Editor** → **New query**.
2. Open [supabase/migrations/20261129_saves.sql](../supabase/migrations/20261129_saves.sql) in this repo, copy **the whole file**, paste it into the editor.
3. Click **Run**. You should see "Success. No rows returned".
4. Verify: **Table Editor** → the `saves` table exists with columns `code`, `save`, `created_at`, `updated_at`. You're done — the RLS policies are already in the file.

## 2b. Run the scoreboard migration too

The global scoreboard (M07) needs a second table in the same project:

1. Back in **SQL Editor** → **New query**.
2. Open [supabase/migrations/20261129_scores.sql](../supabase/migrations/20261129_scores.sql) in this repo, copy **the whole file**, paste, **Run** → "Success. No rows returned".
3. Verify: **Table Editor** → the `scores` table exists (and a `scoreboard` view). That's all — RLS policies are in the file.

## 2c. Run the classroom (rooms) migration

Classroom live mode (M15) needs one more table in the same project:

1. Back in **SQL Editor** → **New query**.
2. Open [supabase/migrations/20261130_rooms.sql](../supabase/migrations/20261130_rooms.sql) in this repo, copy **the whole file**, paste, **Run** → "Success. No rows returned".
3. Verify: **Table Editor** → the `room_events` table exists (and a `room_live` view). RLS policies are in the file.

How it works (no extra keys, no new project):

- Give your class a **room link**: the game's URL plus `?room=<name>` — for example
  `https://anozadze.github.io/BenchBake/?room=monday8am`. Names may use lowercase
  letters, digits, `-` and `_` (max 40 chars). Pick a name that is **not easy to
  guess** — anyone who knows the room name can see that room's board and add rows
  to it (same tradeoff as the scoreboard, see the honest-limits notes in the
  migration file).
- Students open the room link and just play. Their devices post **rare** progress
  events (round starts, finished campaigns) — a classroom shares one internet
  address, so posts stay minimal by design.
- **Teacher screen:** open the same link with `#board` at the end —
  `https://anozadze.github.io/BenchBake/?room=monday8am#board`. It refreshes
  about every 10 seconds and shows who is playing at which round plus finished
  results (score + certification), newest first.
- **Offline fallback:** if a student's device couldn't reach the board, their
  finish screen shows a **result code** (`BAKE-XXXXX-XXXXX`) that holds the whole
  result. Type it under "Add a result code" on the board — it decodes right in
  the browser, no network needed.
- **Clear this screen** hides the rows on that one screen only — nothing is
  deleted from the database (clean-up of noise rows is a dashboard job, as with
  saves/scores).

Sanity check (optional), same style as above:

```sql
insert into public.room_events (room, player_code, kind, round_index, round_label)
  values ('testroom', 'TEST', 'progress', 0, 'Qualifier 1');
select * from public.room_live where room = 'testroom';
delete from public.room_events where room = 'testroom';
```

## 3. Copy the two keys into `.env`

1. In the sidebar: **Project Settings** (gear) → **API**.
2. Copy these two values:
   - **Project URL** — looks like `https://abcd1234.supabase.co`
   - **anon public key** — the long key labeled `anon` / `public` (NOT the `service_role` key — that one must never go into the game).
3. In the repo root (next to `package.json`), create a file named exactly `.env` with these two lines (paste your own values):

   ```
   VITE_SUPABASE_URL=https://abcd1234.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...your-anon-key...
   ```

Notes:

- The variable names must start with `VITE_` — Vite only exposes those to the game.
- **Restart the dev server** after creating/changing `.env`; Vite reads it only at startup.
- `.env` is git-ignored (added in this groundwork); it stays on your machine.
- The anon key ships inside the public game bundle — that is by design and accepted (see the RLS tradeoff in `DECISIONS.md`). Never put the `service_role` key in `.env` or anywhere client-side.

## 4. Sanity-check (optional)

In Supabase **SQL Editor**, run:

```sql
insert into public.saves (code, save) values ('TEST', '{"check": true}');
select * from public.saves;
delete from public.saves where code = 'TEST';
```

If all three succeed, the table and policies work. (The `code` check constraint only allows 4 chars from the code alphabet — `TEST` is valid.)

For the scoreboard table (section 2b), the same smoke test works with a valid score:

```sql
insert into public.scores (code, name, final_score, rounds_won, rounds_lost, duration_seconds)
  values ('TEST', 'Test Baker', 88, 3, 0, 240);
select * from public.scoreboard;   -- the best-per-code board view
delete from public.scores where code = 'TEST';
```

That's it. The M06 session takes it from here.
