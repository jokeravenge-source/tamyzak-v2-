-- Login and admin streak edits no longer issue gifts. Keep every existing
-- receipt and sealed gift, including those earned under the three-day rule.
DROP TRIGGER IF EXISTS earn_christmas_streak_gift ON public.user_progress;
DROP FUNCTION IF EXISTS public.earn_christmas_streak_gift();

CREATE OR REPLACE FUNCTION public.christmas_streak_gifts_2026(_open date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _uid uuid := auth.uid();
  _today date := (now() AT TIME ZONE 'Asia/Baghdad')::date;
  _end constant timestamptz := '2027-01-01 00:00:00+03';
  _reward text;
  _item text;
  _access jsonb;
  _start timestamptz;
  _expiry timestamptz;
  _pool text[] := ARRAY['message'];
  _gifts jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  IF _today < DATE '2026-12-14' OR now() >= _end THEN
    RETURN jsonb_build_object('active', false);
  END IF;
  IF _open IS NULL THEN
    -- Reconcile missed days as well as today. Session timestamps already
    -- attribute midnight auto-saves to the preceding Baghdad study day.
    INSERT INTO public.christmas_streak_gifts(user_id, earned_on)
    SELECT _uid, activity.day FROM (
      SELECT (created_at AT TIME ZONE 'Asia/Baghdad')::date AS day
      FROM public.study_sessions
      WHERE user_id = _uid AND duration_seconds > 0
        AND created_at BETWEEN timestamptz '2026-12-14 00:00:00+03' AND now()
      UNION
      SELECT (created_at AT TIME ZONE 'Asia/Baghdad')::date
      FROM public.user_points
      WHERE user_id = _uid AND points > 0
        AND created_at BETWEEN timestamptz '2026-12-14 00:00:00+03' AND now()
        AND source IN ('flashcard_session','mcq_quiz','ministerial_set','video_to_notes',
                       'accuracy_bonus','flashcard','mcq','essay','live_battle')
    ) activity
    ORDER BY activity.day
    ON CONFLICT (user_id, earned_on) DO NOTHING;
  ELSE
    -- Use the same lock order as Premium points redemption. No client-supplied
    -- user, reward, subscription deadline or streak count is trusted.
    PERFORM 1 FROM public.user_progress WHERE user_id = _uid FOR UPDATE;
    SELECT reward INTO _reward FROM public.christmas_streak_gifts
      WHERE user_id = _uid AND earned_on = _open AND earned_on <= _today FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'gift_not_earned'; END IF;
    IF _reward IS NULL THEN
      _access := public.premium_access_status();
      IF NOT ((_access->>'is_premium')::boolean AND _access->>'expires_at' IS NULL) THEN
        _pool := array_append(_pool, 'premium');
      END IF;
      FOREACH _item IN ARRAY ARRAY['bundle','coffee','cocoa'] LOOP
        IF NOT EXISTS (SELECT 1 FROM public.christmas_streak_gifts WHERE user_id = _uid AND reward = _item) THEN
          _pool := array_append(_pool, _item);
        END IF;
      END LOOP;
      _reward := _pool[1 + floor(random() * cardinality(_pool))::integer];
      IF _reward = 'premium' THEN
        _start := greatest(now(), (_access->>'expires_at')::timestamptz);
        _expiry := _start + interval '24 hours';
        INSERT INTO public.subscriptions (
          user_id, paddle_subscription_id, paddle_customer_id, product_id, price_id,
          status, current_period_start, current_period_end, cancel_at_period_end, environment
        ) VALUES (
          _uid, 'christmas26:' || _uid::text || ':' || _open::text, 'promo:' || _uid::text,
          'promo-premium', 'promo-free', 'trialing', _start, _expiry, true, 'live'
        );
      ELSIF _reward IN ('bundle', 'coffee', 'cocoa') THEN
        _expiry := _end;
      END IF;
      UPDATE public.christmas_streak_gifts
        SET reward = _reward, opened_at = now(), expires_at = _expiry, variant = floor(random() * 6)::smallint
        WHERE user_id = _uid AND earned_on = _open;
    END IF;
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'day', earned_on, 'reward', reward, 'variant', variant, 'expiresAt', expires_at
  ) ORDER BY earned_on), '[]'::jsonb)
  INTO _gifts FROM public.christmas_streak_gifts WHERE user_id = _uid;
  RETURN jsonb_build_object('active', true, 'gifts', _gifts, 'userId', _uid,
    'today', _today, 'progress', 0);
END;
$$;
REVOKE ALL ON FUNCTION public.christmas_streak_gifts_2026(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.christmas_streak_gifts_2026(date) TO authenticated;
