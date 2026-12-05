-- Server-verified admin PIN sessions and IP-based rate limiting.
CREATE TABLE public.admin_pin_verifications (
  session_id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE public.admin_pin_rate_limits (
  ip_hash TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until TIMESTAMPTZ
);

ALTER TABLE public.admin_pin_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_pin_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_pin_verifications, public.admin_pin_rate_limits
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_pin_verifications, public.admin_pin_rate_limits TO service_role;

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
    JOIN public.admin_pin_verifications pv
      ON pv.user_id = au.user_id
     AND pv.session_id = auth.jwt() ->> 'session_id'
     AND pv.expires_at > now()
    WHERE au.user_id = auth.uid()
      AND au.is_active = true
  );
$$;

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
    JOIN public.admin_pin_verifications pv
      ON pv.user_id = au.user_id
     AND pv.session_id = auth.jwt() ->> 'session_id'
     AND pv.expires_at > now()
    WHERE au.user_id = auth.uid()
      AND au.is_active = true
      AND au.role = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.record_admin_pin_attempt(
  p_ip_hash TEXT,
  p_is_valid BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_limit public.admin_pin_rate_limits%ROWTYPE;
  v_attempts INTEGER;
  v_locked_until TIMESTAMPTZ;
BEGIN
  INSERT INTO public.admin_pin_rate_limits (ip_hash)
  VALUES (p_ip_hash)
  ON CONFLICT (ip_hash) DO NOTHING;

  SELECT * INTO v_limit
  FROM public.admin_pin_rate_limits
  WHERE ip_hash = p_ip_hash
  FOR UPDATE;

  IF v_limit.locked_until > now() THEN
    RETURN jsonb_build_object('accepted', false, 'rate_limited', true);
  END IF;

  IF v_limit.window_started_at <= now() - INTERVAL '15 minutes'
     OR v_limit.locked_until IS NOT NULL THEN
    UPDATE public.admin_pin_rate_limits
    SET window_started_at = now(), failed_attempts = 0, locked_until = NULL
    WHERE ip_hash = p_ip_hash;
    v_limit.failed_attempts := 0;
  END IF;

  IF p_is_valid THEN
    UPDATE public.admin_pin_rate_limits
    SET window_started_at = now(), failed_attempts = 0, locked_until = NULL
    WHERE ip_hash = p_ip_hash;

    RETURN jsonb_build_object('accepted', true);
  END IF;

  v_attempts := v_limit.failed_attempts + 1;
  v_locked_until := CASE
    WHEN v_attempts >= 5 THEN now() + INTERVAL '15 minutes'
    ELSE NULL
  END;

  UPDATE public.admin_pin_rate_limits
  SET failed_attempts = v_attempts, locked_until = v_locked_until
  WHERE ip_hash = p_ip_hash;

  RETURN jsonb_build_object(
    'accepted', false,
    'invalid_pin', true
  );
END;
$$;

DROP FUNCTION IF EXISTS public.record_admin_pin_attempt(UUID, TEXT, BOOLEAN);
REVOKE ALL ON FUNCTION public.record_admin_pin_attempt(TEXT, BOOLEAN)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_admin_pin_attempt(TEXT, BOOLEAN)
  TO service_role;

CREATE OR REPLACE FUNCTION public.record_admin_pin_verification(
  p_user_id UUID,
  p_session_id TEXT
)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_expires_at TIMESTAMPTZ := now() + INTERVAL '30 minutes';
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.admin_users
    WHERE user_id = p_user_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Active administrator required';
  END IF;

  INSERT INTO public.admin_pin_verifications (session_id, user_id, expires_at)
  VALUES (p_session_id, p_user_id, v_expires_at)
  ON CONFLICT (session_id) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        verified_at = now(),
        expires_at = EXCLUDED.expires_at;

  RETURN v_expires_at;
END;
$$;

REVOKE ALL ON FUNCTION public.record_admin_pin_verification(UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_admin_pin_verification(UUID, TEXT)
  TO service_role;
