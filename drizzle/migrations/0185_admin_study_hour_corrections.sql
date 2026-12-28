-- Administrative correction for genuinely lost study time without fabricated sessions or dates.
-- The timestamp is the approval time, not an asserted study interval.
CREATE TABLE IF NOT EXISTS public.study_hour_corrections (
  request_id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  seconds integer NOT NULL CHECK (seconds > 0 AND seconds <= 31536000),
  reason text NOT NULL CHECK (length(btrim(reason)) >= 8),
  approved_at timestamptz NOT NULL DEFAULT now() CHECK (isfinite(approved_at)),
  contest_starts_at timestamptz CHECK (contest_starts_at IS NULL OR isfinite(contest_starts_at))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS study_hour_corrections_user_idx ON public.study_hour_corrections (user_id);
--> statement-breakpoint
ALTER TABLE public.study_hour_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_hour_corrections FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.study_hour_corrections FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.study_hour_corrections TO service_role;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.public_student_profile(_user_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'user_id', _user_id,
    'display_name', COALESCE((SELECT p.display_name FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1), 'Student'),
    'username', (SELECT p.username FROM public.profiles p WHERE p.user_id = _user_id),
    'gender', (SELECT p.gender FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1),
    'character', (SELECT p.character FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1),
    'bio', (SELECT p.bio FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1),
    'socials', COALESCE((SELECT p.socials FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1), '{}'::jsonb),
    'show_study_hours', COALESCE((SELECT p.show_study_hours FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1), true),
    'lifetime_points', COALESCE((SELECT up.lifetime_points FROM public.user_progress up WHERE up.user_id = _user_id), 0),
    'current_streak', COALESCE((SELECT up.current_streak FROM public.user_progress up WHERE up.user_id = _user_id), 0),
    'longest_streak', COALESCE((SELECT up.longest_streak FROM public.user_progress up WHERE up.user_id = _user_id), 0),
    'total_seconds', CASE
      WHEN COALESCE((SELECT p.show_study_hours FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1), true)
      THEN COALESCE((SELECT SUM(s.duration_seconds) FROM public.study_sessions s WHERE s.user_id = _user_id), 0)
           + COALESCE((SELECT SUM(h.seconds) FROM public.study_hour_corrections h WHERE h.user_id = _user_id), 0)
      ELSE NULL END
  )
$function$;
--> statement-breakpoint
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
--> statement-breakpoint
-- Explicit execution grants preserve the existing production restrictions.
REVOKE ALL ON FUNCTION public.refresh_eidiytak_results(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_eidiytak_results(timestamptz) TO service_role;
REVOKE ALL ON FUNCTION public.public_student_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.public_student_profile(uuid) TO authenticated, service_role;
