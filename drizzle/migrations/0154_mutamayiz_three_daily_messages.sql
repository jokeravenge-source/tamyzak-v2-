-- Keep the existing Baghdad-day counter and atomically enforce three messages.
CREATE OR REPLACE FUNCTION public.claim_mutamayiz_message(p_user uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE today date := (clock_timestamp() AT TIME ZONE 'Asia/Baghdad')::date; claimed uuid;
BEGIN
  IF p_user IS NULL THEN RETURN false; END IF;
  INSERT INTO public.mutamayiz_free_credit_usage(user_id, message_day, message_count)
    VALUES (p_user, today, 1)
  ON CONFLICT (user_id) DO UPDATE SET
    message_count = CASE WHEN mutamayiz_free_credit_usage.message_day IS DISTINCT FROM today THEN 1 ELSE mutamayiz_free_credit_usage.message_count + 1 END,
    message_day = today
  WHERE mutamayiz_free_credit_usage.message_day IS DISTINCT FROM today OR mutamayiz_free_credit_usage.message_count < 3
  RETURNING user_id INTO claimed;
  RETURN claimed IS NOT NULL;
END; $$;
REVOKE ALL ON FUNCTION public.claim_mutamayiz_message(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_mutamayiz_message(uuid) TO service_role;
