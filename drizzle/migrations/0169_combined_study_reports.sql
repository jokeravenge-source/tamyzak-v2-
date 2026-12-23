-- Combined four-hour DHS study report. Requires the Telegram study timer
-- migration first. No public names, scheduled posts or rewards are introduced.
BEGIN;

CREATE OR REPLACE FUNCTION public._combined_study_report_rows(_window_end timestamptz)
RETURNS TABLE (
  identity_key text,
  total_seconds integer,
  website_seconds integer,
  telegram_seconds integer,
  overlap_seconds integer,
  subjects text[]
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _local_end timestamp;
  _window_start timestamptz;
  _window tstzrange;
BEGIN
  -- Only complete, non-overlapping Baghdad blocks (00:00, 04:00, ... 20:00).
  IF _window_end IS NULL OR NOT isfinite(_window_end) OR _window_end > statement_timestamp() THEN
    RAISE EXCEPTION 'invalid_report_cutoff' USING ERRCODE = '22023';
  END IF;
  _local_end := _window_end AT TIME ZONE 'Asia/Baghdad';
  IF _local_end <> date_trunc('hour', _local_end)
    OR extract(hour FROM _local_end)::integer % 4 <> 0 THEN
    RAISE EXCEPTION 'invalid_report_cutoff' USING ERRCODE = '22023';
  END IF;
  _window_start := (_local_end - interval '4 hours') AT TIME ZONE 'Asia/Baghdad';
  _window := tstzrange(_window_start, _window_end, '[)');

  RETURN QUERY
  WITH recorded AS (
    -- Finished timers: authoritative recorded focus, not the enclosing clock
    -- or a duration-only row. A timer may have been saved after the cutoff.
    SELECT 'w:' || s.user_id::text AS person, 'website'::text AS source,
           s.subject, p.period
    FROM public.study_timer_focus f
    JOIN public.study_sessions s ON s.id = f.session_id
    CROSS JOIN LATERAL unnest(f.periods) AS p(period)
    WHERE f.periods && tstzmultirange(_window) AND p.period && _window
    UNION ALL
    -- Ongoing website timers contribute only the accepted checkpoint spans.
    -- Never project a running timer to wall-clock time; that includes pauses,
    -- offline gaps and breaks. Legacy leases without range data contribute none.
    SELECT 'w:' || l.user_id::text, 'website'::text, a.subject,
           p.period * tstzrange(l.started_at, greatest(l.started_at,
             least(l.expires_at, coalesce(l.last_checkpoint_at, statement_timestamp()), statement_timestamp())), '[)')
    FROM public.study_timer_leases l
    LEFT JOIN public.active_sessions a ON a.user_id = l.user_id AND a.started_at = l.started_at
    CROSS JOIN LATERAL unnest(l.focus_periods) AS p(period)
    WHERE l.started_at < _window_end AND l.expires_at > _window_start
      AND p.period && _window
    UNION ALL
    -- Use the existing verified flight credits only, not flight itinerary time.
    SELECT 'w:' || c.user_id::text, 'website'::text, 'flight'::text, c.period
    FROM public.study_flight_study_credits c
    WHERE c.period && _window
    UNION ALL
    -- At start the bot records verified web-account linkage (if present).
    -- Never infer a match merely from a displayed name, username or later link.
    -- Report timer time, not proof of physical attention; stop and focus-end cap
    -- the span. Planned rest is not study time.
    SELECT CASE WHEN t.website_user_id IS NOT NULL THEN 'w:' || t.website_user_id::text
                ELSE 't:' || t.telegram_id::text END,
           'telegram'::text, t.subject,
           tstzrange(t.started_at, greatest(t.started_at, least(
             t.planned_focus_end_at, coalesce(t.ended_at, t.planned_focus_end_at), _window_end)), '[)')
    FROM public.telegram_study_sessions t
    WHERE t.started_at < _window_end AND t.planned_focus_end_at > _window_start
  ), clipped AS (
    SELECT r.person, r.source, r.period * _window AS span,
      CASE WHEN lower(btrim(r.subject)) IN (
        'physics','chemistry','biology','math','arabic','english','english_literature',
        'french','islamic','general','flight'
      ) THEN lower(btrim(r.subject)) ELSE 'general' END AS label
    FROM recorded r
    WHERE r.period && _window AND NOT lower_inf(r.period) AND NOT upper_inf(r.period)
      AND isfinite(lower(r.period)) AND isfinite(upper(r.period))
  ), merged AS (
    SELECT c.person, range_agg(c.span) AS all_spans,
      range_agg(c.span) FILTER (WHERE c.source = 'website') AS web_spans,
      range_agg(c.span) FILTER (WHERE c.source = 'telegram') AS bot_spans,
      array_agg(DISTINCT c.label ORDER BY c.label) AS subject_labels
    FROM clipped c WHERE NOT isempty(c.span)
    GROUP BY c.person
  ), totals AS (
    SELECT m.person, m.subject_labels,
      (SELECT coalesce(floor(sum(extract(epoch FROM upper(p) - lower(p)))), 0)::integer
        FROM unnest(m.all_spans) p) AS combined,
      (SELECT coalesce(floor(sum(extract(epoch FROM upper(p) - lower(p)))), 0)::integer
        FROM unnest(m.web_spans) p) AS web,
      (SELECT coalesce(floor(sum(extract(epoch FROM upper(p) - lower(p)))), 0)::integer
        FROM unnest(m.bot_spans) p) AS bot,
      (SELECT coalesce(floor(sum(extract(epoch FROM upper(p) - lower(p)))), 0)::integer
        FROM unnest(m.web_spans * m.bot_spans) p) AS overlap
    FROM merged m
  )
  SELECT t.person, t.combined, t.web, t.bot, t.overlap, t.subject_labels
  FROM totals t WHERE t.combined > 0;
END;
$$;

-- Private reporting is intentionally a separate RPC with no client grants.
-- It returns the exact saved Telegram display name when a bot span contributes,
-- otherwise the website display name. Raw Telegram IDs, UUIDs, usernames,
-- phone/contact details and membership data are not exported. Identical names
-- are not merged, and the explicit row position makes ties distinguishable.
CREATE OR REPLACE FUNCTION public.get_combined_study_report_private(_window_end timestamptz)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _report jsonb;
BEGIN
  WITH participants AS MATERIALIZED (
    SELECT * FROM public._combined_study_report_rows(_window_end)
  ), bot_names AS (
    SELECT DISTINCT ON (identity_key)
      CASE WHEN t.website_user_id IS NOT NULL THEN 'w:' || t.website_user_id::text
           ELSE 't:' || t.telegram_id::text END AS identity_key,
      t.telegram_display_name
    FROM public.telegram_study_sessions t
    WHERE t.started_at < _window_end
      AND t.planned_focus_end_at > _window_end - interval '4 hours'
      AND least(t.planned_focus_end_at, coalesce(t.ended_at, t.planned_focus_end_at), _window_end)
          > greatest(t.started_at, _window_end - interval '4 hours')
    ORDER BY identity_key, t.started_at DESC, t.id DESC
  ), named AS (
    SELECT p.identity_key, p.total_seconds, p.website_seconds, p.telegram_seconds, p.overlap_seconds, p.subjects,
      coalesce(nullif(btrim(bot.telegram_display_name), ''), nullif(btrim(w.display_name), ''), 'طالب') AS display_name
    FROM participants p
    LEFT JOIN public.profiles w
      ON w.user_id = CASE WHEN left(p.identity_key, 2) = 'w:' THEN substring(p.identity_key FROM 3)::uuid END
    LEFT JOIN bot_names bot ON bot.identity_key = p.identity_key
  ), ranked AS (
    SELECT n.*, rank() OVER (ORDER BY n.total_seconds DESC)::integer AS place,
      row_number() OVER (ORDER BY n.total_seconds DESC, n.identity_key)::integer AS student_number
    FROM named n
  )
  SELECT jsonb_build_object(
    'window_start', _window_end - interval '4 hours',
    'window_end', _window_end,
    'as_of', statement_timestamp(),
    'participants', count(*),
    'seconds', coalesce(sum(r.total_seconds), 0),
    'rows', coalesce(jsonb_agg(jsonb_build_object(
      'student_number', r.student_number, 'place', r.place, 'display_name', r.display_name,
      'seconds', r.total_seconds, 'website_seconds', r.website_seconds,
      'telegram_seconds', r.telegram_seconds, 'overlap_seconds', r.overlap_seconds, 'subjects', r.subjects
    ) ORDER BY r.student_number), '[]'::jsonb)
  ) INTO _report FROM ranked r;
  RETURN _report;
END;
$$;

-- Safe choice for channel delivery: totals only, no student names, IDs,
-- profiles or row-level subjects. The caller suppresses small groups.
CREATE OR REPLACE FUNCTION public.get_combined_study_report_summary(_window_end timestamptz)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'window_start', _window_end - interval '4 hours',
    'window_end', _window_end,
    'as_of', statement_timestamp(),
    'participants', count(*),
    'seconds', coalesce(sum(p.total_seconds), 0)
  )
  FROM public._combined_study_report_rows(_window_end) p;
$$;

REVOKE ALL ON FUNCTION public._combined_study_report_rows(timestamptz),
  public.get_combined_study_report_private(timestamptz), public.get_combined_study_report_summary(timestamptz)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_combined_study_report_private(timestamptz),
  public.get_combined_study_report_summary(timestamptz) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
