# Kori Premier League – Season 2 (2026) — Supabase & Vercel Setup Guide

Follow these steps to connect the live database, authentication, realtime scoreboard, and media storage.

---

## 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Once ready, go to **Project Settings → API** and copy:
   - **Project URL** (`VITE_SUPABASE_URL`)
   - **anon / public key** (`VITE_SUPABASE_ANON_KEY`)
3. Never expose the `service_role` key in frontend code or `.env` files prefixed with `VITE_`.

---

## 2. Configure Environment Variables

Create a `.env` file in the project root (copy `.env.example`):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

---

## 3. Run Database Migrations

Open **Supabase Dashboard → SQL Editor** and execute migrations 001–003 in order:

1. `supabase/migrations/001_initial_schema.sql` — Creates all 12 relational tables (`seasons`, `tournament_settings`, `teams`, `players`, `player_statistics`, `matches`, `match_events`, `team_statistics`, `gallery_albums`, `gallery_images`, `admin_users`, `audit_logs`). Required tournament-history relationships use `ON DELETE RESTRICT`; nullable gallery, admin-identity, and audit references use `ON DELETE SET NULL`. Seasons, teams, players, and matches have `archived_at` fields, and confirmed/completed matches cannot be physically deleted.
2. `supabase/migrations/002_functions_and_seed.sql` — Creates triggers and transactional PostgreSQL functions, and seeds **Season 2 (2026)** with the 5 confirmed teams (`LARCO FC`, `ZAYRON FC`, `PHOENIX FC`, `VORTEX FC`, `EL PASO FC`). It does not seed Season 1, players, scores, or results.
3. `supabase/migrations/003_rls_and_storage.sql` — Enables Row Level Security (RLS), configures `supabase_realtime` publication, and creates public Storage buckets (`team-logos`, `player-photos`, `gallery`, `tournament-assets`) with admin-only write policies.

---

## 4. Configure the Server-Side Admin PIN Gate

The admin dashboard at `/admin` requires both a valid Supabase Auth session and a server-verified PIN. The PIN is never stored in frontend code. `004_admin_pin_access.sql` adds only access-control tables and updates the admin authorization helpers; it does not modify tournament data.

1. Apply `supabase/migrations/004_admin_pin_access.sql` after migrations 001–003. Apply `supabase/migrations/005_fixture_archive_delete_safety.sql` after 004 to preserve completed results, restrict deletion of fixtures with dependent records, and limit fixture restores to Super Admins. Migration 006 adds a narrowly scoped, admin-only operation for permanently removing the selected Season 2 test result and recalculating statistics atomically.
2. Set `ADMIN_PIN` and `ADMIN_EMAIL` as Supabase Edge Function secrets in the Supabase Dashboard under **Edge Functions → Secrets**. Set them to the PIN and active, bound admin account configured for this installation. Never prefix either value with `VITE_` or put them in frontend configuration.
3. Deploy the `admin-pin` Edge Function. Its Supabase JWT gateway check is disabled because PIN entry starts without a session; the function verifies the PIN, issues a standard Supabase Auth session for the configured admin, and only then marks that session as PIN-verified. RLS continues to require the verified session.

The PIN gate allows five failed attempts per source IP in a 15-minute window, then locks further attempts for 15 minutes. Successful verification is bound to the Supabase Auth session and expires after 30 minutes.

---

## 5. Create Your First Administrator Account

1. In **Supabase Dashboard → Authentication → Users**, click **Add user → Create new user** with your admin email and password (enable **Auto Confirm User**).
2. In **SQL Editor**, register that user in `public.admin_users`:

```sql
INSERT INTO public.admin_users (user_id, email, full_name, role, is_active)
SELECT id, email, 'League Administrator', 'super_admin', true
FROM auth.users
WHERE email = 'your-admin-email@example.com'
ON CONFLICT (email) DO UPDATE
SET user_id = EXCLUDED.user_id, is_active = true, role = 'super_admin';
```

3. Configure `ADMIN_EMAIL` to this active admin account as an Edge Function secret, then visit `/admin` and unlock the dashboard with the server-configured PIN.

---

## 6. Deploy to Vercel

1. Push your repository to GitHub / GitLab / Bitbucket.
2. Import the project in **Vercel**.
3. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Project Settings.
4. `vercel.json` is already configured with SPA rewrites so `/admin`, `/teams/:id`, `/matches/:id`, and all client routes work seamlessly.
