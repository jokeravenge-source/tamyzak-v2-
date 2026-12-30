-- Full rollback is permitted BEFORE event start ONLY (no affected student
-- scores). Do not run after event begins: removing earned credits would be unfair.
-- After event begins an emergency stop may drop the four capture triggers, but
-- retain the evidence and scoring function and reconcile missing intervals
-- before finalization. Do not run an emergency stop without owner approval.
DO $guard$
BEGIN
  IF clock_timestamp() >= '2026-12-30 15:00+00'::timestamptz THEN
    RAISE EXCEPTION 'Room bonus rollback forbidden after event start; preserve earned evidence';
  END IF;
END;
$guard$;
DROP TRIGGER IF EXISTS eidiytak_room_bonus_membership ON public.study_room_members;
DROP TRIGGER IF EXISTS eidiytak_room_bonus_enrolment ON public.eidiytak_members;
DROP TRIGGER IF EXISTS eidiytak_room_bonus_room_state ON public.study_rooms;
DROP TRIGGER IF EXISTS eidiytak_room_bonus_presence ON public.active_sessions;
CREATE OR REPLACE FUNCTION public.refresh_eidiytak_results(_at timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
  ), recorded_totals AS (
    SELECT m.user_id, floor(sum(extract(epoch FROM upper(span.period) - lower(span.period))))::integer AS seconds,
      max(upper(span.period)) AS reached_at
    FROM merged m
    CROSS JOIN LATERAL unnest(m.periods) span(period)
    GROUP BY m.user_id
  ), corrections AS (
    SELECT h.user_id, sum(h.seconds)::integer AS seconds, max(h.approved_at) AS reached_at
    FROM public.study_hour_corrections h
    JOIN public.eidiytak_members m ON m.user_id = h.user_id
    WHERE h.contest_starts_at = contest.starts_at
      AND m.joined_at <= h.approved_at AND h.approved_at <= cutoff
    GROUP BY h.user_id
  ), totals AS (
    SELECT coalesce(r.user_id, c.user_id) AS user_id,
      (coalesce(r.seconds, 0) + coalesce(c.seconds, 0))::integer AS seconds,
      greatest(r.reached_at, c.reached_at) AS reached_at
    FROM recorded_totals r FULL OUTER JOIN corrections c ON r.user_id = c.user_id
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
$function$;
REVOKE ALL ON FUNCTION public.refresh_eidiytak_results(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_eidiytak_results(timestamptz) TO service_role;
-- Retain evidence for audit; do not destroy any recorded rows.
