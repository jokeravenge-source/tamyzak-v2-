CREATE TABLE public.eidiytak_members (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE public.eidiytak_results (
  user_id uuid PRIMARY KEY REFERENCES public.eidiytak_members(user_id) ON DELETE CASCADE,
  seconds integer NOT NULL CHECK (seconds > 0),
  place integer NOT NULL CHECK (place > 0)
);
CREATE INDEX eidiytak_results_place_idx ON public.eidiytak_results (place, user_id);

CREATE TABLE public.eidiytak_contest (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  refreshed_at timestamptz,
  finalized_at timestamptz
);
INSERT INTO public.eidiytak_contest (starts_at, ends_at)
VALUES ('2026-12-15 00:00+03', '2027-01-01 00:00+03');

ALTER TABLE public.eidiytak_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eidiytak_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eidiytak_contest ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.eidiytak_members, public.eidiytak_results, public.eidiytak_contest
  FROM PUBLIC, anon, authenticated;

-- Internal cache. Refreshes and finalization acquire the same transaction lock.
CREATE FUNCTION public.refresh_eidiytak_results(_at timestamptz)
RETURNS void LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  contest public.eidiytak_contest%ROWTYPE;
  cutoff timestamptz;
BEGIN
  SELECT * INTO STRICT contest FROM public.eidiytak_contest;
  IF contest.finalized_at IS NOT NULL THEN RETURN; END IF;
  cutoff := least(contest.ends_at, _at);
  DELETE FROM public.eidiytak_results;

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
  )
  INSERT INTO public.eidiytak_results (user_id, seconds, place)
  SELECT user_id, seconds, rank() OVER (ORDER BY seconds DESC, reached_at ASC)::integer
  FROM totals
  WHERE seconds > 0;

  UPDATE public.eidiytak_contest SET refreshed_at = _at;
END;
$$;

CREATE FUNCTION public.get_eidiytak(_include_board boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  caller uuid := auth.uid();
  checked_at timestamptz := clock_timestamp();
  contest public.eidiytak_contest%ROWTYPE;
  mine public.eidiytak_results%ROWTYPE;
  leaders jsonb := '[]';
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  SELECT * INTO STRICT contest FROM public.eidiytak_contest;
  IF _include_board THEN
    IF checked_at >= contest.starts_at AND contest.finalized_at IS NULL
      AND (contest.refreshed_at IS NULL OR contest.refreshed_at <= checked_at - interval '1 minute')
      AND pg_try_advisory_xact_lock(20261215, 100) THEN
      SELECT * INTO STRICT contest FROM public.eidiytak_contest;
      IF contest.refreshed_at IS NULL OR contest.refreshed_at <= checked_at - interval '1 minute' THEN
        PERFORM public.refresh_eidiytak_results(checked_at);
        SELECT * INTO STRICT contest FROM public.eidiytak_contest;
      END IF;
    END IF;
    SELECT * INTO mine FROM public.eidiytak_results WHERE user_id = caller;
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'place', r.place, 'seconds', r.seconds, 'mine', r.user_id = caller,
      'name', left(nullif(btrim(p.display_name), ''), 70)
    ) ORDER BY r.place, r.user_id), '[]') INTO leaders
    FROM (
      SELECT * FROM public.eidiytak_results ORDER BY place, user_id LIMIT 30
    ) r
    LEFT JOIN public.profiles p ON p.user_id = r.user_id;
  END IF;
  RETURN jsonb_build_object(
    'phase', CASE
      WHEN contest.finalized_at IS NOT NULL THEN 'final'
      WHEN checked_at >= contest.ends_at THEN 'review'
      WHEN checked_at < contest.starts_at THEN 'upcoming'
      ELSE 'open'
    END,
    'startsAt', contest.starts_at, 'endsAt', contest.ends_at,
    'joined', EXISTS (SELECT FROM public.eidiytak_members WHERE user_id = caller),
    'entrantCount', CASE WHEN _include_board THEN (SELECT count(*) FROM public.eidiytak_members) ELSE 0 END,
    'seconds', coalesce(mine.seconds, 0), 'place', mine.place,
    'leaders', leaders,
    'tiedFirst', _include_board AND (SELECT count(*) FROM public.eidiytak_results WHERE place = 1) > 1
  );
END;
$$;

CREATE FUNCTION public.join_eidiytak()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  caller uuid := auth.uid();
  checked_at timestamptz := clock_timestamp();
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  IF NOT EXISTS (SELECT FROM public.profiles WHERE user_id = caller)
    OR public.has_role(caller, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'eidiytak_student_required';
  END IF;
  IF NOT EXISTS (SELECT FROM public.eidiytak_contest WHERE checked_at >= starts_at AND checked_at < ends_at) THEN
    RAISE EXCEPTION 'eidiytak_registration_closed';
  END IF;
  INSERT INTO public.eidiytak_members (user_id, joined_at)
  VALUES (caller, checked_at) ON CONFLICT (user_id) DO NOTHING;
  RETURN public.get_eidiytak(true);
END;
$$;

CREATE FUNCTION public.finalize_eidiytak()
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
    UPDATE public.eidiytak_contest SET finalized_at = checked_at;
  END IF;
  RETURN public.get_eidiytak(true);
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_eidiytak_results(timestamptz), public.get_eidiytak(boolean),
  public.join_eidiytak(), public.finalize_eidiytak() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_eidiytak(boolean), public.join_eidiytak(),
  public.finalize_eidiytak() TO authenticated;
