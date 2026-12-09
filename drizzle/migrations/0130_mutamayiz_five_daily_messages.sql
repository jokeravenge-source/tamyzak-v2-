ALTER TABLE public.mutamayiz_free_credit_usage ADD COLUMN message_day date, ADD COLUMN message_count integer NOT NULL DEFAULT 0;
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
  WHERE mutamayiz_free_credit_usage.message_day IS DISTINCT FROM today OR mutamayiz_free_credit_usage.message_count < 5
  RETURNING user_id INTO claimed;
  RETURN claimed IS NOT NULL;
END; $$;
REVOKE ALL ON FUNCTION public.claim_mutamayiz_message(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_mutamayiz_message(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.reserve_mutamayiz_credits(p_user uuid, p_micros bigint)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rid uuid; window_start timestamptz; used bigint; checked_at timestamptz;
BEGIN
  IF p_user IS NULL OR p_micros IS NULL OR p_micros < 1 THEN RETURN NULL; END IF;
  INSERT INTO public.mutamayiz_free_credit_usage(user_id) VALUES (p_user) ON CONFLICT DO NOTHING;
  SELECT window_started_at, used_micros INTO window_start, used FROM public.mutamayiz_free_credit_usage WHERE user_id = p_user FOR UPDATE;
  checked_at := clock_timestamp();
  IF window_start IS NULL OR window_start + interval '24 hours' <= checked_at THEN window_start := checked_at; used := 0; END IF;
  UPDATE public.mutamayiz_free_credit_usage SET used_micros = used + p_micros, window_started_at = window_start WHERE user_id = p_user;
  INSERT INTO public.mutamayiz_credit_reservations(user_id, reserved_micros, window_started_at) VALUES (p_user, p_micros, window_start) RETURNING id INTO rid;
  RETURN rid;
END; $$;
REVOKE ALL ON FUNCTION public.reserve_mutamayiz_credits(uuid,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_mutamayiz_credits(uuid,bigint) TO service_role;