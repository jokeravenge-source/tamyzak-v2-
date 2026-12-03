CREATE OR REPLACE FUNCTION public.answer_mcq_bank(_question_id uuid, _choice_index integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_answer_index integer;
  v_explanation text;
  v_correct boolean;
  v_first_attempt boolean;
  v_points integer := 0;
  v_award_id uuid;
  v_ref_id text;
  v_review_due_at timestamptz;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to answer questions';
  END IF;
  SELECT answer_index, explanation INTO v_answer_index, v_explanation
  FROM public.mcq_banks WHERE id = _question_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Question not found'; END IF;
  IF _choice_index IS NULL OR _choice_index < 0 OR _choice_index >= (
    SELECT jsonb_array_length(choices::jsonb) FROM public.mcq_banks WHERE id = _question_id
  ) THEN RAISE EXCEPTION 'Invalid choice index'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':mcq-bank:' || _question_id::text, 0));
  v_first_attempt := NOT EXISTS (
    SELECT 1 FROM public.mcq_bank_review_attempts
    WHERE user_id = v_user_id AND question_id = _question_id
  );
  v_correct := _choice_index = v_answer_index;
  v_ref_id := 'mcq-bank:' || _question_id::text;
  IF NOT v_correct THEN v_review_due_at := now() + interval '3 days'; END IF;

  INSERT INTO public.mcq_bank_review_attempts (
    user_id, question_id, attempt_count, last_answer_correct, next_review_at
  ) VALUES (v_user_id, _question_id, 1, v_correct, v_review_due_at)
  ON CONFLICT (user_id, question_id) DO UPDATE
  SET attempt_count = mcq_bank_review_attempts.attempt_count + 1,
      last_attempt_at = now(), last_answer_correct = EXCLUDED.last_answer_correct,
      next_review_at = EXCLUDED.next_review_at;

  IF v_correct THEN
    INSERT INTO public.user_points (user_id, source, points, ref_id)
    VALUES (v_user_id, 'mcq', 5, v_ref_id)
    ON CONFLICT (user_id, source, ref_id) WHERE ref_id IS NOT NULL DO NOTHING
    RETURNING id INTO v_award_id;
    IF v_award_id IS NOT NULL THEN v_points := 5; END IF;
  END IF;
  RETURN jsonb_build_object(
    'correct', v_correct, 'answer_index', v_answer_index,
    'explanation', v_explanation, 'points', v_points,
    'first_attempt', v_first_attempt, 'review_due_at', v_review_due_at
  );
END;
$function$;
REVOKE ALL ON FUNCTION public.answer_mcq_bank(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.answer_mcq_bank(uuid, integer) TO authenticated, service_role;