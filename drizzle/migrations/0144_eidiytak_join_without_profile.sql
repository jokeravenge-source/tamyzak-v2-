CREATE OR REPLACE FUNCTION public.join_eidiytak()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  caller uuid := auth.uid();
  checked_at timestamptz := clock_timestamp();
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF auth.jwt()->>'is_anonymous' = 'true' OR public.has_role(caller, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'eidiytak_student_required';
  END IF;
  IF NOT EXISTS (
    SELECT FROM public.eidiytak_contest
    WHERE checked_at >= starts_at AND checked_at < ends_at
  ) THEN
    RAISE EXCEPTION 'eidiytak_registration_closed';
  END IF;

  -- A student can enroll before visiting the timer or setting up a profile.
  -- The leaderboard already handles missing display names.
  INSERT INTO public.eidiytak_members (user_id, joined_at)
  VALUES (caller, checked_at) ON CONFLICT (user_id) DO NOTHING;
  RETURN public.get_eidiytak(true);
END;
$$;

REVOKE ALL ON FUNCTION public.join_eidiytak() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_eidiytak() TO authenticated;
