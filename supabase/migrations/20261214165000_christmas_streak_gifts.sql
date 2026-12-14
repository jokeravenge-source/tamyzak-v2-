-- One sealed gift per eligible Baghdad date. Only the opening RPC can reveal it.
CREATE TABLE IF NOT EXISTS public.christmas_streak_gifts (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  earned_on date NOT NULL CHECK (earned_on BETWEEN DATE '2026-12-14' AND DATE '2026-12-31'),
  reward text CHECK (reward IN ('premium', 'bundle', 'coffee', 'cocoa', 'message')),
  variant smallint,
  opened_at timestamptz,
  expires_at timestamptz,
  PRIMARY KEY (user_id, earned_on)
);
ALTER TABLE public.christmas_streak_gifts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.christmas_streak_gifts FROM PUBLIC, anon, authenticated;

-- Keep sealed gifts even if a later missed login resets the streak.
CREATE OR REPLACE FUNCTION public.earn_christmas_streak_gift()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _today date := (now() AT TIME ZONE 'Asia/Baghdad')::date;
BEGIN
  IF _today BETWEEN DATE '2026-12-14' AND DATE '2026-12-31'
     AND NEW.last_active_date = _today AND NEW.current_streak >= 3
     AND NEW.current_streak % 3 = 0 THEN
    -- At the 60-day cap the counter stays flat. Still require three new days.
    INSERT INTO public.christmas_streak_gifts(user_id, earned_on)
    SELECT NEW.user_id, _today WHERE NOT EXISTS (
      SELECT 1 FROM public.christmas_streak_gifts
      WHERE user_id = NEW.user_id AND earned_on > _today - 3
    ) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.earn_christmas_streak_gift() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS earn_christmas_streak_gift ON public.user_progress;
CREATE TRIGGER earn_christmas_streak_gift
  AFTER INSERT OR UPDATE OF current_streak, last_active_date ON public.user_progress
  FOR EACH ROW EXECUTE FUNCTION public.earn_christmas_streak_gift();

-- Include students who already checked in on launch day.
INSERT INTO public.christmas_streak_gifts(user_id, earned_on)
SELECT p.user_id, p.last_active_date FROM public.user_progress p JOIN auth.users u ON u.id = p.user_id
WHERE p.last_active_date = (now() AT TIME ZONE 'Asia/Baghdad')::date
  AND p.last_active_date BETWEEN DATE '2026-12-14' AND DATE '2026-12-31'
  AND p.current_streak >= 3 AND p.current_streak % 3 = 0
  AND NOT EXISTS (SELECT 1 FROM public.christmas_streak_gifts g
    WHERE g.user_id = p.user_id AND g.earned_on > p.last_active_date - 3)
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.christmas_streak_gifts_2026(_open date DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _uid uuid := auth.uid();
  _today date := (now() AT TIME ZONE 'Asia/Baghdad')::date;
  _end constant timestamptz := '2027-01-01 00:00:00+03';
  _days integer;
  _active date;
  _last date;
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
  IF _open IS NOT NULL THEN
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
  SELECT current_streak, last_active_date INTO _days, _active FROM public.user_progress WHERE user_id = _uid;
  IF _active IS NULL OR _active < _today - 1 THEN _days := 0; END IF;
  SELECT max(earned_on), coalesce(jsonb_agg(jsonb_build_object(
    'day', earned_on, 'reward', reward, 'variant', variant, 'expiresAt', expires_at
  ) ORDER BY earned_on), '[]'::jsonb)
  INTO _last, _gifts FROM public.christmas_streak_gifts WHERE user_id = _uid;
  RETURN jsonb_build_object('active', true, 'gifts', _gifts, 'userId', _uid,
    'progress', CASE WHEN _days = 60 AND _last IS NOT NULL THEN least(2, _active - _last)
                     ELSE coalesce(_days, 0) % 3 END);
END;
$$;
REVOKE ALL ON FUNCTION public.christmas_streak_gifts_2026(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.christmas_streak_gifts_2026(date) TO authenticated;
