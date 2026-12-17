-- A check-in pauses the shared clock at the deadline, even when the
-- next account sync happens late. Keep existing focus receipts and visa awards.
ALTER TABLE public.study_flights ADD COLUMN check_in_at timestamptz;
ALTER TABLE public.study_flights ALTER COLUMN check_in_at SET DEFAULT (now() + interval '2 hours');

-- Bring active flights onto the new timer without moving previously recorded time backward.
UPDATE public.study_flights
SET check_in_at = greatest(
  coalesce(paused_at, statement_timestamp()),
  started_at + interval '2 hours' + make_interval(secs => paused_ms / 1000.0)
)
WHERE paused_at IS NOT NULL OR arrival_at > statement_timestamp();

CREATE FUNCTION public.pause_due_study_flights_internal(_uid uuid) RETURNS void
LANGUAGE sql SET search_path = public, pg_temp AS $$
  UPDATE public.study_flights f
  SET paused_at = f.check_in_at
  WHERE f.paused_at IS NULL
    AND f.check_in_at < f.arrival_at
    AND f.check_in_at <= clock_timestamp()
    AND EXISTS (
      SELECT 1 FROM public.study_flight_visits v
      WHERE v.user_id = _uid AND v.flight_id = f.id
    );
$$;
REVOKE ALL ON FUNCTION public.pause_due_study_flights_internal(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.track_study_flight_clock() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME='study_flight_members' THEN
    IF NEW.status='accepted' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM 'accepted') THEN NEW.accepted_at:=now(); END IF;
  ELSIF OLD.paused_at IS NOT NULL AND NEW.paused_at IS NULL THEN
    INSERT INTO public.study_flight_breaks VALUES(OLD.id,OLD.paused_at,now()) ON CONFLICT DO NOTHING;
    NEW.check_in_at := CASE
      WHEN OLD.check_in_at IS NULL OR OLD.paused_at = OLD.check_in_at THEN now() + interval '2 hours'
      ELSE OLD.check_in_at + (now() - OLD.paused_at)
    END;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.study_account_has_flight(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.study_flight_visits v
    JOIN public.study_flights f ON f.id = v.flight_id
    WHERE v.user_id = _user_id AND (f.paused_at IS NOT NULL OR f.arrival_at > statement_timestamp() OR f.check_in_at < f.arrival_at)
  );
$$;

CREATE OR REPLACE FUNCTION public.sync_study_flight_account_internal(_uid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v record; periods tstzmultirange; covered tstzmultirange; w tstzrange;
  stamp timestamptz; until_at timestamptz; chunk_start timestamptz; sid uuid; added_points integer:=0; added_seconds integer:=0; earned uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:'||_uid::text,0));
  PERFORM public.pause_due_study_flights_internal(_uid);
  FOR v IN SELECT vis.*, f.arrival_at, f.paused_at FROM public.study_flight_visits vis
    LEFT JOIN public.study_flights f ON f.id=vis.flight_id WHERE vis.user_id=_uid ORDER BY vis.destination_id LOOP
    IF v.visa_awarded_at IS NULL AND (
      (v.flight_id IS NOT NULL AND v.paused_at IS NULL AND v.arrival_at<=now()) OR
      (v.flight_id IS NULL AND v.legacy_data->>'pausedAt' IS NULL
        AND jsonb_typeof(v.legacy_data->'arrivalAt')='number' AND (v.legacy_data->>'arrivalAt')::numeric<=extract(epoch FROM now())*1000)
    ) THEN
      earned:=NULL;
      INSERT INTO public.user_points(user_id,source,points,ref_id) VALUES(_uid,'trip_visa',100,v.destination_id)
      ON CONFLICT DO NOTHING RETURNING id INTO earned;
      IF earned IS NOT NULL THEN added_points:=added_points+100; END IF;
      UPDATE public.study_flight_visits SET visa_awarded_at=now() WHERE user_id=_uid AND destination_id=v.destination_id;
    END IF;
    periods:=public.study_flight_periods_internal(_uid,v.destination_id);
    SELECT coalesce(range_agg(p.period),'{}') INTO covered
      FROM public.study_sessions s CROSS JOIN LATERAL unnest(coalesce(s.study_periods,tstzmultirange(tstzrange(s.created_at-make_interval(secs=>s.duration_seconds),s.created_at,'[)')))) p(period)
      WHERE s.user_id=_uid AND s.duration_seconds>0;
    periods:=periods-covered;
    SELECT coalesce(range_agg(c.period),'{}') INTO covered FROM public.study_flight_study_credits c WHERE c.user_id=_uid;
    periods:=periods-covered;
    FOR w IN SELECT unnest(periods) LOOP
      stamp:=lower(w);
      WHILE stamp+interval '1 second'<=upper(w) LOOP
        -- Extend a contiguous receipt rather than create one history row per poll.
        SELECT c.session_id,lower(c.period) INTO sid,chunk_start
          FROM public.study_flight_study_credits c JOIN public.study_sessions s ON s.id=c.session_id
          WHERE c.user_id=_uid AND c.destination_id=v.destination_id AND upper(c.period)=stamp
            AND upper(c.period)-lower(c.period)<interval '12 hours'
          LIMIT 1 FOR UPDATE OF c;
        IF FOUND THEN
          until_at:=least(upper(w),chunk_start+interval '12 hours');
          until_at:=stamp+make_interval(secs=>floor(extract(epoch FROM until_at-stamp)));
          UPDATE public.study_flight_study_credits SET period=tstzrange(chunk_start,until_at,'[)') WHERE session_id=sid;
          UPDATE public.study_sessions SET duration_seconds=extract(epoch FROM until_at-chunk_start)::integer,created_at=until_at WHERE id=sid;
        ELSE
          until_at:=least(upper(w),stamp+interval '12 hours');
          until_at:=stamp+make_interval(secs=>floor(extract(epoch FROM until_at-stamp)));
          INSERT INTO public.study_flight_study_credits(user_id,destination_id,period)
            VALUES(_uid,v.destination_id,tstzrange(stamp,until_at,'[)')) RETURNING session_id INTO sid;
          INSERT INTO public.study_sessions(id,user_id,subject,mission,duration_seconds,points,mission_completed,created_at,flight_credit_id)
            VALUES(sid,_uid,'general','Study flight · '||v.destination_id,extract(epoch FROM until_at-stamp)::integer,0,true,until_at,sid);
        END IF;
        added_seconds:=added_seconds+extract(epoch FROM until_at-stamp)::integer;
        stamp:=until_at;
      END LOOP;
    END LOOP;
  END LOOP;
  RETURN jsonb_build_object('pointsAdded',added_points,'studySecondsAdded',added_seconds);
END $$;

CREATE OR REPLACE FUNCTION public.study_flight_snapshot_internal(_uid uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object('userId', _uid, 'serverNow', extract(epoch FROM now())*1000,
    'journeys', coalesce((SELECT jsonb_agg(q.data ORDER BY (q.data->>'startedAt')::numeric DESC) FROM (
      SELECT f.plan || jsonb_build_object(
        'id', f.id, 'studentId', _uid, 'hostId', f.owner_id,
        'startedAt', extract(epoch FROM f.started_at)*1000,
        'arrivalAt', extract(epoch FROM f.arrival_at)*1000,
        'pausedAt', extract(epoch FROM f.paused_at)*1000, 'pausedMs', f.paused_ms,
        'checkInAt', extract(epoch FROM f.check_in_at)*1000,
        'arrivalSeenAt', extract(epoch FROM v.arrival_seen_at)*1000,
        'status', CASE WHEN f.paused_at IS NULL AND f.arrival_at <= now() THEN 'arrived' ELSE 'in_flight' END,
        'visaSoldAt', extract(epoch FROM v.sold_at)*1000, 'visaAwardedAt', extract(epoch FROM v.visa_awarded_at)*1000, 'canSell', false, 'legacy', false,
        'passengers', CASE WHEN f.paused_at IS NULL AND f.arrival_at <= now() THEN '[]'::jsonb ELSE (
          SELECT coalesce(jsonb_agg(jsonb_build_object('userId', people.user_id,
            'displayName', coalesce(p.display_name, 'Student'), 'gender', p.gender,
            'character', p.character, 'status', people.status, 'seatNumber', people.seat_number
          ) ORDER BY people.seat_number), '[]'::jsonb)
          FROM (SELECT f.owner_id AS user_id, 'accepted'::text AS status, 0 AS seat_number
            UNION ALL SELECT m.user_id, m.status, m.seat_number FROM public.study_flight_members m
            WHERE m.flight_id = f.id AND (m.status = 'accepted' OR f.owner_id = _uid)) people
          LEFT JOIN public.profiles p ON p.user_id = people.user_id
        ) END
      ) AS data
      FROM public.study_flight_visits v JOIN public.study_flights f ON f.id = v.flight_id
      WHERE v.user_id = _uid
      UNION ALL
      SELECT v.legacy_data || jsonb_build_object('studentId', _uid, 'destinationId', v.destination_id,
        'legacy', true, 'canSell', false, 'visaAwardedAt', extract(epoch FROM v.visa_awarded_at)*1000, 'visaSoldAt', null, 'passengers', '[]'::jsonb)
      FROM public.study_flight_visits v WHERE v.user_id = _uid AND v.legacy_data IS NOT NULL
    ) q), '[]'::jsonb),
    'invitations', public.study_flight_inbox_internal(_uid));
$$;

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
  IF _action NOT IN ('inbox', 'state', 'sell') THEN
    PERFORM public.pause_due_study_flights_internal(_uid);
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
