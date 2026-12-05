-- Permit permanent deletion of the one explicitly selected Season 2 result
-- only through the authenticated admin RPC below.
CREATE OR REPLACE FUNCTION public.prevent_completed_match_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_is_selected_match BOOLEAN;
BEGIN
  IF OLD.status = 'Full Time' OR OLD.is_result_confirmed THEN
    SELECT
      s.slug = 'season-2'
      AND s.year = 2026
      AND m.match_date = DATE '2026-12-01'
      AND home_team.name = 'EL PASO FC'
      AND away_team.name = 'LARCO FC'
      AND m.home_score = 3
      AND m.away_score = 1
      AND m.status = 'Full Time'
      AND m.is_result_confirmed
    INTO v_is_selected_match
    FROM public.matches m
    JOIN public.seasons s ON s.id = m.season_id
    JOIN public.teams home_team ON home_team.id = m.home_team_id
    JOIN public.teams away_team ON away_team.id = m.away_team_id
    WHERE m.id = OLD.id;

    IF NOT COALESCE(
      v_is_selected_match
      AND public.is_admin()
      AND current_setting('kori.allow_selected_match_delete', true) = OLD.id::TEXT,
      false
    ) THEN
      RAISE EXCEPTION 'Completed or confirmed matches cannot be deleted except through the authorized selected-match operation.'
        USING ERRCODE = '23503';
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM public.match_events WHERE match_id = OLD.id) THEN
    RAISE EXCEPTION 'Match events must be removed by the authorized delete operation before deleting this match.'
      USING ERRCODE = '23503';
  END IF;

  IF EXISTS (SELECT 1 FROM public.gallery_albums WHERE match_id = OLD.id) THEN
    RAISE EXCEPTION 'This match is referenced by a gallery album and cannot be permanently deleted.'
      USING ERRCODE = '23503';
  END IF;

  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_selected_completed_match(p_match_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_match public.matches%ROWTYPE;
  v_snapshot JSONB;
  v_deleted_events INTEGER;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin privileges required'
      USING ERRCODE = '42501';
  END IF;

  SELECT m.* INTO v_match
  FROM public.matches m
  JOIN public.seasons s ON s.id = m.season_id
  JOIN public.teams home_team ON home_team.id = m.home_team_id
  JOIN public.teams away_team ON away_team.id = m.away_team_id
  WHERE m.id = p_match_id
    AND s.slug = 'season-2'
    AND s.year = 2026
    AND m.match_date = DATE '2026-12-01'
    AND home_team.name = 'EL PASO FC'
    AND away_team.name = 'LARCO FC'
    AND m.home_score = 3
    AND m.away_score = 1
    AND m.status = 'Full Time'
    AND m.is_result_confirmed
  FOR UPDATE OF m;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected completed Season 2 match was not found or no longer matches the expected result.'
      USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (SELECT 1 FROM public.gallery_albums WHERE match_id = v_match.id) THEN
    RAISE EXCEPTION 'This match is referenced by a gallery album and cannot be permanently deleted.'
      USING ERRCODE = '23503';
  END IF;

  v_snapshot := to_jsonb(v_match);

  DELETE FROM public.match_events
  WHERE match_id = v_match.id;
  GET DIAGNOSTICS v_deleted_events = ROW_COUNT;

  PERFORM set_config('kori.allow_selected_match_delete', v_match.id::TEXT, true);

  DELETE FROM public.matches
  WHERE id = v_match.id;

  PERFORM public.recalculate_season_standings(v_match.season_id);

  INSERT INTO public.audit_logs (
    season_id,
    actor_id,
    actor_email,
    entity_type,
    entity_id,
    action,
    summary,
    previous_data,
    new_data,
    is_undoable
  ) VALUES (
    v_match.season_id,
    auth.uid(),
    auth.jwt() ->> 'email',
    'match',
    v_match.id,
    'delete',
    'Deleted selected completed match EL PASO FC 3-1 LARCO FC on 2026-12-01',
    v_snapshot || jsonb_build_object('deleted_event_count', v_deleted_events),
    NULL,
    false
  );

  RETURN jsonb_build_object(
    'deleted_match_id', v_match.id,
    'deleted_event_count', v_deleted_events,
    'season_id', v_match.season_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_selected_completed_match(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_selected_completed_match(UUID) TO authenticated;
