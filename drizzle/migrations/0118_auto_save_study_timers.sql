ALTER TABLE public.study_timer_leases
  ADD COLUMN focus_periods tstzmultirange,
  ADD COLUMN mission_completed boolean NOT NULL DEFAULT false;

ALTER TABLE public.study_timer_focus
  ADD COLUMN end_reason text NOT NULL DEFAULT 'manual'
  CHECK (end_reason IN ('manual', 'midnight', 'inactive'));

CREATE FUNCTION public.study_timer_midnight(_started_at timestamptz) RETURNS timestamptz
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  SELECT (date_trunc('day', _started_at AT TIME ZONE 'Asia/Baghdad') + interval '1 day') AT TIME ZONE 'Asia/Baghdad';
$$;

-- Drafts that had already expired before this change cannot be recovered.
UPDATE public.study_timer_leases SET focus_periods = '{}' WHERE expires_at <= now();
UPDATE public.study_timer_leases SET expires_at = least(expires_at, public.study_timer_midnight(started_at));
CREATE INDEX study_timer_leases_expires_idx ON public.study_timer_leases(expires_at);

CREATE FUNCTION public.study_timer_receipt(_user_id uuid, _timer_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object('id', s.id, 'durationSeconds', s.duration_seconds,
    'points', coalesce(p.points, 0), 'endReason', f.end_reason)
  FROM public.study_sessions s
  JOIN public.study_timer_focus f ON f.session_id = s.id
  LEFT JOIN public.user_points p ON p.user_id = s.user_id AND p.source = 'session' AND p.ref_id = s.id::text
  WHERE s.user_id = _user_id AND s.id = _timer_id;
$$;

-- The existing overlap and flight-receipt validation still runs before the
-- new rate is calculated. Earlier sessions keep their recorded points.
CREATE OR REPLACE FUNCTION public.validate_flight_study_session() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  receipt public.study_flight_study_credits%ROWTYPE;
  candidate tstzmultirange;
  covered tstzmultirange;
  timer_focus boolean := NEW.study_periods IS NOT NULL;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || NEW.user_id::text, 0));
  IF NEW.flight_credit_id IS NOT NULL THEN
    SELECT * INTO receipt FROM public.study_flight_study_credits WHERE session_id = NEW.flight_credit_id;
    IF NOT FOUND OR NEW.id <> receipt.session_id OR NEW.user_id <> receipt.user_id OR NEW.points <> 0
      OR NEW.created_at <> upper(receipt.period)
      OR NEW.duration_seconds <> floor(extract(epoch FROM upper(receipt.period) - lower(receipt.period))) THEN
      RAISE EXCEPTION 'unverified_flight_study';
    END IF;
    NEW.study_periods := tstzmultirange(receipt.period);
  ELSIF NEW.duration_seconds > 0 THEN
    candidate := coalesce(NEW.study_periods,
      tstzmultirange(tstzrange(NEW.created_at - make_interval(secs => NEW.duration_seconds), NEW.created_at, '[)')));
    SELECT coalesce(range_agg(prior.period), '{}') INTO covered FROM (
      SELECT c.period FROM public.study_flight_study_credits c WHERE c.user_id = NEW.user_id
      UNION ALL
      SELECT unnest(coalesce(s.study_periods,
        tstzmultirange(tstzrange(s.created_at - make_interval(secs => s.duration_seconds), s.created_at, '[)'))))
      FROM public.study_sessions s WHERE s.user_id = NEW.user_id AND s.id <> NEW.id AND s.duration_seconds > 0
    ) prior WHERE prior.period && candidate;
    NEW.study_periods := candidate - covered;
    SELECT coalesce(floor(sum(extract(epoch FROM upper(p) - lower(p)))), 0)::integer
    INTO NEW.duration_seconds FROM unnest(NEW.study_periods) p;
    IF timer_focus AND TG_OP = 'INSERT' THEN NEW.points := (NEW.duration_seconds / 3600) * 10; END IF;
  ELSE
    NEW.study_periods := '{}';
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION public.record_study_timer_session(
  _timer public.study_timer_leases, _subject text, _mission text, _completed boolean,
  _periods tstzmultirange, _saved_at timestamptz, _end_reason text, _recorded_focus boolean
) RETURNS void LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  _saved public.study_sessions%ROWTYPE;
  _seconds integer;
BEGIN
  SELECT coalesce(floor(sum(extract(epoch FROM upper(p) - lower(p)))), 0)::integer
  INTO _seconds FROM unnest(_periods) p;
  IF _seconds < 1 THEN RETURN; END IF;

  INSERT INTO public.study_sessions (
    id, user_id, subject, mission, duration_seconds, mission_completed, points, created_at, study_periods
  ) VALUES (_timer.timer_id, _timer.user_id, _subject, coalesce(_mission, ''), _seconds,
    coalesce(_completed, false), 0, _saved_at, _periods)
  RETURNING * INTO _saved;

  INSERT INTO public.study_timer_focus (session_id, periods, end_reason)
  VALUES (_saved.id, CASE WHEN _recorded_focus THEN _saved.study_periods ELSE '{}' END, _end_reason);
  IF _saved.points > 0 THEN
    INSERT INTO public.user_points (user_id, source, points, ref_id)
    VALUES (_saved.user_id, 'session', _saved.points, _saved.id::text)
    ON CONFLICT (user_id, source, ref_id) WHERE ref_id IS NOT NULL DO NOTHING;
  END IF;
END $$;

-- Callers hold the same account lock as manual saves and new timer claims.
CREATE FUNCTION public.finalize_due_study_timer(_user_id uuid, _at timestamptz) RETURNS void
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  _timer public.study_timer_leases%ROWTYPE;
  _presence public.active_sessions%ROWTYPE;
  _periods tstzmultirange;
  _last_sample timestamptz;
  _midnight timestamptz;
BEGIN
  SELECT * INTO _timer FROM public.study_timer_leases WHERE user_id = _user_id AND expires_at <= _at;
  IF NOT FOUND THEN RETURN; END IF;

  SELECT * INTO _presence FROM public.active_sessions
  WHERE user_id = _user_id AND started_at = _timer.started_at;
  IF FOUND THEN
    _periods := _timer.focus_periods;
    -- Old clients send the elapsed count. Preserve their progress, without
    -- presenting an estimated interval as recorded focus in a competition.
    IF _periods IS NULL AND _presence.elapsed_seconds > 0 THEN
      _last_sample := least(_presence.last_seen_at, _timer.expires_at);
      IF _last_sample > _timer.started_at THEN
        _periods := tstzmultirange(tstzrange(
          greatest(_timer.started_at, _last_sample - make_interval(secs => _presence.elapsed_seconds)), _last_sample, '[)'));
      END IF;
    END IF;
    _midnight := public.study_timer_midnight(_timer.started_at);
    IF _periods IS NOT NULL AND NOT isempty(_periods) THEN
      PERFORM public.record_study_timer_session(_timer, _presence.subject, _presence.mission,
        _timer.mission_completed, _periods,
        least(upper(_periods), _midnight - interval '1 microsecond'),
        CASE WHEN _timer.expires_at = _midnight THEN 'midnight' ELSE 'inactive' END,
        _timer.focus_periods IS NOT NULL);
    END IF;
  END IF;

  DELETE FROM public.study_timer_leases WHERE user_id = _user_id AND timer_id = _timer.timer_id;
  DELETE FROM public.active_sessions WHERE user_id = _user_id AND started_at = _timer.started_at;
END $$;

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
  VALUES (_uid, _timer_id, _at, least(_at + interval '2 hours', public.study_timer_midnight(_at)));
  RETURN _at;
END $$;

CREATE FUNCTION public.sync_study_timer(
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
  SET expires_at = least(_at + interval '2 hours', public.study_timer_midnight(started_at)),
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

-- Installed copies can keep using the older heartbeat while they update.
CREATE OR REPLACE FUNCTION public.heartbeat_study_timer(
  _timer_id uuid, _subject text, _mission text, _elapsed_seconds integer, _is_running boolean
) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT (public.sync_study_timer(_timer_id, _subject, _mission, _elapsed_seconds, _is_running, NULL, NULL)->>'active')::boolean;
$$;

CREATE OR REPLACE FUNCTION public.discard_study_timer(_timer_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0));
  PERFORM public.finalize_due_study_timer(_uid, clock_timestamp());
  DELETE FROM public.study_timer_leases WHERE user_id = _uid AND timer_id = _timer_id;
  IF FOUND THEN DELETE FROM public.active_sessions WHERE user_id = _uid; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.finish_study_timer(
  _timer_id uuid, _subject text, _mission text, _duration_seconds integer,
  _mission_completed boolean, _periods tstzmultirange
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  _receipt jsonb;
  _at timestamptz;
  _timer public.study_timer_leases%ROWTYPE;
  _recorded tstzmultirange;
  _seconds integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0));
  _at := clock_timestamp();
  PERFORM public.finalize_due_study_timer(_uid, _at);
  _receipt := public.study_timer_receipt(_uid, _timer_id);
  IF _receipt IS NOT NULL THEN RETURN _receipt; END IF;

  SELECT * INTO _timer FROM public.study_timer_leases WHERE user_id = _uid AND timer_id = _timer_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'study_timer_expired'; END IF;
  IF _duration_seconds IS NULL OR _duration_seconds NOT BETWEEN 1 AND 172800 THEN
    RAISE EXCEPTION 'invalid_study_timer';
  END IF;
  _recorded := coalesce(_periods, '{}') * tstzmultirange(tstzrange(_timer.started_at, _at, '[)'));
  SELECT coalesce(floor(sum(extract(epoch FROM upper(p) - lower(p)))), 0)::integer
  INTO _seconds FROM unnest(_recorded) p;
  IF _seconds NOT BETWEEN 1 AND _duration_seconds THEN RAISE EXCEPTION 'invalid_study_timer'; END IF;

  PERFORM public.record_study_timer_session(_timer, _subject, _mission, _mission_completed,
    _recorded, _at, 'manual', true);
  DELETE FROM public.study_timer_leases WHERE user_id = _uid AND timer_id = _timer_id;
  DELETE FROM public.active_sessions WHERE user_id = _uid AND started_at = _timer.started_at;
  RETURN public.study_timer_receipt(_uid, _timer_id);
END $$;

CREATE FUNCTION public.finalize_due_study_timers() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid;
  _at timestamptz := clock_timestamp();
BEGIN
  FOR _uid IN SELECT user_id FROM public.study_timer_leases WHERE expires_at <= _at ORDER BY expires_at LIMIT 200 LOOP
    IF pg_try_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0)) THEN
      PERFORM public.finalize_due_study_timer(_uid, _at);
    END IF;
  END LOOP;
END $$;

-- Session points now come from the saved timer receipt. Generic client awards
-- still work for an existing legacy session, within its recorded entitlement.
CREATE OR REPLACE FUNCTION public.award_points_safe(_source text, _points integer, _ref_id text DEFAULT NULL::text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  _cap integer;
  _new_id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF _source = 'session' THEN
    IF _ref_id IS NULL OR _ref_id !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' THEN RETURN NULL; END IF;
    _ref_id := lower(_ref_id);
    SELECT points INTO _cap FROM public.study_sessions
    WHERE id = _ref_id::uuid AND user_id = _uid AND flight_credit_id IS NULL;
    IF NOT FOUND THEN RETURN NULL; END IF;
  ELSE
    _cap := CASE _source
      WHEN 'summary' THEN 5 WHEN 'flashcard' THEN 2 WHEN 'mcq' THEN 5 WHEN 'essay' THEN 5
      WHEN 'live_battle' THEN 100 ELSE NULL
    END;
    IF _cap IS NULL THEN RAISE EXCEPTION 'invalid source: %', _source; END IF;
  END IF;
  IF _points IS NULL OR _points <= 0 OR _cap <= 0 THEN RETURN NULL; END IF;
  INSERT INTO public.user_points (user_id, source, points, ref_id)
  VALUES (_uid, _source, least(_points, _cap), _ref_id)
  ON CONFLICT (user_id, source, ref_id) WHERE ref_id IS NOT NULL DO NOTHING
  RETURNING id INTO _new_id;
  RETURN _new_id;
END $$;

REVOKE ALL ON FUNCTION
  public.study_timer_midnight(timestamptz), public.study_timer_receipt(uuid, uuid),
  public.record_study_timer_session(public.study_timer_leases, text, text, boolean, tstzmultirange, timestamptz, text, boolean),
  public.finalize_due_study_timer(uuid, timestamptz), public.finalize_due_study_timers(),
  public.sync_study_timer(uuid, text, text, integer, boolean, tstzmultirange, boolean)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_study_timer(uuid, text, text, integer, boolean, tstzmultirange, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_due_study_timers() TO service_role;

SELECT cron.schedule('tamayzak-auto-save-study-timers', '* * * * *', 'SELECT public.finalize_due_study_timers();');
