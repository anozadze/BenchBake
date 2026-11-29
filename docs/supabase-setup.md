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

That's it. The M06 session takes it from here.
