ALTER TABLE public.study_timer_leases ADD COLUMN last_checkpoint_at timestamptz;

CREATE FUNCTION public.checkpoint_study_timer(
  _timer_id uuid, _subject text, _mission text, _elapsed_seconds integer, _is_running boolean,
  _focus_periods tstzmultirange, _mission_completed boolean, _sampled_at timestamptz
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _uid uuid := auth.uid();
  _timer public.study_timer_leases%ROWTYPE;
  _at timestamptz;
  _sample timestamptz;
  _until timestamptz;
  _due boolean;
  _periods tstzmultirange;
  _elapsed integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || _uid::text, 0));
  _at := clock_timestamp();
  SELECT * INTO _timer FROM public.study_timer_leases WHERE user_id = _uid AND timer_id = _timer_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('active', false, 'saved', public.study_timer_receipt(_uid, _timer_id));
  END IF;

  _sample := CASE WHEN _sampled_at IS NOT NULL THEN least(greatest(_sampled_at, _timer.started_at), _at) END;
  _due := _timer.expires_at <= _at;
  _until := least(_timer.expires_at, _at, _sample);

  -- A delayed heartbeat must not overwrite the checkpoint sent on exit.
  -- A checkpoint made before the cutoff may still arrive before finalization.
  IF (_sample IS NULL OR _timer.last_checkpoint_at IS NULL OR _sample > _timer.last_checkpoint_at)
    AND (NOT _due OR _sample <= _timer.expires_at) THEN
    IF _focus_periods IS NOT NULL THEN
      _periods := _focus_periods * tstzmultirange(tstzrange(_timer.started_at, _until, '[)'));
      SELECT coalesce(floor(sum(extract(epoch FROM upper(p) - lower(p)))), 0)::integer
      INTO _elapsed FROM unnest(_periods) p;
    ELSE
      _elapsed := greatest(0, least(coalesce(_elapsed_seconds, 0), floor(extract(epoch FROM _until - _timer.started_at))::integer));
    END IF;

    UPDATE public.study_timer_leases
    SET expires_at = CASE WHEN _due THEN expires_at ELSE public.study_timer_expiration(started_at, _at) END,
      focus_periods = coalesce(_periods, focus_periods),
      mission_completed = coalesce(_mission_completed, mission_completed),
      last_checkpoint_at = coalesce(_sample, last_checkpoint_at)
    WHERE user_id = _uid AND timer_id = _timer_id;

    INSERT INTO public.active_sessions (user_id, subject, mission, started_at, last_seen_at, elapsed_seconds, is_running)
    VALUES (_uid, _subject, left(coalesce(_mission, ''), 200), _timer.started_at, _at, _elapsed, coalesce(_is_running, false))
    ON CONFLICT (user_id) DO UPDATE SET subject = excluded.subject, mission = excluded.mission,
      started_at = excluded.started_at, last_seen_at = excluded.last_seen_at,
      elapsed_seconds = excluded.elapsed_seconds, is_running = excluded.is_running;
  END IF;

  IF _due THEN
    PERFORM public.finalize_due_study_timer(_uid, _at);
    RETURN jsonb_build_object('active', false, 'saved', public.study_timer_receipt(_uid, _timer_id));
  END IF;
  RETURN jsonb_build_object('active', true, 'saved', NULL);
END $$;

-- Installed versions that still send the original heartbeat keep working.
CREATE OR REPLACE FUNCTION public.sync_study_timer(
  _timer_id uuid, _subject text, _mission text, _elapsed_seconds integer, _is_running boolean,
  _focus_periods tstzmultirange, _mission_completed boolean
) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT public.checkpoint_study_timer(
    _timer_id, _subject, _mission, _elapsed_seconds, _is_running, _focus_periods, _mission_completed, NULL
  );
$$;

REVOKE ALL ON FUNCTION public.checkpoint_study_timer(uuid, text, text, integer, boolean, tstzmultirange, boolean, timestamptz)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.checkpoint_study_timer(uuid, text, text, integer, boolean, tstzmultirange, boolean, timestamptz)
  TO authenticated;
