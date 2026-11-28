-- Lifetime free AI allowance, measured in millionths of a Lovable credit.
CREATE TABLE public.mutamayiz_free_credit_usage (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  used_micros bigint NOT NULL DEFAULT 0 CHECK (used_micros >= 0)
);
CREATE TABLE public.mutamayiz_credit_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reserved_micros bigint NOT NULL CHECK (reserved_micros > 0),
  settled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.mutamayiz_free_credit_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mutamayiz_credit_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mutamayiz_free_credit_usage, public.mutamayiz_credit_reservations FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.reserve_mutamayiz_credits(p_user uuid, p_micros bigint)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rid uuid;
BEGIN
  IF p_micros IS NULL OR p_micros < 1 OR p_micros > 200000 THEN RETURN NULL; END IF;
  INSERT INTO public.mutamayiz_free_credit_usage(user_id) VALUES (p_user) ON CONFLICT DO NOTHING;
  UPDATE public.mutamayiz_free_credit_usage SET used_micros = used_micros + p_micros
  WHERE user_id = p_user AND used_micros + p_micros <= 200000;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO public.mutamayiz_credit_reservations(user_id, reserved_micros)
    VALUES(p_user,p_micros) RETURNING id INTO rid;
  RETURN rid;
END; $$;

CREATE FUNCTION public.settle_mutamayiz_credits(p_id uuid, p_actual bigint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.mutamayiz_credit_reservations%ROWTYPE;
BEGIN
  IF p_actual IS NULL OR p_actual < 1 THEN RETURN; END IF;
  UPDATE public.mutamayiz_credit_reservations SET settled = true
  WHERE id = p_id AND settled = false RETURNING * INTO r;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE public.mutamayiz_free_credit_usage
    SET used_micros = GREATEST(0,used_micros - r.reserved_micros + p_actual)
    WHERE user_id = r.user_id;
END; $$;
REVOKE ALL ON FUNCTION public.reserve_mutamayiz_credits(uuid,bigint), public.settle_mutamayiz_credits(uuid,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_mutamayiz_credits(uuid,bigint), public.settle_mutamayiz_credits(uuid,bigint) TO service_role;
