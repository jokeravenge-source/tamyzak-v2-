-- Preserve the original receipt and its unlocked items when refreshing December 18.
ALTER TABLE public.christmas_streak_gifts
  ADD COLUMN redraw_reward text,
  ADD COLUMN redraw_variant smallint,
  DROP CONSTRAINT IF EXISTS christmas_streak_gifts_reward_check,
  ADD CONSTRAINT christmas_streak_gifts_reward_check CHECK (reward IN (
    'premium','bundle','coffee','cocoa','message','snowman','lights','candy',
    'bow','bells','aurora','stars','fireworks','holly','lantern','stocking',
    'mittens','icicles','gold_garland','bad_luck'
  ));

CREATE OR REPLACE FUNCTION public.draw_christmas_gift_2026(_user_id uuid)
RETURNS TABLE(reward text, variant smallint)
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  -- A pool of 30 outcomes covers all 18 daily boxes plus the redraw without duplicates.
  SELECT prize.reward, prize.variant
  FROM (
    SELECT kind.reward, NULL::smallint AS variant
    FROM unnest(ARRAY[
      'bundle','coffee','cocoa','snowman','lights','candy','bow','bells','aurora',
      'stars','fireworks','holly','lantern','stocking','mittens','icicles','gold_garland','bad_luck'
    ]::text[]) AS kind(reward)
    UNION ALL
    SELECT 'message', note.n::smallint FROM generate_series(0, 11) AS note(n)
  ) AS prize
  WHERE NOT EXISTS (
    SELECT 1 FROM public.christmas_streak_gifts AS prior
    WHERE prior.user_id = _user_id AND (
      (prior.reward = prize.reward AND (prize.reward <> 'message' OR coalesce(prior.variant, 0) = prize.variant))
      OR (prior.redraw_reward = prize.reward AND (prize.reward <> 'message' OR prior.redraw_variant = prize.variant))
    )
  )
  ORDER BY random()
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.draw_christmas_gift_2026(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.christmas_streak_gifts_2026(_open date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _uid uuid := auth.uid();
  _today date := (now() AT TIME ZONE 'Asia/Baghdad')::date;
  _first constant date := DATE '2026-12-15';
  _end constant timestamptz := '2027-01-01 00:00:00+03';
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
      -- Keep the existing December 25 chance and Premium eligibility.
      IF _open = DATE '2026-12-25' AND random() < 0.20 THEN
        _access := public.premium_access_status();
        IF NOT ((_access->>'is_premium')::boolean AND _access->>'expires_at' IS NULL)
           AND NOT EXISTS (SELECT 1 FROM public.christmas_streak_gifts WHERE user_id = _uid AND reward = 'premium') THEN
          _reward := 'premium';
        END IF;
      END IF;

      IF _reward IS NULL THEN
        SELECT prize.reward, prize.variant INTO STRICT _reward, _variant
        FROM public.draw_christmas_gift_2026(_uid) AS prize;
        _expiry := _end;
      ELSE
        _start := greatest(now(), (_access->>'expires_at')::timestamptz);
        _expiry := _start + interval '24 hours';
        INSERT INTO public.subscriptions (
          user_id, paddle_subscription_id, paddle_customer_id, product_id, price_id,
          status, current_period_start, current_period_end, cancel_at_period_end, environment
        ) VALUES (
          _uid, 'christmas26:' || _uid::text || ':' || _open::text, 'promo:' || _uid::text,
          'promo-premium', 'promo-free', 'trialing', _start, _expiry, true, 'live'
        );
      END IF;
      UPDATE public.christmas_streak_gifts
        SET reward = _reward, opened_at = now(), expires_at = _expiry, variant = _variant
        WHERE user_id = _uid AND earned_on = _open;
    END IF;
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'day', earned_on,
    'reward', coalesce(redraw_reward, reward),
    'variant', CASE WHEN redraw_reward IS NOT NULL THEN redraw_variant ELSE variant END,
    'originalReward', CASE WHEN redraw_reward IS NOT NULL THEN reward END,
    'expiresAt', expires_at
  ) ORDER BY earned_on), '[]'::jsonb)
  INTO _gifts FROM public.christmas_streak_gifts WHERE user_id = _uid AND earned_on <= _today;
  RETURN jsonb_build_object('active', true, 'gifts', _gifts, 'userId', _uid,
    'today', _today, 'daily', true, 'progress', 0);
END;
$$;
REVOKE ALL ON FUNCTION public.christmas_streak_gifts_2026(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.christmas_streak_gifts_2026(date) TO authenticated;

-- Refresh only already-opened December 18 boxes. Sealed boxes use the same pool on opening.
WITH replacements AS MATERIALIZED (
  SELECT gift.user_id, next_gift.reward, next_gift.variant
  FROM public.christmas_streak_gifts AS gift
  CROSS JOIN LATERAL public.draw_christmas_gift_2026(gift.user_id) AS next_gift
  WHERE gift.earned_on = DATE '2026-12-18'
    AND gift.reward IS NOT NULL AND gift.opened_at IS NOT NULL AND gift.redraw_reward IS NULL
)
UPDATE public.christmas_streak_gifts AS gift
SET redraw_reward = replacements.reward, redraw_variant = replacements.variant
FROM replacements
WHERE gift.user_id = replacements.user_id AND gift.earned_on = DATE '2026-12-18'
  AND gift.redraw_reward IS NULL;