-- Close the official Ahmed Al-Nadawi contest; keep scores, rankings and admin tests.
-- The lock serializes the closure with existing submissions.
LOCK TABLE public.ahmed_nadawi_contest_attempts IN ACCESS EXCLUSIVE MODE;

DO $close$
DECLARE
  cutoff timestamptz := clock_timestamp();
  a public.ahmed_nadawi_contest_attempts%ROWTYPE;
  i integer;
  spent_ms bigint;
  deadline timestamptz;
BEGIN
  FOR a IN SELECT * FROM public.ahmed_nadawi_contest_attempts WHERE completed_at IS NULL FOR UPDATE LOOP
    FOR i IN a.question_index..19 LOOP
      deadline := a.question_started_at + make_interval(secs => public._ahmed_question_seconds(a.items -> i));
      spent_ms := greatest(0,floor(extract(epoch FROM (least(deadline,cutoff)-a.question_started_at))*1000)::bigint);
      a.answers := a.answers || jsonb_build_array(jsonb_build_object(
        'index',i,'answer',NULL,'correct',false,'elapsed_ms',spent_ms,'timed_out',true));
      a.question_started_at := least(deadline,cutoff);
    END LOOP;
    UPDATE public.ahmed_nadawi_contest_attempts SET
      answers=a.answers, question_index=20, question_started_at=a.question_started_at,
      completed_at=a.question_started_at,
      elapsed_ms=greatest(0,floor(extract(epoch FROM (a.question_started_at-a.started_at))*1000)::bigint)
    WHERE id=a.id AND completed_at IS NULL;
  END LOOP;
END $close$;

CREATE OR REPLACE FUNCTION public.get_ahmed_nadawi_contest_state()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $state$
DECLARE a public.ahmed_nadawi_contest_attempts%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO a FROM public.ahmed_nadawi_contest_attempts WHERE user_id=auth.uid() AND completed_at IS NOT NULL;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','closed','server_now',clock_timestamp()); END IF;
  RETURN jsonb_build_object('status','completed','attempt_id',a.id,'curriculum',a.curriculum,
    'server_now',clock_timestamp(),'started_at',a.started_at,'completed_at',a.completed_at,
    'score',a.score,'total_questions',20,'elapsed_ms',a.elapsed_ms);
END $state$;

CREATE OR REPLACE FUNCTION public.start_ahmed_nadawi_contest(_curriculum text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $start$
BEGIN
  RETURN public.get_ahmed_nadawi_contest_state();
END $start$;

CREATE OR REPLACE FUNCTION public.submit_ahmed_nadawi_contest_answer(_attempt_id uuid, _question_index integer, _answer text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $submit$
BEGIN
  RETURN public.get_ahmed_nadawi_contest_state();
END $submit$;

CREATE OR REPLACE FUNCTION public._ahmed_nadawi_contest_step(_id uuid, _index integer DEFAULT NULL, _answer text DEFAULT NULL, _accept boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $step$
BEGIN
  RETURN public.get_ahmed_nadawi_contest_state();
END $step$;

-- Rankings are read-only after closure. Completed attempts are not modified.
CREATE OR REPLACE FUNCTION public.get_ahmed_nadawi_contest_leaderboard(_curriculum text)
RETURNS TABLE(rank bigint, display_name text, score integer, elapsed_ms bigint, is_me boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $rank$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  IF _curriculum IS NULL OR _curriculum NOT IN ('ar','en') THEN RAISE EXCEPTION 'INVALID_CURRICULUM'; END IF;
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
END $rank$;
REVOKE ALL ON FUNCTION public._ahmed_nadawi_contest_step(uuid,integer,text,boolean) FROM PUBLIC, anon, authenticated;
