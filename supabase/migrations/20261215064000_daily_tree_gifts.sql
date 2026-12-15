-- Preserve unopened gifts and receipts, including study on the day before the calendar.
ALTER TABLE public.christmas_streak_gifts
  DROP CONSTRAINT IF EXISTS christmas_streak_gifts_reward_check,
  ADD CONSTRAINT christmas_streak_gifts_reward_check CHECK (reward IN (
    'premium','bundle','coffee','cocoa','message','snowman','lights','candy',
    'bow','bells','aurora','stars','fireworks'
  ));

INSERT INTO public.christmas_streak_gifts(user_id, earned_on)
SELECT id, DATE '2026-12-14' FROM auth.users WHERE id IN (
  SELECT user_id FROM public.study_sessions WHERE duration_seconds > 0
    AND created_at >= timestamptz '2026-12-14 00:00+03' AND created_at < timestamptz '2026-12-15 00:00+03'
  UNION
  SELECT user_id FROM public.user_points WHERE points > 0
    AND created_at >= timestamptz '2026-12-14 00:00+03' AND created_at < timestamptz '2026-12-15 00:00+03'
    AND source IN ('flashcard_session','mcq_quiz','ministerial_set','video_to_notes',
                   'accuracy_bonus','flashcard','mcq','essay','live_battle')
) ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.christmas_streak_gifts_2026(_open date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _uid uuid := auth.uid();
  _today date := (now() AT TIME ZONE 'Asia/Baghdad')::date;
  _first constant date := DATE '2026-12-15';
  _end constant timestamptz := '2027-01-01 00:00:00+03';
  _calendar constant text[] := ARRAY[
    'coffee','snowman','message','bundle','lights','cocoa', -- 15–20
    'message','candy','message','bow','bells',             -- 21–25
    'message','aurora','message','stars','message','fireworks' -- 26–31
  ];
  _reward text;
  _variant smallint;
  _access jsonb;
  _start timestamptz;
  _expiry timestamptz;
  _gifts jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  IF _today < DATE '2026-12-14' OR now() >= _end THEN
    RETURN jsonb_build_object('active', false);
  END IF;

  -- Issue only today's box on a visit. No client clock, study or streak prerequisite.
  IF _today >= _first THEN
    INSERT INTO public.christmas_streak_gifts(user_id, earned_on) VALUES (_uid, _today)
      ON CONFLICT DO NOTHING;
  END IF;
  IF _open IS NOT NULL THEN
    PERFORM 1 FROM public.user_progress WHERE user_id = _uid FOR UPDATE;
    -- Serialize even for accounts without a progress row, including out-of-order opens.
    PERFORM 1 FROM public.christmas_streak_gifts WHERE user_id = _uid ORDER BY earned_on FOR UPDATE;
    SELECT reward INTO _reward FROM public.christmas_streak_gifts
      WHERE user_id = _uid AND earned_on = _open AND earned_on <= _today;
    IF NOT FOUND THEN RAISE EXCEPTION 'gift_not_earned'; END IF;
    IF _reward IS NULL THEN
      _reward := coalesce(_calendar[1 + (_open - _first)], 'message');
      IF _reward = 'bells' AND random() < 0.20 THEN
        _access := public.premium_access_status();
        IF NOT ((_access->>'is_premium')::boolean AND _access->>'expires_at' IS NULL)
           AND NOT EXISTS (SELECT 1 FROM public.christmas_streak_gifts WHERE user_id = _uid AND reward = 'premium') THEN
          _reward := 'premium';
        END IF;
      END IF;

      -- Never repeat an earlier random award. Each letter has its own unused text.
      IF _reward = 'message' OR EXISTS (
        SELECT 1 FROM public.christmas_streak_gifts WHERE user_id = _uid AND reward = _reward
      ) THEN
        _reward := 'message';
        SELECT n INTO STRICT _variant FROM generate_series(0, 7) n
        WHERE NOT EXISTS (SELECT 1 FROM public.christmas_streak_gifts
          WHERE user_id = _uid AND reward = 'message' AND variant = n)
        ORDER BY n LIMIT 1;
      ELSIF _reward = 'premium' THEN
        _start := greatest(now(), (_access->>'expires_at')::timestamptz);
        _expiry := _start + interval '24 hours';
        INSERT INTO public.subscriptions (
          user_id, paddle_subscription_id, paddle_customer_id, product_id, price_id,
          status, current_period_start, current_period_end, cancel_at_period_end, environment
        ) VALUES (
          _uid, 'christmas26:' || _uid::text || ':' || _open::text, 'promo:' || _uid::text,
          'promo-premium', 'promo-free', 'trialing', _start, _expiry, true, 'live'
        );
      ELSE
        _expiry := _end;
      END IF;
      UPDATE public.christmas_streak_gifts
        SET reward = _reward, opened_at = now(), expires_at = _expiry, variant = _variant
        WHERE user_id = _uid AND earned_on = _open;
    END IF;
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'day', earned_on, 'reward', reward, 'variant', variant, 'expiresAt', expires_at
  ) ORDER BY earned_on), '[]'::jsonb)
  INTO _gifts FROM public.christmas_streak_gifts WHERE user_id = _uid AND earned_on <= _today;
  RETURN jsonb_build_object('active', true, 'gifts', _gifts, 'userId', _uid,
    'today', _today, 'daily', true, 'progress', 0);
END;
$$;
REVOKE ALL ON FUNCTION public.christmas_streak_gifts_2026(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.christmas_streak_gifts_2026(date) TO authenticated;
