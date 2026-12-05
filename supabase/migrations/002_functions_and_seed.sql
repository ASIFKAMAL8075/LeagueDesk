-- ============================================================================
-- KORI PREMIER LEAGUE - SEASON 2 (2026)
-- Migration 002: Triggers, Server-Side Standings & Stats Functions, Seed
-- ============================================================================

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_seasons_updated ON public.seasons;
CREATE TRIGGER trg_seasons_updated BEFORE UPDATE ON public.seasons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_settings_updated ON public.tournament_settings;
CREATE TRIGGER trg_settings_updated BEFORE UPDATE ON public.tournament_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_teams_updated ON public.teams;
CREATE TRIGGER trg_teams_updated BEFORE UPDATE ON public.teams
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_players_updated ON public.players;
CREATE TRIGGER trg_players_updated BEFORE UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_matches_updated ON public.matches;
CREATE TRIGGER trg_matches_updated BEFORE UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_gallery_albums_updated ON public.gallery_albums;
CREATE TRIGGER trg_gallery_albums_updated BEFORE UPDATE ON public.gallery_albums
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_admin_users_updated ON public.admin_users;
CREATE TRIGGER trg_admin_users_updated BEFORE UPDATE ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enforce optional duplicate jersey check per team based on tournament_settings
CREATE OR REPLACE FUNCTION public.check_player_jersey_number()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_prevent BOOLEAN := true;
  v_exists BOOLEAN := false;
BEGIN
  IF NEW.jersey_number IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(prevent_duplicate_jersey, true)
    INTO v_prevent
    FROM public.tournament_settings
    WHERE season_id = NEW.season_id;

  IF v_prevent THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.players p
      WHERE p.team_id = NEW.team_id
        AND p.jersey_number = NEW.jersey_number
        AND p.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    ) INTO v_exists;

    IF v_exists THEN
      RAISE EXCEPTION 'Jersey number % is already assigned to another player in this team.', NEW.jersey_number
        USING ERRCODE = '23505';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_player_jersey ON public.players;
CREATE TRIGGER trg_check_player_jersey
  BEFORE INSERT OR UPDATE ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.check_player_jersey_number();

-- Auto-create player_statistics row on player insert
CREATE OR REPLACE FUNCTION public.ensure_player_statistics_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.player_statistics (season_id, player_id)
  VALUES (NEW.season_id, NEW.id)
  ON CONFLICT (player_id) DO UPDATE SET season_id = EXCLUDED.season_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ensure_player_stats ON public.players;
CREATE TRIGGER trg_ensure_player_stats
  AFTER INSERT ON public.players
  FOR EACH ROW EXECUTE FUNCTION public.ensure_player_statistics_row();

-- Auto-create team_statistics row on team insert
CREATE OR REPLACE FUNCTION public.ensure_team_statistics_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.team_statistics (season_id, team_id)
  VALUES (NEW.season_id, NEW.id)
  ON CONFLICT (team_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ensure_team_stats ON public.teams;
CREATE TRIGGER trg_ensure_team_stats
  AFTER INSERT ON public.teams
  FOR EACH ROW EXECUTE FUNCTION public.ensure_team_statistics_row();

-- Helper: Check if current authenticated user is an active admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.is_active = true
      AND (
        au.user_id = auth.uid()
        OR (
          au.user_id IS NULL
          AND lower(COALESCE(auth.jwt() ->> 'email', '')) = lower(au.email)
        )
      )
  );
$$;

-- Helper: Check if current authenticated user is an active super_admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.is_active = true
      AND au.role = 'super_admin'
      AND (
        au.user_id = auth.uid()
        OR (
          au.user_id IS NULL
          AND lower(COALESCE(auth.jwt() ->> 'email', '')) = lower(au.email)
        )
      )
  );
$$;

-- RPC: Bind auth.uid() to a pre-seeded admin_users row on first sign-in
CREATE OR REPLACE FUNCTION public.claim_admin_profile()
RETURNS public.admin_users
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT;
  v_admin public.admin_users;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_admin
  FROM public.admin_users
  WHERE user_id = auth.uid() AND is_active = true
  LIMIT 1;

  IF FOUND THEN
    RETURN v_admin;
  END IF;

  v_email := lower(COALESCE(auth.jwt() ->> 'email', ''));
  IF v_email = '' THEN
    RETURN NULL;
  END IF;

  UPDATE public.admin_users
  SET user_id = auth.uid(), updated_at = now()
  WHERE user_id IS NULL
    AND is_active = true
    AND lower(email) = v_email
  RETURNING * INTO v_admin;

  RETURN v_admin;
END;
$$;

-- RPC: Atomically switch the current season
CREATE OR REPLACE FUNCTION public.set_current_season(p_season_id UUID)
RETURNS public.seasons
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_season public.seasons;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin privileges required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.seasons WHERE id = p_season_id) THEN
    RAISE EXCEPTION 'Season not found';
  END IF;

  UPDATE public.seasons SET is_current = false WHERE is_current = true AND id <> p_season_id;

  UPDATE public.seasons
  SET is_current = true, status = 'active', updated_at = now()
  WHERE id = p_season_id
  RETURNING * INTO v_season;

  RETURN v_season;
END;
$$;

-- ============================================================================
-- SERVER-SIDE RECALCULATION: Standings + Player Event Stats (Transactional)
-- Prevents double-counting completely by recomputing from confirmed matches.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.recalculate_season_standings(p_season_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_win_pts INTEGER := 3;
  v_draw_pts INTEGER := 1;
  v_loss_pts INTEGER := 0;
  v_tie_order TEXT[] := ARRAY['points', 'goal_difference', 'goals_for', 'head_to_head'];
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin') AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin privileges required';
  END IF;
  SELECT
    COALESCE(win_points, 3),
    COALESCE(draw_points, 1),
    COALESCE(loss_points, 0),
    COALESCE(tie_break_order, ARRAY['points', 'goal_difference', 'goals_for', 'head_to_head'])
  INTO v_win_pts, v_draw_pts, v_loss_pts, v_tie_order
  FROM public.tournament_settings
  WHERE season_id = p_season_id;

  -- Ensure every team in the season has a row in team_statistics
  INSERT INTO public.team_statistics (season_id, team_id)
  SELECT t.season_id, t.id
  FROM public.teams t
  WHERE t.season_id = p_season_id
  ON CONFLICT (team_id) DO NOTHING;

  -- Recompute team stats from confirmed Full Time matches & match_events
  WITH completed_matches AS (
    SELECT m.*
    FROM public.matches m
    WHERE m.season_id = p_season_id
      AND m.status = 'Full Time'
      AND m.is_result_confirmed = true
  ),
  team_match_rows AS (
    SELECT
      cm.home_team_id AS team_id,
      cm.match_date,
      cm.kickoff_time,
      cm.home_score AS gf,
      cm.away_score AS ga,
      CASE
        WHEN cm.home_score > cm.away_score THEN 'W'
        WHEN cm.home_score = cm.away_score THEN 'D'
        ELSE 'L'
      END AS res
    FROM completed_matches cm
    UNION ALL
    SELECT
      cm.away_team_id AS team_id,
      cm.match_date,
      cm.kickoff_time,
      cm.away_score AS gf,
      cm.home_score AS ga,
      CASE
        WHEN cm.away_score > cm.home_score THEN 'W'
        WHEN cm.away_score = cm.home_score THEN 'D'
        ELSE 'L'
      END AS res
    FROM completed_matches cm
  ),
  match_agg AS (
    SELECT
      t.id AS team_id,
      COUNT(tmr.team_id)::INTEGER AS played,
      COUNT(*) FILTER (WHERE tmr.res = 'W')::INTEGER AS won,
      COUNT(*) FILTER (WHERE tmr.res = 'D')::INTEGER AS drawn,
      COUNT(*) FILTER (WHERE tmr.res = 'L')::INTEGER AS lost,
      COALESCE(SUM(tmr.gf), 0)::INTEGER AS goals_for,
      COALESCE(SUM(tmr.ga), 0)::INTEGER AS goals_against,
      COALESCE(SUM(tmr.gf - tmr.ga), 0)::INTEGER AS goal_difference,
      (
        COUNT(*) FILTER (WHERE tmr.res = 'W') * v_win_pts +
        COUNT(*) FILTER (WHERE tmr.res = 'D') * v_draw_pts +
        COUNT(*) FILTER (WHERE tmr.res = 'L') * v_loss_pts
      )::INTEGER AS points,
      COALESCE(
        (
          SELECT ARRAY_AGG(sub.res ORDER BY sub.match_date DESC, sub.kickoff_time DESC)
          FROM (
            SELECT tmr2.res, tmr2.match_date, tmr2.kickoff_time
            FROM team_match_rows tmr2
            WHERE tmr2.team_id = t.id
            ORDER BY tmr2.match_date DESC, tmr2.kickoff_time DESC
            LIMIT 5
          ) sub
        ),
        ARRAY[]::TEXT[]
      ) AS form
    FROM public.teams t
    LEFT JOIN team_match_rows tmr ON tmr.team_id = t.id
    WHERE t.season_id = p_season_id
    GROUP BY t.id
  ),
  card_agg AS (
    SELECT
      me.team_id,
      COUNT(*) FILTER (WHERE me.event_type = 'Yellow Card')::INTEGER AS yellow_cards,
      COUNT(*) FILTER (WHERE me.event_type = 'Red Card')::INTEGER AS red_cards
    FROM public.match_events me
    JOIN public.matches m ON m.id = me.match_id
    WHERE me.season_id = p_season_id
      AND m.status IN ('Live', 'Half Time', 'Full Time')
    GROUP BY me.team_id
  ),
  ranked AS (
    SELECT
      ma.team_id,
      ma.played,
      ma.won,
      ma.drawn,
      ma.lost,
      ma.goals_for,
      ma.goals_against,
      ma.goal_difference,
      COALESCE(ca.yellow_cards, 0) AS yellow_cards,
      COALESCE(ca.red_cards, 0) AS red_cards,
      ma.points,
      ma.form,
      ROW_NUMBER() OVER (
        ORDER BY
          CASE WHEN v_tie_order[1] = 'points' THEN ma.points
               WHEN v_tie_order[1] = 'goal_difference' THEN ma.goal_difference
               WHEN v_tie_order[1] = 'goals_for' THEN ma.goals_for
               ELSE ma.points END DESC,
          CASE WHEN v_tie_order[2] = 'goal_difference' THEN ma.goal_difference
               WHEN v_tie_order[2] = 'goals_for' THEN ma.goals_for
               WHEN v_tie_order[2] = 'points' THEN ma.points
               ELSE ma.goal_difference END DESC,
          CASE WHEN v_tie_order[3] = 'goals_for' THEN ma.goals_for
               WHEN v_tie_order[3] = 'goal_difference' THEN ma.goal_difference
               WHEN v_tie_order[3] = 'points' THEN ma.points
               ELSE ma.goals_for END DESC,
          ma.won DESC,
          COALESCE(ca.red_cards, 0) ASC,
          COALESCE(ca.yellow_cards, 0) ASC,
          t.name ASC
      )::INTEGER AS position
    FROM match_agg ma
    JOIN public.teams t ON t.id = ma.team_id
    LEFT JOIN card_agg ca ON ca.team_id = ma.team_id
  )
  UPDATE public.team_statistics ts
  SET
    played = r.played,
    won = r.won,
    drawn = r.drawn,
    lost = r.lost,
    goals_for = r.goals_for,
    goals_against = r.goals_against,
    goal_difference = r.goal_difference,
    yellow_cards = r.yellow_cards,
    red_cards = r.red_cards,
    points = r.points,
    position = r.position,
    form = r.form,
    updated_at = now()
  FROM ranked r
  WHERE ts.team_id = r.team_id
    AND ts.season_id = p_season_id;

  -- Recompute player event stats from match_events (no double counting)
  INSERT INTO public.player_statistics (season_id, player_id)
  SELECT p.season_id, p.id
  FROM public.players p
  WHERE p.season_id = p_season_id
  ON CONFLICT (player_id) DO NOTHING;

  WITH event_player_agg AS (
    SELECT
      p.id AS player_id,
      COUNT(me.id) FILTER (
        WHERE me.player_id = p.id
          AND me.event_type = 'Goal'
          AND m.status IN ('Live', 'Half Time', 'Full Time')
      )::INTEGER AS event_goals,
      COUNT(me.id) FILTER (
        WHERE me.secondary_player_id = p.id
          AND me.event_type = 'Goal'
          AND m.status IN ('Live', 'Half Time', 'Full Time')
      )::INTEGER AS event_assists,
      COUNT(me.id) FILTER (
        WHERE me.player_id = p.id
          AND me.event_type = 'Yellow Card'
          AND m.status IN ('Live', 'Half Time', 'Full Time')
      )::INTEGER AS event_yellow_cards,
      COUNT(me.id) FILTER (
        WHERE me.player_id = p.id
          AND me.event_type = 'Red Card'
          AND m.status IN ('Live', 'Half Time', 'Full Time')
      )::INTEGER AS event_red_cards
    FROM public.players p
    LEFT JOIN public.match_events me
      ON (me.player_id = p.id OR me.secondary_player_id = p.id)
      AND me.season_id = p_season_id
    LEFT JOIN public.matches m ON m.id = me.match_id
    WHERE p.season_id = p_season_id
    GROUP BY p.id
  )
  UPDATE public.player_statistics ps
  SET
    event_goals = epa.event_goals,
    event_assists = epa.event_assists,
    event_yellow_cards = epa.event_yellow_cards,
    event_red_cards = epa.event_red_cards,
    updated_at = now()
  FROM event_player_agg epa
  WHERE ps.player_id = epa.player_id
    AND ps.season_id = p_season_id;
END;
$$;

-- RPC: Save Match Result atomically & recalculate standings/stats
CREATE OR REPLACE FUNCTION public.save_match_result(
  p_match_id UUID,
  p_home_score INTEGER,
  p_away_score INTEGER,
  p_status TEXT DEFAULT 'Full Time',
  p_confirm BOOLEAN DEFAULT true,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev public.matches;
  v_next public.matches;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin privileges required';
  END IF;

  SELECT * INTO v_prev FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match not found';
  END IF;

  UPDATE public.matches
  SET
    home_score = GREATEST(0, p_home_score),
    away_score = GREATEST(0, p_away_score),
    status = p_status,
    is_result_confirmed = p_confirm,
    is_clock_running = CASE WHEN p_status IN ('Full Time', 'Postponed', 'Cancelled') THEN false ELSE is_clock_running END,
    notes = COALESCE(p_notes, notes),
    updated_at = now()
  WHERE id = p_match_id
  RETURNING * INTO v_next;

  PERFORM public.recalculate_season_standings(v_next.season_id);

  RETURN v_next;
END;
$$;

-- ============================================================================
-- SEED SEASON 2 AND ITS FIVE CONFIRMED TEAMS
-- NOTE: No Season 1, players, managers, captains, scores, or results are seeded.
-- ============================================================================
DO $$
DECLARE
  v_s2_id UUID;
BEGIN
  INSERT INTO public.seasons (name, slug, year, is_current, status)
  VALUES ('SEASON 2', 'season-2', 2026, true, 'active')
  ON CONFLICT (slug) DO NOTHING;

  SELECT id INTO v_s2_id FROM public.seasons WHERE slug = 'season-2';

  INSERT INTO public.tournament_settings (
    season_id, tournament_title, season_name, year, default_venue,
    qualifying_spots, match_duration_minutes,
    description, rules_text, format_text
  )
  VALUES (
    v_s2_id,
    'KORI PREMIER LEAGUE',
    'SEASON 2',
    2026,
    'Kori Stadium',
    2,
    90,
    'Kori Premier League – Season 2 (2026) brings together five premier clubs in an intense battle for the championship title.',
    'Win = 3 points, Draw = 1 point, Loss = 0 points. Standings tie-breakers: 1. Points, 2. Goal Difference, 3. Goals Scored.',
    'Five confirmed teams compete across the Season 2 league table with top qualifying spots advancing to the championship stage.'
  )
  ON CONFLICT (season_id) DO NOTHING;

  -- Seed the 5 confirmed teams for Season 2 (no invented managers, captains, or players)
  INSERT INTO public.teams (season_id, name, short_name, slug, primary_color)
  VALUES
    (v_s2_id, 'LARCO FC', 'LAR', 'larco-fc', '#B7F34A'),
    (v_s2_id, 'ZAYRON FC', 'ZAY', 'zayron-fc', '#38BDF8'),
    (v_s2_id, 'PHOENIX FC', 'PHX', 'phoenix-fc', '#F97316'),
    (v_s2_id, 'VORTEX FC', 'VOR', 'vortex-fc', '#A855F7'),
    (v_s2_id, 'EL PASO FC', 'ELP', 'el-paso-fc', '#EF4444')
  ON CONFLICT (season_id, slug) DO NOTHING;

  PERFORM public.recalculate_season_standings(v_s2_id);
END $$;
