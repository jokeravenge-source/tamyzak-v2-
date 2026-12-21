-- Daily standings for the Baghdad day that just ended. This does not change
-- timer, room, flight, reward, or challenge behaviour.
CREATE TABLE IF NOT EXISTS public.session_daily_rank_days (
  day date PRIMARY KEY,
  captured_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS public.session_daily_rank_entries (
  day date NOT NULL REFERENCES public.session_daily_rank_days(day) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  seconds integer NOT NULL CHECK (seconds BETWEEN 1 AND 86400),
  place integer NOT NULL CHECK (place > 0),
  PRIMARY KEY (day, user_id)
);
CREATE INDEX IF NOT EXISTS session_daily_rank_entries_place_idx ON public.session_daily_rank_entries (day, place, user_id);
CREATE INDEX IF NOT EXISTS session_daily_rank_entries_user_idx ON public.session_daily_rank_entries (user_id);
ALTER TABLE public.session_daily_rank_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_daily_rank_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.session_daily_rank_days, public.session_daily_rank_entries FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.capture_session_daily_ranks(_at timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _day date := (_at AT TIME ZONE 'Asia/Baghdad')::date - 1;
  _start timestamptz := _day::timestamp AT TIME ZONE 'Asia/Baghdad';
  _end timestamptz := (_day + 1)::timestamp AT TIME ZONE 'Asia/Baghdad';
BEGIN
  IF NOT pg_catalog.pg_try_advisory_xact_lock(20261221, 754) THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.session_daily_rank_days WHERE day = _day) THEN RETURN false; END IF;

  -- The existing timer job can run in either order at 00:00. Never publish
  -- standings while a timer for the day is still waiting to be saved.
  IF EXISTS (
    SELECT 1 FROM public.study_timer_leases
    WHERE started_at < _end AND expires_at > _start AND expires_at <= _end
  ) THEN RETURN false; END IF;

  INSERT INTO public.session_daily_rank_days(day, captured_at) VALUES (_day, _at);
  WITH recorded AS (
    SELECT s.user_id, p.period
    FROM public.study_sessions s
    JOIN public.study_timer_focus f ON f.session_id = s.id
    CROSS JOIN LATERAL unnest(f.periods) AS p(period)
    WHERE s.created_at >= _start AND s.created_at <= _end
      AND p.period && tstzrange(_start, _end, '[)')
    UNION ALL
    SELECT c.user_id, c.period
    FROM public.study_flight_study_credits c
    WHERE c.period && tstzrange(_start, _end, '[)')
  ), merged AS (
    SELECT user_id, range_agg(period * tstzrange(_start, _end, '[)')) AS spans
    FROM recorded
    GROUP BY user_id
  ), totals AS (
    SELECT user_id, floor(sum(extract(epoch FROM upper(span) - lower(span))))::integer AS seconds
    FROM merged CROSS JOIN LATERAL unnest(spans) AS p(span)
    GROUP BY user_id
  )
  INSERT INTO public.session_daily_rank_entries (day, user_id, seconds, place)
  SELECT _day, user_id, seconds, rank() OVER (ORDER BY seconds DESC)::integer
  FROM totals WHERE seconds > 0;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_session_daily_ranks()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _uid uuid := auth.uid();
  _day date := (now() AT TIME ZONE 'Asia/Baghdad')::date - 1;
  _captured timestamptz;
  _leaders jsonb;
  _own jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not authenticated' USING ERRCODE = '28000'; END IF;
  SELECT captured_at INTO _captured FROM public.session_daily_rank_days WHERE day = _day;
  IF _captured IS NOT NULL THEN
    SELECT coalesce(jsonb_agg(to_jsonb(leader) ORDER BY leader.place, leader.username), '[]'::jsonb)
    INTO _leaders
    FROM (
      SELECT e.place, e.seconds, p.username
      FROM public.session_daily_rank_entries e
      JOIN public.profiles p ON p.user_id = e.user_id
      WHERE e.day = _day AND e.place <= 10
        AND p.show_study_hours IS TRUE AND p.username IS NOT NULL
      ORDER BY e.place, p.username
      LIMIT 10
    ) AS leader;
    SELECT jsonb_build_object('place', place, 'seconds', seconds) INTO _own
    FROM public.session_daily_rank_entries WHERE day = _day AND user_id = _uid;
  END IF;
  RETURN jsonb_build_object('day', _day, 'ready', _captured IS NOT NULL,
    'leaders', coalesce(_leaders, '[]'::jsonb), 'own', _own);
END;
$$;

REVOKE ALL ON FUNCTION public.capture_session_daily_ranks(timestamptz), public.get_session_daily_ranks()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_session_daily_ranks() TO authenticated;

-- Use the Baghdad clock inside the job instead of assuming the cron host's timezone.
-- A deduplicated retry each minute accommodates the existing timer auto-save job.
SELECT cron.schedule('tamayzak-session-daily-ranks', '* * * * *',
  format(
    'SELECT public.capture_session_daily_ranks(clock_timestamp()) WHERE clock_timestamp() >= %L::timestamptz;',
    (((now() AT TIME ZONE 'Asia/Baghdad')::date + 1)::timestamp AT TIME ZONE 'Asia/Baghdad')
  )
)
WHERE NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'tamayzak-session-daily-ranks');
