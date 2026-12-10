-- Existing attempts keep their original overall timer.
ALTER TABLE public.noura_contest_attempts
  ADD COLUMN IF NOT EXISTS seconds_per_question integer CHECK (seconds_per_question > 0);

COMMENT ON COLUMN public.noura_contest_attempts.deadline_at IS
  'Latest possible finish time, based on the current slot and all remaining question slots.';
COMMENT ON COLUMN public.noura_contest_attempts.answered_count IS
  'Number of questions processed through the latest submitted answer, including skipped questions before that answer.';

CREATE OR REPLACE FUNCTION public._noura_contest_current_question(
  attempt public.noura_contest_attempts, server_time timestamptz
) RETURNS TABLE(question_index integer, question_deadline_at timestamptz)
LANGUAGE sql STABLE SET search_path = ''
AS $$
  -- Only used for active attempts. Each elapsed slot advances the question
  -- without requiring the student to stay connected or updating their score.
  WITH schedule AS (
    SELECT jsonb_array_length(attempt.questions) AS total,
      make_interval(secs => attempt.seconds_per_question) AS slot_duration,
      ceil(extract(epoch FROM (attempt.deadline_at - server_time)) / attempt.seconds_per_question)::integer AS remaining_slots
  ), current_question AS (
    SELECT total, slot_duration,
      greatest(attempt.answered_count, coalesce(total - remaining_slots, attempt.answered_count)) AS question_index
    FROM schedule
  )
  SELECT q.question_index,
    coalesce(attempt.deadline_at - (q.total - q.question_index - 1) * q.slot_duration, attempt.deadline_at)
  FROM current_question q;
$$;

CREATE OR REPLACE FUNCTION public._noura_contest_attempt_state(
  attempt public.noura_contest_attempts, current_time_at_server timestamptz
) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'server_now', current_time_at_server, 'attempt_id', attempt.id,
    'curriculum', attempt.curriculum, 'total_questions', jsonb_array_length(attempt.questions)
  ) || CASE
    WHEN attempt.completed_at IS NOT NULL OR attempt.deadline_at <= current_time_at_server THEN
      jsonb_build_object(
        'status', 'completed', 'score', attempt.score, 'timed_out', attempt.completed_at IS NULL,
        'elapsed_ms', floor(extract(epoch FROM (coalesce(attempt.completed_at, attempt.deadline_at) - attempt.started_at)) * 1000)::bigint
      )
    ELSE (
      SELECT jsonb_build_object(
        'status', 'active', 'question_index', q.question_index, 'deadline_at', q.question_deadline_at,
        'seconds_per_question', attempt.seconds_per_question,
        'question', jsonb_build_object(
          'prompt', attempt.questions->q.question_index->>'prompt',
          'choices', attempt.questions->q.question_index->'choices'
        )
      )
      FROM public._noura_contest_current_question(attempt, current_time_at_server) q
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.get_noura_contest_state() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller uuid := auth.uid();
  attempt public.noura_contest_attempts;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO attempt FROM public.noura_contest_attempts WHERE user_id = caller;
  IF FOUND THEN RETURN public._noura_contest_attempt_state(attempt, clock_timestamp()); END IF;

  RETURN jsonb_build_object(
    'status', 'registration', 'server_now', clock_timestamp(), 'total_questions', 20,
    'duration_seconds', 1200, 'seconds_per_question', 60,
    'display_name', (
      SELECT nullif(btrim(profile.display_name), 'Student')
      FROM public.profiles profile WHERE profile.user_id = caller
    ),
    'telegram_username', (
      SELECT link.telegram_username FROM public.telegram_verifications link
      WHERE link.user_id = caller AND link.verified IS TRUE
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.start_noura_contest(
  _participant_name text, _telegram_username text, _curriculum text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller uuid := auth.uid();
  name_to_save text := btrim(regexp_replace(coalesce(_participant_name, ''), '[[:space:]]+', ' ', 'g'));
  handle_to_save text := lower(regexp_replace(btrim(coalesce(_telegram_username, '')), '^@', '') COLLATE "C");
  attempt public.noura_contest_attempts;
  quiz jsonb;
  start_time timestamptz;
  seconds_per_question constant integer := 60;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO attempt FROM public.noura_contest_attempts WHERE user_id = caller;
  IF FOUND THEN RETURN public._noura_contest_attempt_state(attempt, clock_timestamp()); END IF;

  IF char_length(name_to_save) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'INVALID_PARTICIPANT_NAME'; END IF;
  IF handle_to_save COLLATE "C" !~ '^[a-z0-9_]{4,32}$' THEN RAISE EXCEPTION 'INVALID_TELEGRAM_USERNAME'; END IF;
  IF _curriculum IS NULL OR _curriculum NOT IN ('ar', 'en') THEN RAISE EXCEPTION 'INVALID_CURRICULUM'; END IF;

  -- Persist both shuffled orders and the remapped answer key once per entry.
  SELECT jsonb_agg(jsonb_build_object(
    'prompt', q.item->>'question', 'choices', ordered.choices,
    'answer_index', array_position(ordered.original_positions, (q.item->>'answer_index')::integer + 1) - 1
  ) ORDER BY random())
  INTO quiz
  FROM (
    SELECT CASE WHEN _curriculum = 'ar' THEN ar ELSE en END AS item
    FROM public.noura_contest_questions
  ) q
  CROSS JOIN LATERAL (
    SELECT jsonb_agg(shuffled.choice ORDER BY shuffled.slot) AS choices,
      array_agg(shuffled.original_position ORDER BY shuffled.slot) AS original_positions
    FROM (
      SELECT choice, original_position::integer, row_number() OVER (ORDER BY random()) AS slot
      FROM jsonb_array_elements(q.item->'choices') WITH ORDINALITY AS bank(choice, original_position)
    ) shuffled
  ) ordered;

  IF coalesce(jsonb_array_length(quiz), 0) <> 20 THEN RAISE EXCEPTION 'CONTEST_UNAVAILABLE'; END IF;
  start_time := clock_timestamp();
  INSERT INTO public.noura_contest_attempts(
    user_id, participant_name, telegram_username, curriculum, questions, started_at, deadline_at, seconds_per_question
  ) VALUES (
    caller, name_to_save, handle_to_save, _curriculum, quiz, start_time,
    start_time + jsonb_array_length(quiz) * make_interval(secs => seconds_per_question), seconds_per_question
  )
  ON CONFLICT (user_id) DO NOTHING
  RETURNING * INTO attempt;
  IF NOT FOUND THEN
    SELECT * INTO STRICT attempt FROM public.noura_contest_attempts WHERE user_id = caller;
  END IF;

  RETURN public._noura_contest_attempt_state(attempt, clock_timestamp());
END;
$$;

CREATE OR REPLACE FUNCTION public.answer_noura_contest(
  _attempt_id uuid, _question_index integer, _choice integer
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  caller uuid := auth.uid();
  attempt public.noura_contest_attempts;
  answered_at timestamptz;
  current_index integer;
  remaining_questions integer;
  correct integer;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO attempt FROM public.noura_contest_attempts
  WHERE id = _attempt_id AND user_id = caller FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;

  answered_at := clock_timestamp();
  IF attempt.completed_at IS NOT NULL OR answered_at >= attempt.deadline_at THEN
    RETURN public._noura_contest_attempt_state(attempt, answered_at);
  END IF;

  SELECT q.question_index INTO current_index
  FROM public._noura_contest_current_question(attempt, answered_at) q;
  -- A retry or a late answer can resume the current slot without grading twice.
  IF _question_index IS DISTINCT FROM current_index THEN
    RETURN public._noura_contest_attempt_state(attempt, answered_at);
  END IF;

  IF _choice IS NULL OR _choice NOT BETWEEN 0 AND 3 THEN RAISE EXCEPTION 'INVALID_CHOICE'; END IF;
  correct := (attempt.questions->current_index->>'answer_index')::integer;
  remaining_questions := jsonb_array_length(attempt.questions) - current_index - 1;
  -- A submitted answer starts the next slot immediately with a full minute.
  UPDATE public.noura_contest_attempts
  SET answered_count = current_index + 1,
    score = attempt.score + CASE WHEN _choice = correct THEN 1 ELSE 0 END,
    completed_at = CASE WHEN remaining_questions = 0 THEN answered_at END,
    deadline_at = CASE WHEN attempt.seconds_per_question IS NOT NULL AND remaining_questions > 0
      THEN answered_at + remaining_questions * make_interval(secs => attempt.seconds_per_question)
      ELSE attempt.deadline_at END
  WHERE id = attempt.id RETURNING * INTO attempt;

  RETURN public._noura_contest_attempt_state(attempt, answered_at);
END;
$$;

REVOKE ALL ON FUNCTION public._noura_contest_current_question(public.noura_contest_attempts, timestamptz)
  FROM PUBLIC, anon, authenticated;
