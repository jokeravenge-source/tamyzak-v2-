-- "Your Tamayzak 2026": owner-only yearly recap built from durable, timestamped records.
-- SECURITY DEFINER is required because flight study receipts, contest attempts,
-- paper reviews and contest/league enrolments have no owner SELECT policy.
-- The owner is derived only from auth.uid(); no user ID is ever accepted.

CREATE INDEX IF NOT EXISTS malazam_downloads_user_time_idx
  ON public.malazam_downloads (user_id, downloaded_at);
CREATE INDEX IF NOT EXISTS summaries_user_created_idx
  ON public.summaries (user_id, created_at);

CREATE OR REPLACE FUNCTION public.get_year_recap_2026()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  uid uuid := auth.uid();
  -- Calendar year 2026 in Asia/Baghdad (fixed UTC+3), half-open.
  y_start CONSTANT timestamptz := timestamptz '2026-01-01 00:00:00+03';
  y_end CONSTANT timestamptz := timestamptz '2027-01-01 00:00:00+03';
  right_now timestamptz := now();
  cutoff timestamptz;
  study jsonb;
  questions jsonb;
  flashcards jsonb;
  exams jsonb;
  compete jsonb;
  points jsonb;
  made jsonb;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'authentication_required' USING ERRCODE = '28000';
  END IF;
  cutoff := least(y_end, greatest(y_start, right_now));

  -- Study time: the challenge-window rule. Saved periods when present, otherwise the
  -- legacy window inferred from the save time and capped at 12 hours. Flight receipts
  -- are unioned and everything is merged, so a flight saved as a session counts once.
  WITH spans AS (
    SELECT s.id, s.subject,
      greatest(lower(p.span), y_start) AS a,
      least(upper(p.span), cutoff) AS b
    FROM public.study_sessions s
    CROSS JOIN LATERAL unnest(coalesce(s.study_periods, tstzmultirange(tstzrange(
      s.created_at - make_interval(secs => least(s.duration_seconds, 43200)), s.created_at, '[)')))) p(span)
    WHERE s.user_id = uid
      AND s.duration_seconds > 0
      AND s.created_at > y_start
      AND s.created_at <= right_now
      AND NOT isempty(p.span) AND isfinite(lower(p.span)) AND isfinite(upper(p.span))

    UNION ALL

    SELECT NULL::uuid, NULL::text,
      greatest(lower(c.period), y_start),
      least(upper(c.period), cutoff)
    FROM public.study_flight_study_credits c
    WHERE c.user_id = uid
      AND NOT isempty(c.period) AND isfinite(lower(c.period)) AND isfinite(upper(c.period))
      AND lower(c.period) < cutoff AND upper(c.period) > y_start
  ), merged AS (
    SELECT coalesce(range_agg(tstzrange(a, b, '[)')), '{}'::tstzmultirange) AS studied,
      count(DISTINCT id) AS sessions
    FROM spans WHERE b > a
  ), pieces AS (
    SELECT lower(r.span) AS a, upper(r.span) AS b
    FROM merged CROSS JOIN LATERAL unnest(merged.studied) r(span)
  ), days AS (
    SELECT d.day::date AS day,
      sum(extract(epoch FROM
        least(p.b, (d.day + interval '1 day') AT TIME ZONE 'Asia/Baghdad')
        - greatest(p.a, d.day AT TIME ZONE 'Asia/Baghdad'))) AS secs
    FROM pieces p
    CROSS JOIN LATERAL generate_series(
      date_trunc('day', p.a AT TIME ZONE 'Asia/Baghdad'),
      date_trunc('day', (p.b - interval '1 microsecond') AT TIME ZONE 'Asia/Baghdad'),
      interval '1 day') d(day)
    GROUP BY 1
  ), islands AS (
    SELECT day, day - (row_number() OVER (ORDER BY day))::integer AS grp FROM days
  ), streak AS (
    SELECT coalesce(max(run.n), 0) AS longest
    FROM (SELECT count(*) AS n FROM islands GROUP BY grp) run
  ), subject_ranges AS (
    SELECT subject, range_agg(tstzrange(a, b, '[)')) AS studied
    FROM spans WHERE b > a AND subject IS NOT NULL GROUP BY subject
  ), subject_totals AS (
    SELECT g.subject, floor(sum(extract(epoch FROM upper(r.span) - lower(r.span))))::bigint AS secs
    FROM subject_ranges g CROSS JOIN LATERAL unnest(g.studied) r(span)
    GROUP BY g.subject
  )
  SELECT jsonb_build_object(
    'seconds', coalesce((SELECT floor(sum(extract(epoch FROM b - a)))::bigint FROM pieces), 0),
    'sessions', (SELECT sessions FROM merged),
    'days', (SELECT count(*) FROM days),
    'longest_streak', (SELECT longest FROM streak),
    'best_day', (SELECT jsonb_build_object('date', day, 'seconds', floor(secs)::bigint)
      FROM days ORDER BY secs DESC, day LIMIT 1),
    'subjects', coalesce((SELECT jsonb_agg(jsonb_build_object('subject', subject, 'seconds', secs)
      ORDER BY secs DESC, subject) FROM subject_totals WHERE secs > 0), '[]'::jsonb),
    'visas', (SELECT count(*) FROM public.study_flight_visits v
      WHERE v.user_id = uid AND v.visa_awarded_at >= y_start AND v.visa_awarded_at < cutoff)
  ) INTO study;

  -- One row per graded answer; accuracy is correct / graded, never a mean of percentages.
  SELECT jsonb_build_object(
    'mcq', jsonb_build_object(
      'answered', count(*) FILTER (WHERE t.source = 'mcq_bank'),
      'correct', count(*) FILTER (WHERE t.source = 'mcq_bank' AND t.correct)),
    'ministerial', jsonb_build_object(
      'answered', count(*) FILTER (WHERE t.source = 'ministerial_bank'),
      'correct', count(*) FILTER (WHERE t.source = 'ministerial_bank' AND t.correct))),
    jsonb_build_object(
      'answers', count(*) FILTER (WHERE t.source = 'flashcards'),
      'cards', (SELECT count(*) FROM public.flashcard_reviews f
        WHERE f.user_id = uid AND f.created_at >= y_start AND f.created_at < cutoff))
  INTO questions, flashcards
  FROM public.topic_practice_attempts t
  WHERE t.user_id = uid AND t.created_at >= y_start AND t.created_at < cutoff;

  SELECT jsonb_build_object(
    'quizzes', (SELECT jsonb_build_object('count', count(*),
        'correct', coalesce(sum(least(a.correct_count, a.total_count)), 0),
        'total', coalesce(sum(a.total_count), 0))
      FROM public.challenge_attempts a
      WHERE a.user_id = uid AND a.total_count > 0 AND a.created_at >= y_start AND a.created_at < cutoff),
    'course_exams', (SELECT jsonb_build_object('count', count(*),
        'score', coalesce(sum(least(e.score, e.graded_out_of)) FILTER (WHERE e.graded_out_of > 0), 0),
        'out_of', coalesce(sum(e.graded_out_of) FILTER (WHERE e.graded_out_of > 0), 0))
      FROM public.course_exam_completions e
      WHERE e.user_id = uid AND e.completed_at >= y_start AND e.completed_at < cutoff),
    'literature', (SELECT jsonb_build_object('count', count(*),
        'correct', coalesce(sum(least(l.score, l.total)), 0),
        'total', coalesce(sum(l.total), 0))
      FROM public.literature_mcq_attempts l
      WHERE l.user_id = uid AND l.total > 0 AND l.created_at >= y_start AND l.created_at < cutoff),
    'contests', (SELECT jsonb_build_object('count', count(*),
        'correct', coalesce(sum(least(c.score, c.total)), 0),
        'total', coalesce(sum(c.total), 0))
      FROM (
        SELECT n.score, CASE WHEN jsonb_typeof(n.items) = 'array' THEN jsonb_array_length(n.items) ELSE 0 END AS total, n.completed_at
        FROM public.nadawi_contest_attempts n WHERE n.user_id = uid
        UNION ALL
        SELECT h.score, CASE WHEN jsonb_typeof(h.items) = 'array' THEN jsonb_array_length(h.items) ELSE 0 END, h.completed_at
        FROM public.ahmed_nadawi_contest_attempts h WHERE h.user_id = uid
        UNION ALL
        SELECT o.score, CASE WHEN jsonb_typeof(o.questions) = 'array' THEN jsonb_array_length(o.questions) ELSE 0 END, o.completed_at
        FROM public.noura_contest_attempts o WHERE o.user_id = uid
      ) c
      WHERE c.total > 0 AND c.completed_at >= y_start AND c.completed_at < cutoff),
    'paper_reviews', (SELECT count(*) FROM public.paper_reviews r
      WHERE r.user_id = uid AND r.completed_at >= y_start AND r.completed_at < cutoff)
  ) INTO exams;

  SELECT jsonb_build_object(
    'earned', coalesce(sum(u.points) FILTER (WHERE u.points > 0), 0),
    'login_days', count(DISTINCT (u.created_at AT TIME ZONE 'Asia/Baghdad')::date) FILTER (WHERE u.source = 'daily_login'),
    'streak_rewards', count(*) FILTER (WHERE u.source IN ('streak_3', 'streak_7', 'streak_14'))),
    jsonb_build_object(
    'live_battles', count(DISTINCT split_part(u.ref_id, ':', 1)) FILTER (WHERE u.source = 'live_battle' AND u.ref_id IS NOT NULL),
    'wager_wins', count(*) FILTER (WHERE u.source = 'all_or_nothing_win'),
    'study_challenges', (SELECT count(*) FROM public.study_challenge_members m
      WHERE m.user_id = uid AND m.status = 'accepted'
        AND coalesce(m.joined_at, m.created_at) >= y_start AND coalesce(m.joined_at, m.created_at) < cutoff),
    'eidiytak', EXISTS (SELECT 1 FROM public.eidiytak_members em
      WHERE em.user_id = uid AND em.joined_at >= y_start AND em.joined_at < cutoff),
    'league', EXISTS (SELECT 1 FROM public.excellence_league_members lm
      WHERE lm.user_id = uid AND lm.joined_at >= y_start AND lm.joined_at < cutoff))
  INTO points, compete
  FROM public.user_points u
  WHERE u.user_id = uid AND u.created_at >= y_start AND u.created_at < cutoff;

  SELECT jsonb_build_object(
    'podcasts', (SELECT count(*) FROM public.podcast_sessions p
      WHERE p.user_id = uid AND p.completed_at >= y_start AND p.completed_at < cutoff),
    'whiteboards', (SELECT count(*) FROM public.canvases c
      WHERE c.user_id = uid AND c.created_at >= y_start AND c.created_at < cutoff),
    'notes', (SELECT count(*) FROM public.notes n
      WHERE n.user_id = uid AND n.created_at >= y_start AND n.created_at < cutoff),
    'summaries', (SELECT count(*) FROM public.summaries s
      WHERE s.user_id = uid AND s.created_at >= y_start AND s.created_at < cutoff),
    'malazam', (SELECT count(*) FROM public.malazam_downloads d
      WHERE d.user_id = uid AND d.downloaded_at >= y_start AND d.downloaded_at < cutoff)
  ) INTO made;

  RETURN jsonb_build_object(
    'year', 2026,
    'user_id', uid,
    'from', y_start,
    'through', cutoff,
    'complete', right_now >= y_end,
    'study', study,
    'questions', questions,
    'flashcards', flashcards,
    'exams', exams,
    'compete', compete,
    'points', points,
    'made', made);
END;
$$;

REVOKE ALL ON FUNCTION public.get_year_recap_2026() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_year_recap_2026() TO authenticated;
