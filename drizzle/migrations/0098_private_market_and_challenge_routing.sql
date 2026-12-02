-- Separate student challenge group from scheduled session notices.
INSERT INTO public.battle_channel_settings(id,enabled,chat_id,invite_url,updated_at)
VALUES(true,true,'@dhs6thCHAT','https://t.me/dhs6thCHAT',clock_timestamp())
ON CONFLICT(id) DO UPDATE SET enabled=true,chat_id=EXCLUDED.chat_id,
 invite_url=EXCLUDED.invite_url,updated_at=EXCLUDED.updated_at;

-- One-off private delivery queue. Never expose Telegram IDs to the frontend.
CREATE TABLE IF NOT EXISTS public.code_market_dm_opt_out (
  telegram_id bigint PRIMARY KEY CHECK (telegram_id > 0)
);
CREATE TABLE IF NOT EXISTS public.code_market_dm_deliveries (
  campaign text NOT NULL, telegram_id bigint NOT NULL CHECK (telegram_id > 0),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','sending','sent','failed','unknown','skipped')),
  next_attempt_at timestamptz NOT NULL DEFAULT now(), reserved_at timestamptz,
  PRIMARY KEY(campaign,telegram_id)
);
ALTER TABLE public.code_market_dm_opt_out ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.code_market_dm_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.code_market_dm_opt_out,public.code_market_dm_deliveries FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.code_market_dm_opt_out,public.code_market_dm_deliveries TO service_role;
CREATE INDEX IF NOT EXISTS code_market_dm_pending_idx ON public.code_market_dm_deliveries(campaign,state,next_attempt_at,telegram_id);

INSERT INTO public.code_market_dm_deliveries(campaign,telegram_id)
SELECT DISTINCT '2026-12-02-market-private',v.telegram_user_id
FROM public.telegram_verifications v
WHERE v.verified AND v.telegram_user_id>0
  AND NOT EXISTS(SELECT 1 FROM public.code_market_dm_opt_out o WHERE o.telegram_id=v.telegram_user_id)
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.claim_code_market_dm_batch(_campaign text)
RETURNS TABLE(telegram_id bigint) LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  -- Never retry an ambiguous send after a worker crash.
  UPDATE public.code_market_dm_deliveries d SET state='unknown'
    WHERE d.campaign=_campaign AND d.state='sending' AND d.reserved_at<now()-interval '5 minutes';
  UPDATE public.code_market_dm_deliveries d SET state='skipped'
    WHERE d.campaign=_campaign AND d.state='pending' AND (
      EXISTS(SELECT 1 FROM public.code_market_dm_opt_out o WHERE o.telegram_id=d.telegram_id)
      OR NOT EXISTS(SELECT 1 FROM public.telegram_verifications v WHERE v.verified AND v.telegram_user_id=d.telegram_id));
  RETURN QUERY WITH batch AS (
    SELECT d.telegram_id FROM public.code_market_dm_deliveries d
    WHERE d.campaign=_campaign AND d.state='pending' AND d.next_attempt_at<=now()
    ORDER BY d.next_attempt_at,d.telegram_id LIMIT 20 FOR UPDATE SKIP LOCKED
  )
  UPDATE public.code_market_dm_deliveries d SET state='sending',reserved_at=now()
  FROM batch b WHERE d.campaign=_campaign AND d.telegram_id=b.telegram_id RETURNING d.telegram_id;
END $$;
REVOKE ALL ON FUNCTION public.claim_code_market_dm_batch(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_code_market_dm_batch(text) TO service_role;
