-- Raise the 24-hour allowance to 0.8 credits, including open usage windows.
CREATE OR REPLACE FUNCTION public.reserve_mutamayiz_credits(p_user uuid, p_micros bigint)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  daily_limit_micros constant bigint := 800000;
  rid uuid;
  window_start timestamptz;
  used bigint;
  checked_at timestamptz;
BEGIN
  IF p_micros IS NULL OR p_micros < 1 OR p_micros > daily_limit_micros THEN RETURN NULL; END IF;
  INSERT INTO public.mutamayiz_free_credit_usage(user_id) VALUES (p_user) ON CONFLICT DO NOTHING;
  SELECT window_started_at, used_micros INTO window_start, used
    FROM public.mutamayiz_free_credit_usage WHERE user_id = p_user FOR UPDATE;
  checked_at := clock_timestamp();
  IF window_start IS NULL OR window_start + interval '24 hours' <= checked_at THEN
    window_start := checked_at;
    used := 0;
  END IF;
  IF used + p_micros > daily_limit_micros THEN RETURN NULL; END IF;
  UPDATE public.mutamayiz_free_credit_usage
    SET used_micros = used + p_micros, window_started_at = window_start
    WHERE user_id = p_user;
  INSERT INTO public.mutamayiz_credit_reservations(user_id, reserved_micros, window_started_at)
    VALUES (p_user, p_micros, window_start) RETURNING id INTO rid;
  RETURN rid;
END; $$;
