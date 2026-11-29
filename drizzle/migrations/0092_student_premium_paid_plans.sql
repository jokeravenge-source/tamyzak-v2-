-- Record a manually verified, one-time sale. This is not a payment provider.
CREATE OR REPLACE FUNCTION public.activate_student_premium_plan(
  _user_id uuid, _plan text, _amount_iqd integer, _payment_reference text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _reference text := btrim(_payment_reference);
  _receipt text;
  _existing public.subscriptions%ROWTYPE;
  _prior_end timestamptz;
  _permanent boolean;
  _starts_at timestamptz;
  _ends_at timestamptz;
BEGIN
  IF _plan IS NULL OR _plan NOT IN ('weekly', 'monthly') OR _amount_iqd IS DISTINCT FROM
      (CASE _plan WHEN 'weekly' THEN 2000 WHEN 'monthly' THEN 6000 END) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'incorrect_plan_amount');
  END IF;
  IF _reference IS NULL OR _reference !~ '^[A-Za-z0-9:_./-]{6,120}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_payment_reference');
  END IF;
  IF _user_id IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = _user_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'unknown_student');
  END IF;

  _receipt := 'student_paid:' || encode(sha256(convert_to(lower(_reference), 'UTF8')), 'hex');
  -- Serialize replays across students, then serialize paid extensions per student.
  PERFORM pg_advisory_xact_lock(hashtextextended(_receipt, 92));
  SELECT * INTO _existing FROM public.subscriptions WHERE paddle_subscription_id = _receipt;
  IF FOUND THEN
    IF _existing.user_id <> _user_id OR _existing.price_id <> 'student_paid_' || _plan
        OR _existing.status <> 'active' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'payment_reference_already_used');
    END IF;
    RETURN jsonb_build_object('ok', true, 'expires_at', _existing.current_period_end, 'already_recorded', true);
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text, 93));
  -- Points redemption uses this account row lock before adding access.
  PERFORM 1 FROM public.user_progress WHERE user_id = _user_id FOR UPDATE;

  SELECT COALESCE(bool_or(current_period_end IS NULL OR current_period_end = 'infinity'::timestamptz), false),
         max(current_period_end)
    INTO _permanent, _prior_end
    FROM public.subscriptions
   WHERE user_id = _user_id AND environment = 'live'
     AND status IN ('active', 'trialing', 'past_due')
     AND (current_period_end IS NULL OR current_period_end > now());
  IF _permanent OR public.has_role(_user_id, 'admin'::public.app_role)
      OR EXISTS (SELECT 1 FROM auth.users WHERE id = _user_id AND email = 'jokeravenge@gmail.com') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'permanent_premium');
  END IF;
  SELECT GREATEST(_prior_end, max(promo.expires_at)) INTO _prior_end
    FROM public.premium_promo_redemptions redemption
    JOIN public.premium_promo_codes promo ON promo.id = redemption.campaign_id
   WHERE redemption.user_id = _user_id AND promo.duration_seconds IS NULL
     AND promo.is_active AND now() >= promo.starts_at AND now() < promo.expires_at;

  _starts_at := GREATEST(now(), _prior_end);
  _ends_at := CASE _plan
    WHEN 'weekly' THEN _starts_at + interval '168 hours'
    ELSE ((_starts_at AT TIME ZONE 'Asia/Baghdad') + interval '1 month') AT TIME ZONE 'Asia/Baghdad'
  END;

  INSERT INTO public.subscriptions (
    user_id, paddle_subscription_id, paddle_customer_id, product_id, price_id,
    status, current_period_start, current_period_end, cancel_at_period_end, environment
  ) VALUES (
    _user_id, _receipt, 'student_manual', 'student_paid_premium', 'student_paid_' || _plan,
    'active', _starts_at, _ends_at, true, 'live'
  );
  RETURN jsonb_build_object('ok', true, 'expires_at', _ends_at, 'already_recorded', false);
END;
$$;

REVOKE ALL ON FUNCTION public.activate_student_premium_plan(uuid, text, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_student_premium_plan(uuid, text, integer, text) TO service_role;
