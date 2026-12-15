CREATE OR REPLACE FUNCTION public.refresh_eidiytak_results(_at timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  contest public.eidiytak_contest%ROWTYPE;
  cutoff timestamptz;
BEGIN
  SELECT * INTO STRICT contest FROM public.eidiytak_contest;
  IF contest.finalized_at IS NOT NULL THEN RETURN; END IF;
  cutoff := least(contest.ends_at, _at);

  WITH clipped AS (
    SELECT m.user_id,
      greatest(lower(focus.period), m.joined_at, contest.starts_at) AS begins,
      least(upper(focus.period), s.created_at, cutoff) AS finishes
    FROM public.eidiytak_members m
    JOIN public.study_sessions s ON s.user_id = m.user_id
      AND s.created_at > greatest(contest.starts_at, m.joined_at)
      AND s.created_at <= cutoff
    JOIN public.study_timer_focus f ON f.session_id = s.id
    CROSS JOIN LATERAL unnest(f.periods) focus(period)
    WHERE NOT isempty(focus.period)
      AND isfinite(lower(focus.period)) AND isfinite(upper(focus.period))
  ), merged AS (
    SELECT user_id, range_agg(tstzrange(begins, finishes, '[)')) AS periods
    FROM clipped
    WHERE finishes > begins
    GROUP BY user_id
  ), totals AS (
    SELECT m.user_id, floor(sum(extract(epoch FROM upper(span.period) - lower(span.period))))::integer AS seconds,
      max(upper(span.period)) AS reached_at
    FROM merged m
    CROSS JOIN LATERAL unnest(m.periods) span(period)
    GROUP BY m.user_id
  ), ranked AS (
    SELECT user_id, seconds, rank() OVER (ORDER BY seconds DESC, reached_at ASC)::integer AS place
    FROM totals
    WHERE seconds > 0
  ), updated_scores AS (
    INSERT INTO public.eidiytak_results AS cached (user_id, seconds, place)
    SELECT user_id, seconds, place FROM ranked
    ON CONFLICT (user_id) DO UPDATE
      SET seconds = excluded.seconds, place = excluded.place
    WHERE (cached.seconds, cached.place) IS DISTINCT FROM (excluded.seconds, excluded.place)
  )
  -- Remove only cached entries that no longer have eligible study time.
  DELETE FROM public.eidiytak_results AS cached
  WHERE NOT EXISTS (SELECT 1 FROM ranked WHERE ranked.user_id = cached.user_id);

  UPDATE public.eidiytak_contest SET refreshed_at = _at WHERE singleton;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_eidiytak()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  caller uuid := auth.uid();
  contest public.eidiytak_contest%ROWTYPE;
  checked_at timestamptz;
BEGIN
  IF caller IS NULL OR public.has_role(caller, 'admin'::public.app_role) IS DISTINCT FROM true
    OR NOT EXISTS (SELECT FROM auth.users WHERE id = caller AND lower(email) = 'majs11@gmail.com') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  PERFORM pg_advisory_xact_lock(20261215, 100);
  checked_at := clock_timestamp();
  SELECT * INTO STRICT contest FROM public.eidiytak_contest;
  IF checked_at < contest.ends_at THEN RAISE EXCEPTION 'eidiytak_still_open'; END IF;
  IF contest.finalized_at IS NULL THEN
    -- At Baghdad midnight eligible leases become due. Wait for the timer
    -- saver to record them before taking the permanent results snapshot.
    IF EXISTS (
      SELECT FROM public.study_timer_leases l JOIN public.eidiytak_members m USING (user_id)
      WHERE l.started_at < contest.ends_at AND l.expires_at > greatest(m.joined_at, contest.starts_at)
    ) THEN RAISE EXCEPTION 'eidiytak_timers_pending'; END IF;
    PERFORM public.refresh_eidiytak_results(checked_at);
    IF (SELECT count(*) FROM public.eidiytak_results WHERE place = 1) > 1 THEN
      RAISE EXCEPTION 'eidiytak_tied_first';
    END IF;
    UPDATE public.eidiytak_contest SET finalized_at = checked_at WHERE singleton;
  END IF;
  RETURN public.get_eidiytak(true);
END;
$$;
