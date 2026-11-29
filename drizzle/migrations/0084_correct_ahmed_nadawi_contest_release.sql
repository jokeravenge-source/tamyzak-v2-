GRANT ALL ON public.ahmed_nadawi_contest_questions, public.ahmed_nadawi_contest_attempts, public.ahmed_nadawi_contest_test_attempts TO service_role;
ALTER TABLE public.ahmed_nadawi_contest_attempts DROP CONSTRAINT IF EXISTS ahmed_nadawi_contest_attempts_user_id_fkey;
ALTER TABLE public.ahmed_nadawi_contest_test_attempts DROP CONSTRAINT IF EXISTS ahmed_nadawi_contest_test_attempts_user_id_fkey;
CREATE OR REPLACE FUNCTION public.start_ahmed_nadawi_contest(_curriculum text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  attempt_id uuid;
  shuffled jsonb;
  t timestamptz := clock_timestamp();
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF clock_timestamp() < timestamptz '2026-11-29 20:30:00+03' THEN RAISE EXCEPTION 'CONTEST_NOT_OPEN'; END IF;
  SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid();
  IF FOUND THEN RETURN public._ahmed_nadawi_contest_step(attempt_id); END IF;
  IF _curriculum IS NULL OR _curriculum NOT IN ('ar','en') THEN RAISE EXCEPTION 'INVALID_CURRICULUM'; END IF;
  SELECT jsonb_agg(
    CASE WHEN q.item->>'kind'='mcq' THEN
      q.item || jsonb_build_object('choices',(SELECT jsonb_agg(option.value ORDER BY random()) FROM jsonb_array_elements(q.item->'choices') AS option(value)))
      ELSE q.item END ORDER BY random()) INTO shuffled
  FROM public.ahmed_nadawi_contest_questions q WHERE q.item->>'curriculum' = _curriculum;
  IF jsonb_array_length(shuffled) IS DISTINCT FROM 17 THEN RAISE EXCEPTION 'QUESTION_BANK_INCOMPLETE'; END IF;
  INSERT INTO public.ahmed_nadawi_contest_attempts(user_id,curriculum,items,started_at,question_started_at)
    VALUES(auth.uid(),_curriculum,shuffled,t,t) ON CONFLICT(user_id) DO NOTHING RETURNING id INTO attempt_id;
  IF attempt_id IS NULL THEN SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid(); END IF;
  RETURN public._ahmed_nadawi_contest_step(attempt_id);
END $$;
CREATE OR REPLACE FUNCTION public.get_ahmed_nadawi_contest_state()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE attempt_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF clock_timestamp() < timestamptz '2026-11-29 20:30:00+03' THEN RETURN jsonb_build_object('status','not_started','server_now',clock_timestamp()); END IF;
  SELECT id INTO attempt_id FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid();
  IF NOT FOUND THEN RETURN jsonb_build_object('status','not_started','server_now',clock_timestamp()); END IF;
  RETURN public._ahmed_nadawi_contest_step(attempt_id);
END $$;
CREATE OR REPLACE FUNCTION public.submit_ahmed_nadawi_contest_answer(_attempt_id uuid, _question_index integer, _answer text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF clock_timestamp() < timestamptz '2026-11-29 20:30:00+03' THEN RAISE EXCEPTION 'CONTEST_NOT_OPEN'; END IF;
  RETURN public._ahmed_nadawi_contest_step(_attempt_id,_question_index,_answer,true);
END $$;
CREATE OR REPLACE FUNCTION public.get_ahmed_nadawi_contest_leaderboard(_curriculum text)
RETURNS TABLE(rank bigint, display_name text, score integer, elapsed_ms bigint, is_me boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t timestamptz := clock_timestamp();
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF _curriculum IS NULL OR _curriculum NOT IN ('ar','en') THEN RAISE EXCEPTION 'INVALID_CURRICULUM'; END IF;
  IF t < timestamptz '2026-11-29 20:30:00+03' THEN RETURN; END IF;
  UPDATE public.ahmed_nadawi_contest_attempts a SET
    completed_at = a.question_started_at + interval '60 seconds' * (17-a.question_index),
    elapsed_ms = floor(extract(epoch FROM (a.question_started_at + interval '60 seconds' * (17-a.question_index) - a.started_at))*1000)::bigint,
    answers = a.answers || (SELECT jsonb_agg(jsonb_build_object('index',i,'answer',NULL,'correct',false,'elapsed_ms',60000,'timed_out',true) ORDER BY i) FROM generate_series(a.question_index,16) i),
    question_started_at = a.question_started_at + interval '60 seconds' * (17-a.question_index),
    question_index = 17
  WHERE a.curriculum = _curriculum AND a.completed_at IS NULL AND t >= a.question_started_at + interval '60 seconds' * (17-a.question_index);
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