CREATE OR REPLACE FUNCTION public.study_flights_action(_action text, _flight_id text DEFAULT NULL::text, _destination_id text DEFAULT NULL::text, _invitee_id uuid DEFAULT NULL::uuid, _accept boolean DEFAULT NULL::boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  flight public.study_flights%ROWTYPE;
  result jsonb;
  synced jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  -- Temporary owner-requested pause of new study flights until New Year midnight Baghdad.
  -- Existing flights, pause/resume, settlement and earned credits remain unchanged.
  IF clock_timestamp() >= TIMESTAMPTZ '2026-12-31 12:52:52+00'
     AND clock_timestamp() < TIMESTAMPTZ '2026-12-31 21:00:00+00'
     AND (_action = 'create' OR (_action = 'respond' AND _accept IS TRUE)) THEN
    RAISE EXCEPTION 'study_flights_temporarily_closed';
  END IF;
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
END $function$;
