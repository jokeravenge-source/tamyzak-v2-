CREATE FUNCTION public.study_timer_expiration(_started_at timestamptz, _last_sync timestamptz)
RETURNS timestamptz LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT least(_last_sync + interval '12 hours', public.study_timer_midnight(_started_at));
$$;

REVOKE ALL ON FUNCTION public.study_timer_expiration(timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;

-- Extend leases that are still open from the actual last contact. A timer
-- that has already reached its deadline stays eligible for automatic saving.
UPDATE public.study_timer_leases AS timer
SET expires_at = greatest(timer.expires_at, public.study_timer_expiration(timer.started_at, coalesce((
  SELECT last_seen_at FROM public.active_sessions
  WHERE user_id = timer.user_id AND started_at = timer.started_at
), timer.started_at)))
WHERE timer.expires_at > now();

CREATE OR REPLACE FUNCTION public.start_study_timer(_timer_id uuid) RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  _timer public.study_timer_leases%ROWTYPE;
  _at timestamptz;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF _timer_id IS NULL THEN RAISE EXCEPTION 'invalid_study_timer'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0));
  PERFORM public.assert_study_account_grounded(_uid);
  _at := clock_timestamp();
  PERFORM public.finalize_due_study_timer(_uid, _at);

  SELECT * INTO _timer FROM public.study_timer_leases WHERE user_id = _uid;
  IF FOUND THEN
    IF _timer.timer_id = _timer_id THEN RETURN _timer.started_at; END IF;
    RAISE EXCEPTION 'study_timer_active';
  END IF;
  IF EXISTS (SELECT 1 FROM public.study_sessions WHERE id = _timer_id) THEN
    RAISE EXCEPTION 'invalid_study_timer';
  END IF;
  _at := date_trunc('milliseconds', clock_timestamp());
  INSERT INTO public.study_timer_leases (user_id, timer_id, started_at, expires_at)
  VALUES (_uid, _timer_id, _at, public.study_timer_expiration(_at, _at));
  RETURN _at;
END $$;

CREATE OR REPLACE FUNCTION public.sync_study_timer(
  _timer_id uuid, _subject text, _mission text, _elapsed_seconds integer, _is_running boolean,
  _focus_periods tstzmultirange, _mission_completed boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  _at timestamptz;
  _timer public.study_timer_leases%ROWTYPE;
  _periods tstzmultirange;
  _elapsed integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0));
  _at := clock_timestamp();
  PERFORM public.finalize_due_study_timer(_uid, _at);
  SELECT * INTO _timer FROM public.study_timer_leases WHERE user_id = _uid AND timer_id = _timer_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('active', false, 'saved', public.study_timer_receipt(_uid, _timer_id));
  END IF;

  IF _focus_periods IS NOT NULL THEN
    _periods := _focus_periods * tstzmultirange(tstzrange(_timer.started_at, _at, '[)'));
    SELECT coalesce(floor(sum(extract(epoch FROM upper(p) - lower(p)))), 0)::integer
    INTO _elapsed FROM unnest(_periods) p;
  ELSE
    _elapsed := greatest(0, least(coalesce(_elapsed_seconds, 0), floor(extract(epoch FROM _at - _timer.started_at))::integer));
  END IF;
  UPDATE public.study_timer_leases
  SET expires_at = public.study_timer_expiration(started_at, _at),
    focus_periods = coalesce(_periods, focus_periods),
    mission_completed = coalesce(_mission_completed, mission_completed)
  WHERE user_id = _uid;

  INSERT INTO public.active_sessions (user_id, subject, mission, started_at, last_seen_at, elapsed_seconds, is_running)
  VALUES (_uid, _subject, left(coalesce(_mission, ''), 200), _timer.started_at, _at, _elapsed, coalesce(_is_running, false))
  ON CONFLICT (user_id) DO UPDATE SET subject = excluded.subject, mission = excluded.mission,
    started_at = excluded.started_at, last_seen_at = excluded.last_seen_at,
    elapsed_seconds = excluded.elapsed_seconds, is_running = excluded.is_running;
  RETURN jsonb_build_object('active', true, 'saved', NULL);
END $$;
