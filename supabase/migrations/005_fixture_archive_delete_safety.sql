-- Preserve gallery-to-match references when fixtures are deleted.
ALTER TABLE public.gallery_albums
  DROP CONSTRAINT IF EXISTS gallery_albums_match_id_fkey;

ALTER TABLE public.gallery_albums
  ADD CONSTRAINT gallery_albums_match_id_fkey
  FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE RESTRICT;

-- Only genuinely unplayed fixtures without dependent records may be deleted.
CREATE OR REPLACE FUNCTION public.prevent_completed_match_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status NOT IN ('Upcoming', 'Postponed', 'Cancelled')
     OR OLD.is_result_confirmed
     OR OLD.home_score <> 0
     OR OLD.away_score <> 0
     OR OLD.match_minute > 0
     OR OLD.is_clock_running THEN
    RAISE EXCEPTION 'Only unplayed, unconfirmed fixtures with no score or running clock can be permanently deleted; archive completed fixtures instead.'
      USING ERRCODE = '23503';
  END IF;

  IF EXISTS (SELECT 1 FROM public.match_events WHERE match_id = OLD.id) THEN
    RAISE EXCEPTION 'This fixture has match events and cannot be permanently deleted.'
      USING ERRCODE = '23503';
  END IF;

  IF EXISTS (SELECT 1 FROM public.gallery_albums WHERE match_id = OLD.id) THEN
    RAISE EXCEPTION 'This fixture is referenced by a gallery album and cannot be permanently deleted.'
      USING ERRCODE = '23503';
  END IF;

  RETURN OLD;
END;
$$;

-- Prevent downgrading a completed/confirmed result to make it deletable.
CREATE OR REPLACE FUNCTION public.prevent_completed_match_downgrade()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'Full Time' AND NEW.status <> 'Full Time' THEN
    RAISE EXCEPTION 'Completed fixtures cannot be changed back to an unplayed status; archive the fixture instead.'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.is_result_confirmed
     AND (NEW.status <> 'Full Time' OR NOT NEW.is_result_confirmed) THEN
    RAISE EXCEPTION 'Confirmed match results cannot be unconfirmed or changed to an unplayed status.'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_completed_match_downgrade ON public.matches;
CREATE TRIGGER trg_prevent_completed_match_downgrade
  BEFORE UPDATE OF status, is_result_confirmed ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.prevent_completed_match_downgrade();

-- Archiving is limited to completed fixtures; restoring is Super Admin only.
CREATE OR REPLACE FUNCTION public.guard_match_archiving()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.archived_at IS NULL
     AND NEW.archived_at IS NOT NULL
     AND OLD.status <> 'Full Time'
     AND NOT OLD.is_result_confirmed THEN
    RAISE EXCEPTION 'Only completed or confirmed fixtures can be archived.'
      USING ERRCODE = '23514';
  END IF;

  IF OLD.archived_at IS NOT NULL
     AND NEW.archived_at IS NULL
     AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Only Super Admins can restore archived fixtures.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_match_archiving ON public.matches;
CREATE TRIGGER trg_guard_match_archiving
  BEFORE UPDATE OF archived_at ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.guard_match_archiving();
