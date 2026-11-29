-- Time allowance follows the original question ID, not its randomized position.
CREATE OR REPLACE FUNCTION public._ahmed_question_seconds(item jsonb)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $duration$
  SELECT CASE WHEN item->>'id' IN ('ch2-ar-18','ch2-ar-19','ch2-ar-20','ch2-en-18','ch2-en-19','ch2-en-20') THEN 600 ELSE 60 END;
$duration$;
REVOKE ALL ON FUNCTION public._ahmed_question_seconds(jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._ahmed_nadawi_contest_step(_id uuid, _index integer DEFAULT NULL, _answer text DEFAULT NULL, _accept boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a public.ahmed_nadawi_contest_attempts%ROWTYPE;
  t timestamptz := clock_timestamp();
  deadline timestamptz;
  item jsonb;
  picked text;
  good boolean := false;
  value text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO a FROM public.ahmed_nadawi_contest_attempts WHERE id = _id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
  t := clock_timestamp();
  -- Time keeps running while the browser is closed. Catch up every elapsed window.
  WHILE a.completed_at IS NULL AND t >= a.question_started_at + make_interval(secs => public._ahmed_question_seconds(a.items -> a.question_index)) LOOP
    deadline := a.question_started_at + make_interval(secs => public._ahmed_question_seconds(a.items -> a.question_index));
    a.answers := a.answers || jsonb_build_array(jsonb_build_object('index',a.question_index,'answer',NULL,'correct',false,'elapsed_ms',1000 * public._ahmed_question_seconds(a.items -> a.question_index),'timed_out',true));
    a.question_index := a.question_index + 1;
    a.question_started_at := deadline;
    IF a.question_index = 20 THEN
      a.completed_at := deadline;
      a.elapsed_ms := floor(extract(epoch FROM (deadline - a.started_at)) * 1000)::bigint;
    END IF;
  END LOOP;
  -- A retried/late answer for an old index never applies to the next question.
  IF _accept AND a.completed_at IS NULL AND _index = a.question_index AND _answer IS NOT NULL THEN
    IF length(_answer) > 60 THEN RAISE EXCEPTION 'ANSWER_TOO_LONG'; END IF;
    item := a.items -> a.question_index;
    IF item ->> 'kind' = 'mcq' THEN
      IF _answer ~ '^[0-9]$' THEN
        picked := (item -> 'choices') ->> (_answer::integer);
        good := coalesce(picked = item -> 'answer_key' ->> 'correct', false);
      END IF;
    ELSE
      value := lower(regexp_replace(btrim(_answer), '[.!?,;:]+$', ''));
      IF value = '' OR btrim(_answer) ~ '[[:space:]]' THEN RAISE EXCEPTION 'ONE_WORD_REQUIRED'; END IF;
      good := (item -> 'answer_key' -> 'answers') ? value;
    END IF;
    a.answers := a.answers || jsonb_build_array(jsonb_build_object('index',a.question_index,'answer',_answer,'correct',good,
      'elapsed_ms',greatest(0,floor(extract(epoch FROM (t - a.question_started_at)) * 1000)::bigint),'timed_out',false));
    IF good THEN a.score := a.score + 1; END IF;
    a.question_index := a.question_index + 1;
    a.question_started_at := t;
    IF a.question_index = 20 THEN
      a.completed_at := t;
      a.elapsed_ms := floor(extract(epoch FROM (t - a.started_at)) * 1000)::bigint;
    END IF;
  END IF;
  UPDATE public.ahmed_nadawi_contest_attempts SET question_index=a.question_index, question_started_at=a.question_started_at,
    answers=a.answers, score=a.score, completed_at=a.completed_at, elapsed_ms=a.elapsed_ms WHERE id=a.id;
  IF a.completed_at IS NOT NULL THEN
    RETURN jsonb_build_object('status','completed','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
      'completed_at',a.completed_at,'score',a.score,'total_questions',20,'elapsed_ms',a.elapsed_ms);
  END IF;
  item := a.items -> a.question_index;
  RETURN jsonb_build_object('status','active','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
    'question_index',a.question_index,'total_questions',20,'deadline_at',a.question_started_at + make_interval(secs => public._ahmed_question_seconds(a.items -> a.question_index)),
    'question',jsonb_build_object('time_limit_seconds',public._ahmed_question_seconds(item),'kind',item->>'kind','prompt',item->>'prompt','choices',item->'choices','word_bank',item->'word_bank'));
END $$;

CREATE OR REPLACE FUNCTION public._ahmed_nadawi_admin_contest_step(_id uuid, _index integer DEFAULT NULL, _answer text DEFAULT NULL, _accept boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a public.ahmed_nadawi_contest_test_attempts%ROWTYPE;
  t timestamptz := clock_timestamp();
  deadline timestamptz;
  item jsonb;
  picked text;
  good boolean := false;
  value text;
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(),'admin') IS DISTINCT FROM true THEN RAISE EXCEPTION 'ADMIN_REQUIRED'; END IF;
  SELECT * INTO a FROM public.ahmed_nadawi_contest_test_attempts WHERE id = _id AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ATTEMPT_NOT_FOUND'; END IF;
  t := clock_timestamp();
  -- Time keeps running while the browser is closed. Catch up every elapsed window.
  WHILE a.completed_at IS NULL AND t >= a.question_started_at + make_interval(secs => public._ahmed_question_seconds(a.items -> a.question_index)) LOOP
    deadline := a.question_started_at + make_interval(secs => public._ahmed_question_seconds(a.items -> a.question_index));
    a.answers := a.answers || jsonb_build_array(jsonb_build_object('index',a.question_index,'answer',NULL,'correct',false,'elapsed_ms',1000 * public._ahmed_question_seconds(a.items -> a.question_index),'timed_out',true));
    a.question_index := a.question_index + 1;
    a.question_started_at := deadline;
    IF a.question_index = 20 THEN
      a.completed_at := deadline;
      a.elapsed_ms := floor(extract(epoch FROM (deadline - a.started_at)) * 1000)::bigint;
    END IF;
  END LOOP;
  -- A retried/late answer for an old index never applies to the next question.
  IF _accept AND a.completed_at IS NULL AND _index = a.question_index AND _answer IS NOT NULL THEN
    IF length(_answer) > 60 THEN RAISE EXCEPTION 'ANSWER_TOO_LONG'; END IF;
    item := a.items -> a.question_index;
    IF item ->> 'kind' = 'mcq' THEN
      IF _answer ~ '^[0-9]$' THEN
        picked := (item -> 'choices') ->> (_answer::integer);
        good := coalesce(picked = item -> 'answer_key' ->> 'correct', false);
      END IF;
    ELSE
      value := lower(regexp_replace(btrim(_answer), '[.!?,;:]+$', ''));
      IF value = '' OR btrim(_answer) ~ '[[:space:]]' THEN RAISE EXCEPTION 'ONE_WORD_REQUIRED'; END IF;
      good := (item -> 'answer_key' -> 'answers') ? value;
    END IF;
    a.answers := a.answers || jsonb_build_array(jsonb_build_object('index',a.question_index,'answer',_answer,'correct',good,
      'elapsed_ms',greatest(0,floor(extract(epoch FROM (t - a.question_started_at)) * 1000)::bigint),'timed_out',false));
    IF good THEN a.score := a.score + 1; END IF;
    a.question_index := a.question_index + 1;
    a.question_started_at := t;
    IF a.question_index = 20 THEN
      a.completed_at := t;
      a.elapsed_ms := floor(extract(epoch FROM (t - a.started_at)) * 1000)::bigint;
    END IF;
  END IF;
  UPDATE public.ahmed_nadawi_contest_test_attempts SET question_index=a.question_index, question_started_at=a.question_started_at,
    answers=a.answers, score=a.score, completed_at=a.completed_at, elapsed_ms=a.elapsed_ms WHERE id=a.id;
  IF a.completed_at IS NOT NULL THEN
    RETURN jsonb_build_object('status','completed','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
      'completed_at',a.completed_at,'score',a.score,'total_questions',20,'elapsed_ms',a.elapsed_ms);
  END IF;
  item := a.items -> a.question_index;
  RETURN jsonb_build_object('status','active','attempt_id',a.id,'curriculum',a.curriculum,'server_now',t,'started_at',a.started_at,
    'question_index',a.question_index,'total_questions',20,'deadline_at',a.question_started_at + make_interval(secs => public._ahmed_question_seconds(a.items -> a.question_index)),
    'question',jsonb_build_object('time_limit_seconds',public._ahmed_question_seconds(item),'kind',item->>'kind','prompt',item->>'prompt','choices',item->'choices','word_bank',item->'word_bank'));
END $$;

CREATE OR REPLACE FUNCTION public.get_ahmed_nadawi_contest_leaderboard(_curriculum text)
RETURNS TABLE(rank bigint, display_name text, score integer, elapsed_ms bigint, is_me boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t timestamptz := clock_timestamp();
  a_row public.ahmed_nadawi_contest_attempts%ROWTYPE;
  remaining_seconds integer;
  final_deadline timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF _curriculum IS NULL OR _curriculum NOT IN ('ar','en') THEN RAISE EXCEPTION 'INVALID_CURRICULUM'; END IF;
  IF t < timestamptz '2026-11-29 20:30:00+03' THEN RETURN; END IF;
  -- Only settle fully expired attempts. Lock and re-read each qualifying row
  -- so a concurrent submission cannot be overwritten with a stale timeout.
  FOR a_row IN
    SELECT a.* FROM public.ahmed_nadawi_contest_attempts a
    WHERE a.curriculum = _curriculum AND a.completed_at IS NULL
      AND t >= a.question_started_at + make_interval(secs => (
        SELECT coalesce(sum(public._ahmed_question_seconds(a.items -> i)),0)::integer
        FROM generate_series(a.question_index,19) AS q(i)
      ))
    FOR UPDATE OF a SKIP LOCKED
  LOOP
    SELECT coalesce(sum(public._ahmed_question_seconds(a_row.items -> i)),0)::integer
    INTO remaining_seconds FROM generate_series(a_row.question_index,19) AS q(i);
    final_deadline := a_row.question_started_at + make_interval(secs => remaining_seconds);
    IF t < final_deadline THEN CONTINUE; END IF;
    UPDATE public.ahmed_nadawi_contest_attempts SET
      completed_at = final_deadline,
      elapsed_ms = floor(extract(epoch FROM (final_deadline - a_row.started_at))*1000)::bigint,
      answers = a_row.answers || (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'index',i,'answer',NULL,'correct',false,
        'elapsed_ms',1000 * public._ahmed_question_seconds(a_row.items -> i),'timed_out',true) ORDER BY i),'[]'::jsonb)
        FROM generate_series(a_row.question_index,19) AS q(i)),
      question_started_at = final_deadline,
      question_index = 20
    WHERE id = a_row.id AND completed_at IS NULL;
  END LOOP;
  RETURN QUERY
  WITH results AS (
    SELECT dense_rank() OVER(ORDER BY a.score DESC,a.elapsed_ms ASC) AS place,
      row_number() OVER(ORDER BY a.score DESC,a.elapsed_ms ASC,a.completed_at ASC,a.id) AS row_no,
      a.user_id,a.score,a.elapsed_ms
    FROM public.ahmed_nadawi_contest_attempts a WHERE a.completed_at IS NOT NULL AND a.curriculum = _curriculum
  )
  SELECT r.place,coalesce(nullif(btrim(p.display_name),''),'Student'),r.score,r.elapsed_ms,r.user_id=auth.uid()
  FROM results r LEFT JOIN public.profiles p ON p.user_id=r.user_id
  WHERE r.row_no<=20 OR r.user_id=auth.uid() ORDER BY r.place,r.row_no;
END $$;
