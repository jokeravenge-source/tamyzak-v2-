-- A free account receives 0.2 estimated credits in each 24-hour window,
-- starting with its first accepted request, independent of device or time zone.
ALTER TABLE public.mutamayiz_free_credit_usage ADD COLUMN window_started_at timestamptz;
ALTER TABLE public.mutamayiz_credit_reservations ADD COLUMN window_started_at timestamptz;
-- Give existing free users a fresh allowance after the lifetime quota rollout.
UPDATE public.mutamayiz_free_credit_usage SET used_micros = 0, window_started_at = NULL;

CREATE OR REPLACE FUNCTION public.reserve_mutamayiz_credits(p_user uuid, p_micros bigint)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rid uuid; window_start timestamptz; used bigint; checked_at timestamptz;
BEGIN
  IF p_micros IS NULL OR p_micros < 1 OR p_micros > 200000 THEN RETURN NULL; END IF;
  INSERT INTO public.mutamayiz_free_credit_usage(user_id) VALUES (p_user) ON CONFLICT DO NOTHING;
  SELECT window_started_at, used_micros INTO window_start, used
    FROM public.mutamayiz_free_credit_usage WHERE user_id = p_user FOR UPDATE;
  checked_at := clock_timestamp();
  IF window_start IS NULL OR window_start + interval '24 hours' <= checked_at THEN
    window_start := checked_at;
    used := 0;
  END IF;
  IF used + p_micros > 200000 THEN RETURN NULL; END IF;
  UPDATE public.mutamayiz_free_credit_usage
    SET used_micros = used + p_micros, window_started_at = window_start
    WHERE user_id = p_user;
  INSERT INTO public.mutamayiz_credit_reservations(user_id, reserved_micros, window_started_at)
    VALUES(p_user,p_micros,window_start) RETURNING id INTO rid;
  RETURN rid;
END; $$;

CREATE OR REPLACE FUNCTION public.settle_mutamayiz_credits(p_id uuid, p_actual bigint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.mutamayiz_credit_reservations%ROWTYPE;
BEGIN
  IF p_actual IS NULL OR p_actual < 1 THEN RETURN; END IF;
  UPDATE public.mutamayiz_credit_reservations SET settled = true
    WHERE id = p_id AND settled = false RETURNING * INTO r;
  IF NOT FOUND OR r.window_started_at IS NULL THEN RETURN; END IF;
  -- Delayed gateway responses must never consume the next day's allowance.
  UPDATE public.mutamayiz_free_credit_usage
    SET used_micros = GREATEST(0,used_micros - r.reserved_micros + p_actual)
    WHERE user_id = r.user_id AND window_started_at = r.window_started_at;
END; $$;
REVOKE ALL ON FUNCTION public.reserve_mutamayiz_credits(uuid,bigint), public.settle_mutamayiz_credits(uuid,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_mutamayiz_credits(uuid,bigint), public.settle_mutamayiz_credits(uuid,bigint) TO service_role;
