-- Count flight focus within the same eligibility window as timer focus.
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

    UNION ALL

    -- A flight can start before an entrant joins. Credit the portion after
    -- both the contest start and the entrant's recorded join time.
    SELECT m.user_id,
      greatest(lower(c.period), m.joined_at, contest.starts_at) AS begins,
      least(upper(c.period), cutoff) AS finishes
    FROM public.eidiytak_members m
    JOIN public.study_flight_study_credits c ON c.user_id = m.user_id
    WHERE m.joined_at <= cutoff
      AND lower(c.period) < cutoff
      AND upper(c.period) > greatest(m.joined_at, contest.starts_at)
      AND isfinite(lower(c.period)) AND isfinite(upper(c.period))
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

-- Rebuild current standings using the same lock as live reads and finalization.
-- Range aggregation merges overlapping flight and timer focus before ranking.
DO $$
BEGIN
  PERFORM pg_advisory_xact_lock(20261215, 100);
  PERFORM public.refresh_eidiytak_results(clock_timestamp());
END;
$$;
