-- ============================================================================
-- KORI PREMIER LEAGUE - SEASON 2 (2026)
-- Migration 003: Row Level Security (RLS), Realtime, and Storage Buckets
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_statistics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_statistics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PUBLIC READ POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Public read seasons" ON public.seasons;
CREATE POLICY "Public read seasons" ON public.seasons FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read tournament_settings" ON public.tournament_settings;
CREATE POLICY "Public read tournament_settings" ON public.tournament_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read teams" ON public.teams;
CREATE POLICY "Public read teams" ON public.teams FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read players" ON public.players;
CREATE POLICY "Public read players" ON public.players FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read player_statistics" ON public.player_statistics;
CREATE POLICY "Public read player_statistics" ON public.player_statistics FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read matches" ON public.matches;
CREATE POLICY "Public read matches" ON public.matches FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read match_events" ON public.match_events;
CREATE POLICY "Public read match_events" ON public.match_events FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read team_statistics" ON public.team_statistics;
CREATE POLICY "Public read team_statistics" ON public.team_statistics FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read gallery_albums" ON public.gallery_albums;
CREATE POLICY "Public read gallery_albums" ON public.gallery_albums FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read gallery_images" ON public.gallery_images;
CREATE POLICY "Public read gallery_images" ON public.gallery_images FOR SELECT USING (true);

-- ============================================================================
-- ADMIN WRITE POLICIES (restricted via public.is_admin())
-- ============================================================================
DROP POLICY IF EXISTS "Admin all seasons" ON public.seasons;
CREATE POLICY "Admin all seasons" ON public.seasons FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin all tournament_settings" ON public.tournament_settings;
CREATE POLICY "Admin all tournament_settings" ON public.tournament_settings FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin all teams" ON public.teams;
CREATE POLICY "Admin all teams" ON public.teams FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin all players" ON public.players;
CREATE POLICY "Admin all players" ON public.players FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin all player_statistics" ON public.player_statistics;
CREATE POLICY "Admin all player_statistics" ON public.player_statistics FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin all matches" ON public.matches;
CREATE POLICY "Admin all matches" ON public.matches FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin all match_events" ON public.match_events;
CREATE POLICY "Admin all match_events" ON public.match_events FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin all team_statistics" ON public.team_statistics;
CREATE POLICY "Admin all team_statistics" ON public.team_statistics FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin all gallery_albums" ON public.gallery_albums;
CREATE POLICY "Admin all gallery_albums" ON public.gallery_albums FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin all gallery_images" ON public.gallery_images;
CREATE POLICY "Admin all gallery_images" ON public.gallery_images FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Admin users: active admins can read admin list; unassigned email can read own pending row
DROP POLICY IF EXISTS "Admin read admin_users" ON public.admin_users;
CREATE POLICY "Admin read admin_users" ON public.admin_users FOR SELECT
  USING (
    public.is_admin()
    OR auth.uid() = user_id
    OR (
      user_id IS NULL
      AND lower(COALESCE(auth.jwt() ->> 'email', '')) = lower(email)
    )
  );

DROP POLICY IF EXISTS "Admin write admin_users" ON public.admin_users;
CREATE POLICY "Admin write admin_users" ON public.admin_users FOR ALL
  USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Restrict SECURITY DEFINER RPC execution to authenticated users (functions also enforce is_admin())
REVOKE EXECUTE ON FUNCTION public.recalculate_season_standings(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recalculate_season_standings(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.save_match_result(UUID, INTEGER, INTEGER, TEXT, BOOLEAN, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_match_result(UUID, INTEGER, INTEGER, TEXT, BOOLEAN, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.set_current_season(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_current_season(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.claim_admin_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_admin_profile() TO authenticated;

-- Audit logs: only admins can read or write
DROP POLICY IF EXISTS "Admin read audit_logs" ON public.audit_logs;
CREATE POLICY "Admin read audit_logs" ON public.audit_logs FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admin write audit_logs" ON public.audit_logs;
CREATE POLICY "Admin write audit_logs" ON public.audit_logs FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ============================================================================
-- SUPABASE REALTIME PUBLICATION
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.matches;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.match_events;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.team_statistics;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.player_statistics;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;

-- ============================================================================
-- SUPABASE STORAGE BUCKETS & POLICIES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('team-logos', 'team-logos', true),
  ('player-photos', 'player-photos', true),
  ('gallery', 'gallery', true),
  ('tournament-assets', 'tournament-assets', true)
ON CONFLICT (id) DO NOTHING;

-- Public read access for all KPL buckets
DROP POLICY IF EXISTS "Public read KPL media" ON storage.objects;
CREATE POLICY "Public read KPL media" ON storage.objects
  FOR SELECT USING (bucket_id IN ('team-logos', 'player-photos', 'gallery', 'tournament-assets'));

-- Admin upload/update/delete access for all KPL buckets
DROP POLICY IF EXISTS "Admin upload KPL media" ON storage.objects;
CREATE POLICY "Admin upload KPL media" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id IN ('team-logos', 'player-photos', 'gallery', 'tournament-assets')
    AND public.is_admin()
  );

DROP POLICY IF EXISTS "Admin update KPL media" ON storage.objects;
CREATE POLICY "Admin update KPL media" ON storage.objects
  FOR UPDATE USING (
    bucket_id IN ('team-logos', 'player-photos', 'gallery', 'tournament-assets')
    AND public.is_admin()
  );

DROP POLICY IF EXISTS "Admin delete KPL media" ON storage.objects;
CREATE POLICY "Admin delete KPL media" ON storage.objects
  FOR DELETE USING (
    bucket_id IN ('team-logos', 'player-photos', 'gallery', 'tournament-assets')
    AND public.is_admin()
  );
