BEGIN;

CREATE TABLE IF NOT EXISTS public.study_timer_telegram_stops (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  timer_id uuid NOT NULL,
  run_started_at timestamptz NOT NULL,
  due_at timestamptz NOT NULL,
  reason text NOT NULL CHECK (reason IN ('pause', 'check_in', 'break', 'limit', 'saved', 'midnight', 'inactive', 'discarded')),
  resolved_at timestamptz,
  next_attempt_at timestamptz,
  telegram_message_id bigint,
  UNIQUE (timer_id, run_started_at)
);
ALTER TABLE public.study_timer_telegram_stops ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.study_timer_telegram_stops FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS study_timer_telegram_stops_due
  ON public.study_timer_telegram_stops (due_at, id) WHERE resolved_at IS NULL;

-- Plan the end of a focus run even if the student's tab closes. Only an accepted
-- ordered checkpoint can advance the plan. The old endpoint remains available.
CREATE OR REPLACE FUNCTION public.checkpoint_study_timer(
  _timer_id uuid, _subject text, _mission text, _elapsed_seconds integer, _is_running boolean,
  _focus_periods tstzmultirange, _mission_completed boolean, _sampled_at timestamptz,
  _notice_start timestamptz, _notice_end timestamptz, _notice_reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  uid uuid := auth.uid();
  timer public.study_timer_leases%ROWTYPE;
  last_sample timestamptz;
  result jsonb;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('study-flight-user:' || uid::text, 0));
  SELECT last_checkpoint_at INTO last_sample FROM public.study_timer_leases
    WHERE user_id = uid AND timer_id = _timer_id;
  result := public.checkpoint_study_timer(
    _timer_id, _subject, _mission, _elapsed_seconds, _is_running, _focus_periods, _mission_completed, _sampled_at
  );

  BEGIN
    IF _is_running AND (result->>'active')::boolean AND
      _notice_reason IN ('check_in', 'break', 'limit') AND
      _notice_end > _notice_start AND _notice_end <= _notice_start + interval '2 hours' THEN
      SELECT * INTO timer FROM public.study_timer_leases WHERE user_id = uid AND timer_id = _timer_id;
      IF timer.last_checkpoint_at IS DISTINCT FROM last_sample AND
        _notice_start BETWEEN timer.started_at - interval '3 seconds' AND timer.last_checkpoint_at + interval '3 seconds' AND
        _notice_end > timer.last_checkpoint_at AND
        EXISTS (SELECT 1 FROM public.telegram_verifications WHERE user_id = uid AND verified AND telegram_user_id > 0) THEN
        -- A newly accepted start implies the previous run already stopped.
        UPDATE public.study_timer_telegram_stops
        SET due_at = clock_timestamp() + interval '15 seconds', reason = 'pause'
        WHERE timer_id = _timer_id AND run_started_at < greatest(_notice_start, timer.started_at)
          AND resolved_at IS NULL AND due_at > _notice_start + interval '2 seconds'
          AND reason IN ('check_in', 'break', 'limit');

        INSERT INTO public.study_timer_telegram_stops AS queued (user_id, timer_id, run_started_at, due_at, reason)
        VALUES (uid, _timer_id, greatest(_notice_start, timer.started_at), _notice_end, _notice_reason)
        ON CONFLICT (timer_id, run_started_at) DO UPDATE SET due_at = excluded.due_at, reason = excluded.reason
          WHERE queued.resolved_at IS NULL AND queued.reason IN ('check_in', 'break', 'limit')
            AND queued.due_at > clock_timestamp()
            AND (queued.due_at, queued.reason) IS DISTINCT FROM (excluded.due_at, excluded.reason);
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Could not plan the study timer Telegram alert (%).', SQLSTATE;
  END;
  RETURN result;
END $$;

-- Legacy clients can still report a pause through regular presence updates.
CREATE OR REPLACE FUNCTION public.queue_study_timer_telegram_pause() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  lease_id uuid;
  pending public.study_timer_telegram_stops%ROWTYPE;
BEGIN
  SELECT timer_id INTO lease_id FROM public.study_timer_leases
    WHERE user_id = NEW.user_id AND started_at = NEW.started_at AND expires_at > clock_timestamp();
  IF lease_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.telegram_verifications WHERE user_id = NEW.user_id AND verified AND telegram_user_id > 0
  ) THEN RETURN NEW; END IF;

  SELECT * INTO pending FROM public.study_timer_telegram_stops
    WHERE timer_id = lease_id ORDER BY run_started_at DESC LIMIT 1 FOR UPDATE;
  IF FOUND AND pending.due_at >= OLD.last_seen_at THEN
    IF pending.resolved_at IS NULL AND pending.reason IN ('check_in', 'break', 'limit')
      AND pending.due_at > NEW.last_seen_at + interval '2 seconds' THEN
      UPDATE public.study_timer_telegram_stops SET reason = 'pause', due_at = NEW.last_seen_at + interval '15 seconds'
        WHERE id = pending.id;
    END IF;
  ELSE
    INSERT INTO public.study_timer_telegram_stops (user_id, timer_id, run_started_at, due_at, reason)
    VALUES (NEW.user_id, lease_id, OLD.last_seen_at, NEW.last_seen_at + interval '15 seconds', 'pause')
    ON CONFLICT (timer_id, run_started_at) DO NOTHING;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Could not queue the study timer pause alert (%).', SQLSTATE;
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER study_timer_telegram_on_pause
AFTER UPDATE OF is_running ON public.active_sessions FOR EACH ROW
WHEN (OLD.is_running IS TRUE AND NEW.is_running IS FALSE AND OLD.started_at = NEW.started_at)
EXECUTE FUNCTION public.queue_study_timer_telegram_pause();

CREATE OR REPLACE FUNCTION public.queue_study_timer_telegram_end() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  saved_reason text;
  ended_at timestamptz := clock_timestamp();
BEGIN
  -- The receipt is already written when the timer was saved. Replace a
  -- tentative stop immediately before the save with the final result.
  UPDATE public.study_timer_telegram_stops SET resolved_at = ended_at
    WHERE timer_id = OLD.timer_id AND resolved_at IS NULL AND due_at >= ended_at - interval '2 seconds';
  IF NOT EXISTS (
    SELECT 1 FROM public.telegram_verifications WHERE user_id = OLD.user_id AND verified AND telegram_user_id > 0
  ) THEN RETURN OLD; END IF;
  SELECT f.end_reason INTO saved_reason FROM public.study_timer_focus f
    JOIN public.study_sessions s ON s.id = f.session_id
    WHERE s.id = OLD.timer_id AND s.user_id = OLD.user_id;

  INSERT INTO public.study_timer_telegram_stops (user_id, timer_id, run_started_at, due_at, reason)
  VALUES (OLD.user_id, OLD.timer_id, 'infinity', ended_at,
    CASE saved_reason WHEN 'manual' THEN 'saved' ELSE coalesce(saved_reason, 'discarded') END)
  ON CONFLICT (timer_id, run_started_at) DO NOTHING;
  RETURN OLD;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Could not queue the study timer end alert (%).', SQLSTATE;
  RETURN OLD;
END $$;

CREATE OR REPLACE TRIGGER study_timer_telegram_on_end
AFTER DELETE ON public.study_timer_leases FOR EACH ROW
EXECUTE FUNCTION public.queue_study_timer_telegram_end();

-- The existing session-telegram cron authenticates before calling this RPC.
-- Reserve atomically: if Telegram might have accepted a message we do not resend.
CREATE OR REPLACE FUNCTION public.claim_study_timer_telegram_stops()
RETURNS TABLE (id bigint, telegram_id bigint, reason text, claimed_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH ready AS (
    SELECT q.id FROM public.study_timer_telegram_stops q
    WHERE q.resolved_at IS NULL AND q.due_at <= now() AND coalesce(q.next_attempt_at, q.due_at) <= now()
    ORDER BY q.due_at, q.id LIMIT 12 FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE public.study_timer_telegram_stops q SET resolved_at = clock_timestamp()
    FROM ready WHERE q.id = ready.id
    RETURNING q.id, q.user_id, q.timer_id, q.due_at, q.reason, q.resolved_at
  )
  SELECT c.id, v.telegram_user_id, c.reason, c.resolved_at FROM claimed c
  JOIN public.telegram_verifications v ON v.user_id = c.user_id AND v.verified AND v.telegram_user_id > 0
  WHERE c.due_at > now() - interval '6 hours' AND (
    c.reason NOT IN ('check_in', 'break', 'limit') OR EXISTS (
      SELECT 1 FROM public.study_timer_leases WHERE timer_id = c.timer_id AND expires_at > c.due_at
    )
  );
$$;

REVOKE ALL ON FUNCTION public.checkpoint_study_timer(
  uuid, text, text, integer, boolean, tstzmultirange, boolean, timestamptz, timestamptz, timestamptz, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.checkpoint_study_timer(
  uuid, text, text, integer, boolean, tstzmultirange, boolean, timestamptz, timestamptz, timestamptz, text
) TO authenticated;
REVOKE ALL ON FUNCTION public.queue_study_timer_telegram_pause(), public.queue_study_timer_telegram_end(),
  public.claim_study_timer_telegram_stops() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_study_timer_telegram_stops() TO service_role;
GRANT SELECT (id, resolved_at), UPDATE (resolved_at, next_attempt_at, telegram_message_id)
  ON public.study_timer_telegram_stops TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
