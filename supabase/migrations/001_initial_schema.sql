-- ============================================================================
-- KORI PREMIER LEAGUE - SEASON 2 (2026)
-- Migration 001: Core Relational Schema
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. SEASONS
CREATE TABLE IF NOT EXISTS public.seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  year INTEGER NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('upcoming', 'active', 'completed', 'archived')),
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure only one season can be marked is_current at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_seasons_single_current
  ON public.seasons (is_current)
  WHERE is_current = true;

-- 2. TOURNAMENT SETTINGS (per season)
CREATE TABLE IF NOT EXISTS public.tournament_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL UNIQUE REFERENCES public.seasons(id) ON DELETE RESTRICT,
  tournament_title TEXT NOT NULL DEFAULT 'KORI PREMIER LEAGUE',
  season_name TEXT NOT NULL DEFAULT 'SEASON 2',
  year INTEGER NOT NULL DEFAULT 2026,
  logo_url TEXT,
  banner_url TEXT,
  win_points INTEGER NOT NULL DEFAULT 3,
  draw_points INTEGER NOT NULL DEFAULT 1,
  loss_points INTEGER NOT NULL DEFAULT 0,
  qualifying_spots INTEGER NOT NULL DEFAULT 2,
  tie_break_order TEXT[] NOT NULL DEFAULT ARRAY['points', 'goal_difference', 'goals_for', 'head_to_head'],
  match_duration_minutes INTEGER NOT NULL DEFAULT 90,
  default_venue TEXT NOT NULL DEFAULT 'Kori Stadium',
  prevent_duplicate_jersey BOOLEAN NOT NULL DEFAULT true,
  description TEXT NOT NULL DEFAULT 'Official tournament portal for Kori Premier League — Season 2 (2026).',
  rules_text TEXT NOT NULL DEFAULT 'Standard FIFA Laws of the Game apply. Win = 3 points, Draw = 1 point, Loss = 0 points.',
  format_text TEXT NOT NULL DEFAULT 'Five-team league competition with standings determined by points, goal difference, and goals scored.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. TEAMS (scoped to season)
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  slug TEXT NOT NULL,
  logo_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#B7F34A',
  manager_name TEXT,
  captain_name TEXT,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (season_id, name),
  UNIQUE (season_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_teams_season_id ON public.teams(season_id);

-- 4. PLAYERS (scoped to season and team)
CREATE TABLE IF NOT EXISTS public.players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE RESTRICT,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  full_name TEXT NOT NULL,
  jersey_number INTEGER CHECK (jersey_number IS NULL OR (jersey_number >= 1 AND jersey_number <= 99)),
  position TEXT NOT NULL DEFAULT 'MID' CHECK (position IN ('GK', 'DEF', 'MID', 'FWD')),
  photo_url TEXT,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_players_season_id ON public.players(season_id);
CREATE INDEX IF NOT EXISTS idx_players_team_id ON public.players(team_id);

-- 5. PLAYER STATISTICS (normalized per player per season)
CREATE TABLE IF NOT EXISTS public.player_statistics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE RESTRICT,
  player_id UUID NOT NULL UNIQUE REFERENCES public.players(id) ON DELETE RESTRICT,
  manual_appearances INTEGER NOT NULL DEFAULT 0 CHECK (manual_appearances >= 0),
  manual_goals INTEGER NOT NULL DEFAULT 0 CHECK (manual_goals >= 0),
  manual_assists INTEGER NOT NULL DEFAULT 0 CHECK (manual_assists >= 0),
  manual_yellow_cards INTEGER NOT NULL DEFAULT 0 CHECK (manual_yellow_cards >= 0),
  manual_red_cards INTEGER NOT NULL DEFAULT 0 CHECK (manual_red_cards >= 0),
  event_goals INTEGER NOT NULL DEFAULT 0 CHECK (event_goals >= 0),
  event_assists INTEGER NOT NULL DEFAULT 0 CHECK (event_assists >= 0),
  event_yellow_cards INTEGER NOT NULL DEFAULT 0 CHECK (event_yellow_cards >= 0),
  event_red_cards INTEGER NOT NULL DEFAULT 0 CHECK (event_red_cards >= 0),
  appearances INTEGER GENERATED ALWAYS AS (manual_appearances) STORED,
  goals INTEGER GENERATED ALWAYS AS (manual_goals + event_goals) STORED,
  assists INTEGER GENERATED ALWAYS AS (manual_assists + event_assists) STORED,
  yellow_cards INTEGER GENERATED ALWAYS AS (manual_yellow_cards + event_yellow_cards) STORED,
  red_cards INTEGER GENERATED ALWAYS AS (manual_red_cards + event_red_cards) STORED,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_player_stats_season_id ON public.player_statistics(season_id);

-- 6. MATCHES
CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE RESTRICT,
  match_number INTEGER,
  home_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  away_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  match_date DATE NOT NULL,
  kickoff_time TIME NOT NULL,
  venue TEXT NOT NULL DEFAULT 'Kori Stadium',
  status TEXT NOT NULL DEFAULT 'Upcoming' CHECK (
    status IN ('Upcoming', 'Live', 'Half Time', 'Full Time', 'Postponed', 'Cancelled')
  ),
  home_score INTEGER NOT NULL DEFAULT 0 CHECK (home_score >= 0),
  away_score INTEGER NOT NULL DEFAULT 0 CHECK (away_score >= 0),
  match_minute INTEGER NOT NULL DEFAULT 0 CHECK (match_minute >= 0),
  is_clock_running BOOLEAN NOT NULL DEFAULT false,
  clock_started_at TIMESTAMPTZ,
  is_result_confirmed BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_matches_distinct_teams CHECK (home_team_id <> away_team_id)
);

CREATE INDEX IF NOT EXISTS idx_matches_season_date ON public.matches(season_id, match_date, kickoff_time);
CREATE INDEX IF NOT EXISTS idx_matches_status ON public.matches(status);

-- Completed or confirmed results must be archived, not physically deleted.
CREATE OR REPLACE FUNCTION public.prevent_completed_match_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.is_result_confirmed OR OLD.status = 'Full Time' THEN
    RAISE EXCEPTION 'Completed or confirmed matches cannot be deleted; archive the match instead.';
  END IF;

  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_prevent_completed_match_deletion
  BEFORE DELETE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.prevent_completed_match_deletion();

-- 7. MATCH EVENTS
CREATE TABLE IF NOT EXISTS public.match_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE RESTRICT,
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE RESTRICT,
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  player_id UUID REFERENCES public.players(id) ON DELETE RESTRICT,
  secondary_player_id UUID REFERENCES public.players(id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('Goal', 'Own Goal', 'Yellow Card', 'Red Card', 'Substitution')
  ),
  match_minute INTEGER NOT NULL DEFAULT 0 CHECK (match_minute >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_match_events_match_id ON public.match_events(match_id, match_minute, created_at);
CREATE INDEX IF NOT EXISTS idx_match_events_season_id ON public.match_events(season_id);

-- 8. TEAM STATISTICS / STANDINGS (server-computed cache table updated transactionally)
CREATE TABLE IF NOT EXISTS public.team_statistics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE RESTRICT,
  team_id UUID NOT NULL UNIQUE REFERENCES public.teams(id) ON DELETE RESTRICT,
  played INTEGER NOT NULL DEFAULT 0,
  won INTEGER NOT NULL DEFAULT 0,
  drawn INTEGER NOT NULL DEFAULT 0,
  lost INTEGER NOT NULL DEFAULT 0,
  goals_for INTEGER NOT NULL DEFAULT 0,
  goals_against INTEGER NOT NULL DEFAULT 0,
  goal_difference INTEGER NOT NULL DEFAULT 0,
  yellow_cards INTEGER NOT NULL DEFAULT 0,
  red_cards INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 1,
  form TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_statistics_season_pos ON public.team_statistics(season_id, position);

-- 9. GALLERY ALBUMS
CREATE TABLE IF NOT EXISTS public.gallery_albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('match', 'team', 'general')),
  match_id UUID REFERENCES public.matches(id) ON DELETE SET NULL,
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  cover_image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gallery_albums_season ON public.gallery_albums(season_id, created_at DESC);

-- 10. GALLERY IMAGES
CREATE TABLE IF NOT EXISTS public.gallery_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE RESTRICT,
  album_id UUID NOT NULL REFERENCES public.gallery_albums(id) ON DELETE RESTRICT,
  image_url TEXT NOT NULL,
  storage_path TEXT,
  caption TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gallery_images_album ON public.gallery_images(album_id, sort_order, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gallery_images_season ON public.gallery_images(season_id, created_at DESC);

-- 11. ADMIN USERS
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin', 'match_operator')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. AUDIT LOGS (for activity feed + safe Undo/Redo)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id UUID REFERENCES public.seasons(id) ON DELETE SET NULL,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  previous_data JSONB,
  new_data JSONB,
  is_undoable BOOLEAN NOT NULL DEFAULT true,
  undone_at TIMESTAMPTZ,
  redone_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_season_id ON public.audit_logs(season_id, created_at DESC);
