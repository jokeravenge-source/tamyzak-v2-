CREATE TABLE public.study_timer_leases (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  timer_id uuid NOT NULL UNIQUE,
  started_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL
);

ALTER TABLE public.study_timer_leases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.study_timer_leases FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS study_room_members_user_id_idx ON public.study_room_members(user_id);

CREATE FUNCTION public.study_account_has_flight(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.study_flight_visits v
    JOIN public.study_flights f ON f.id = v.flight_id
    WHERE v.user_id = _user_id AND (f.paused_at IS NOT NULL OR f.arrival_at > statement_timestamp())
  );
$$;

CREATE FUNCTION public.study_account_room(_user_id uuid) RETURNS uuid
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT m.room_id FROM public.study_room_members m WHERE m.user_id = _user_id
  ORDER BY m.last_seen_at DESC, m.room_id
  LIMIT 1;
$$;

CREATE FUNCTION public.assert_study_account_grounded(_user_id uuid) RETURNS void
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  -- A host's pause can also change a passenger's active state near arrival.
  PERFORM f.id FROM public.study_flight_visits v JOIN public.study_flights f ON f.id = v.flight_id
  WHERE v.user_id = _user_id ORDER BY f.id FOR SHARE OF f;
  IF public.study_account_has_flight(_user_id) THEN RAISE EXCEPTION 'study_flight_active'; END IF;
END $$;

CREATE FUNCTION public.study_activity_state(_timer_id uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  _active_timer uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  SELECT timer_id INTO _active_timer FROM public.study_timer_leases
  WHERE user_id = _uid AND expires_at > statement_timestamp();
  RETURN jsonb_build_object(
    'flightActive', public.study_account_has_flight(_uid),
    'roomId', public.study_account_room(_uid),
    'hasTimer', _active_timer IS NOT NULL,
    'ownsTimer', coalesce(_active_timer = _timer_id, false)
  );
END $$;

CREATE FUNCTION public.start_study_timer(_timer_id uuid) RETURNS timestamptz
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  _timer public.study_timer_leases%ROWTYPE;
  _at timestamptz;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF _timer_id IS NULL THEN RAISE EXCEPTION 'invalid_study_timer'; END IF;
  -- Flight booking, room entry, timer writes and flight credit use this same lock.
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0));
  PERFORM public.assert_study_account_grounded(_uid);
  _at := date_trunc('milliseconds', clock_timestamp());
  SELECT * INTO _timer FROM public.study_timer_leases WHERE user_id = _uid;
  IF FOUND AND _timer.expires_at > _at THEN
    IF _timer.timer_id = _timer_id THEN RETURN _timer.started_at; END IF;
    RAISE EXCEPTION 'study_timer_active';
  END IF;
  IF EXISTS (SELECT 1 FROM public.study_sessions WHERE id = _timer_id) THEN
    RAISE EXCEPTION 'invalid_study_timer';
  END IF;
  INSERT INTO public.study_timer_leases (user_id, timer_id, started_at, expires_at)
  VALUES (_uid, _timer_id, _at, _at + interval '2 hours')
  ON CONFLICT (user_id) DO UPDATE SET timer_id = excluded.timer_id,
    started_at = excluded.started_at, expires_at = excluded.expires_at;
  RETURN _at;
END $$;

CREATE FUNCTION public.heartbeat_study_timer(
  _timer_id uuid, _subject text, _mission text, _elapsed_seconds integer, _is_running boolean
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  _at timestamptz;
  _started_at timestamptz;
  _elapsed integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0));
  _at := clock_timestamp();
  UPDATE public.study_timer_leases SET expires_at = _at + interval '2 hours'
  WHERE user_id = _uid AND timer_id = _timer_id AND expires_at > _at
  RETURNING started_at INTO _started_at;
  IF NOT FOUND THEN RETURN false; END IF;

  _elapsed := greatest(0, least(_elapsed_seconds, 172800, floor(extract(epoch FROM _at - _started_at))::integer));
  INSERT INTO public.active_sessions (user_id, subject, mission, started_at, last_seen_at, elapsed_seconds, is_running)
  VALUES (_uid, _subject, left(coalesce(_mission, ''), 200), _started_at, _at, _elapsed, coalesce(_is_running, false))
  ON CONFLICT (user_id) DO UPDATE SET subject = excluded.subject, mission = excluded.mission,
    started_at = excluded.started_at, last_seen_at = excluded.last_seen_at,
    elapsed_seconds = excluded.elapsed_seconds, is_running = excluded.is_running;
  RETURN true;
END $$;

CREATE FUNCTION public.discard_study_timer(_timer_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0));
  DELETE FROM public.study_timer_leases WHERE user_id = _uid AND timer_id = _timer_id;
  IF FOUND THEN DELETE FROM public.active_sessions WHERE user_id = _uid; END IF;
END $$;

CREATE FUNCTION public.guard_study_room_membership() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || NEW.user_id::text, 0));
  PERFORM public.assert_study_account_grounded(NEW.user_id);
  RETURN NEW;
END $$;

CREATE TRIGGER guard_study_room_membership
BEFORE INSERT OR UPDATE OF user_id, room_id ON public.study_room_members
FOR EACH ROW EXECUTE FUNCTION public.guard_study_room_membership();

-- Both writes use the existing room and membership policies and roll back together.
CREATE FUNCTION public.create_joined_study_room(
  _code text, _name text, _is_public boolean, _subject text, _display_name text
) RETURNS jsonb LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  _room public.study_rooms%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  INSERT INTO public.study_rooms (code, name, owner_id, is_public, subject)
  VALUES (_code, _name, _uid, _is_public, _subject) RETURNING * INTO _room;
  INSERT INTO public.study_room_members (room_id, user_id, display_name)
  VALUES (_room.id, _uid, _display_name);
  RETURN to_jsonb(_room);
END $$;

CREATE OR REPLACE FUNCTION public.study_flights_action(
  _action text, _flight_id text DEFAULT NULL, _destination_id text DEFAULT NULL,
  _invitee_id uuid DEFAULT NULL, _accept boolean DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  flight public.study_flights%ROWTYPE;
  result jsonb;
  synced jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  -- Acquire the account lock before the underlying action locks any flight row.
  IF _action <> 'inbox' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0));
  END IF;
  IF _action = 'create' OR (_action = 'respond' AND _accept IS TRUE) THEN
    IF public.study_account_room(_uid) IS NOT NULL THEN RAISE EXCEPTION 'study_room_active'; END IF;
    IF EXISTS (SELECT 1 FROM public.study_timer_leases WHERE user_id = _uid AND expires_at > clock_timestamp()) THEN
      RAISE EXCEPTION 'study_timer_active';
    END IF;
  END IF;
  IF _action = 'pause' THEN
    SELECT * INTO flight FROM public.study_flights WHERE id = _flight_id AND owner_id = _uid FOR UPDATE;
    IF FOUND AND flight.paused_at IS NULL AND flight.arrival_at <= clock_timestamp() THEN
      RAISE EXCEPTION 'flight_not_active';
    END IF;
  END IF;
  IF _action = 'sell' THEN
    IF NOT EXISTS (SELECT 1 FROM public.study_flight_visits WHERE user_id = _uid AND flight_id = _flight_id) THEN
      RAISE EXCEPTION 'visa_not_redeemable';
    END IF;
    PERFORM public.sync_study_flight_account_internal(_uid);
    RETURN jsonb_build_object('points', 0);
  END IF;
  result := public.study_flights_action_v1(_action, _flight_id, _destination_id, _invitee_id, _accept);
  IF _action <> 'inbox' THEN synced := public.sync_study_flight_account_internal(_uid); END IF;
  IF _action = 'state' THEN
    RETURN public.study_flight_snapshot_internal(_uid) || jsonb_build_object('accountChanges', synced);
  END IF;
  RETURN result;
END $$;

-- Keep the flight receipt checks, and use the timer's actual focus spans when
-- subtracting previously credited time. Historical writes can still use their duration.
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
    IF timer_focus THEN NEW.points := (NEW.duration_seconds / 3600) * 5; END IF;
  ELSE
    NEW.study_periods := '{}';
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION public.finish_study_timer(
  _timer_id uuid, _subject text, _mission text, _duration_seconds integer,
  _mission_completed boolean, _periods tstzmultirange
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  _saved public.study_sessions%ROWTYPE;
  _at timestamptz;
  _started_at timestamptz;
  _recorded tstzmultirange;
  _seconds integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0));
  SELECT * INTO _saved FROM public.study_sessions WHERE id = _timer_id AND user_id = _uid;
  IF NOT FOUND THEN
    _at := clock_timestamp();
    SELECT started_at INTO _started_at FROM public.study_timer_leases
    WHERE user_id = _uid AND timer_id = _timer_id AND expires_at > _at;
    IF NOT FOUND THEN RAISE EXCEPTION 'study_timer_expired'; END IF;
    IF _duration_seconds IS NULL OR _duration_seconds NOT BETWEEN 1 AND 172800 THEN
      RAISE EXCEPTION 'invalid_study_timer';
    END IF;
    _recorded := coalesce(_periods, '{}') * tstzmultirange(tstzrange(_started_at, _at, '[)'));
    SELECT coalesce(floor(sum(extract(epoch FROM upper(p) - lower(p)))), 0)::integer
    INTO _seconds FROM unnest(_recorded) p;
    IF _seconds NOT BETWEEN 1 AND _duration_seconds THEN RAISE EXCEPTION 'invalid_study_timer'; END IF;

    INSERT INTO public.study_sessions (
      id, user_id, subject, mission, duration_seconds, mission_completed, points, created_at, study_periods
    ) VALUES (_timer_id, _uid, _subject, _mission, _seconds, _mission_completed, 0, _at, _recorded)
    RETURNING * INTO _saved;
    INSERT INTO public.study_timer_focus (session_id, periods) VALUES (_saved.id, _saved.study_periods);
    IF _saved.points > 0 THEN
      PERFORM public.award_points_safe('session', _saved.points, _saved.id::text);
    END IF;
    PERFORM public.discard_study_timer(_timer_id);
  END IF;
  RETURN jsonb_build_object('id', _saved.id, 'durationSeconds', _saved.duration_seconds, 'points', least(_saved.points, 120));
END $$;

-- Old clients may still have flight/room membership overlap. The flight keeps
-- its original clock, and room entry is available after arrival.
DELETE FROM public.study_room_members WHERE public.study_account_has_flight(user_id);

REVOKE INSERT, UPDATE ON public.study_sessions FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.active_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION
  public.save_study_timer_session(uuid, text, text, integer, boolean, tstzmultirange),
  public.study_account_has_flight(uuid), public.study_account_room(uuid), public.assert_study_account_grounded(uuid),
  public.guard_study_room_membership(),
  public.study_activity_state(uuid), public.start_study_timer(uuid), public.discard_study_timer(uuid),
  public.heartbeat_study_timer(uuid, text, text, integer, boolean),
  public.finish_study_timer(uuid, text, text, integer, boolean, tstzmultirange),
  public.create_joined_study_room(text, text, boolean, text, text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.study_activity_state(uuid), public.start_study_timer(uuid), public.discard_study_timer(uuid),
  public.heartbeat_study_timer(uuid, text, text, integer, boolean),
  public.finish_study_timer(uuid, text, text, integer, boolean, tstzmultirange),
  public.create_joined_study_room(text, text, boolean, text, text)
TO authenticated;
