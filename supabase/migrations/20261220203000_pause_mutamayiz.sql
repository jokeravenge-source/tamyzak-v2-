BEGIN;

-- Replace this function body with SELECT false to resume the assistant.
CREATE OR REPLACE FUNCTION public.mutamayiz_is_paused()
RETURNS boolean LANGUAGE sql STABLE SET search_path = ''
AS 'SELECT true';
REVOKE ALL ON FUNCTION public.mutamayiz_is_paused() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mutamayiz_is_paused() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.claim_mutamayiz_message(p_user uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE today date := (clock_timestamp() AT TIME ZONE 'Asia/Baghdad')::date; claimed uuid;
BEGIN
  IF p_user IS NULL OR public.mutamayiz_is_paused() THEN RETURN false; END IF;
  INSERT INTO public.mutamayiz_free_credit_usage(user_id, message_day, message_count)
    VALUES (p_user, today, 1)
  ON CONFLICT (user_id) DO UPDATE SET
    message_count = CASE WHEN mutamayiz_free_credit_usage.message_day IS DISTINCT FROM today THEN 1 ELSE mutamayiz_free_credit_usage.message_count + 1 END,
    message_day = today
  WHERE mutamayiz_free_credit_usage.message_day IS DISTINCT FROM today OR mutamayiz_free_credit_usage.message_count < 5
  RETURNING user_id INTO claimed;
  RETURN claimed IS NOT NULL;
END; $$;
REVOKE ALL ON FUNCTION public.claim_mutamayiz_message(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_mutamayiz_message(uuid) TO service_role;
COMMIT;
