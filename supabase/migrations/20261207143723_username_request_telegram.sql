CREATE TABLE public.username_request_telegram_deliveries (
  request_id uuid PRIMARY KEY REFERENCES public.username_requests(id) ON DELETE CASCADE,
  queued_at timestamptz NOT NULL DEFAULT now(),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'sending', 'sent', 'unknown')),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  telegram_message_id bigint
);

ALTER TABLE public.username_request_telegram_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.username_request_telegram_deliveries FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.username_request_telegram_deliveries TO service_role;

CREATE INDEX username_request_telegram_queue_idx
  ON public.username_request_telegram_deliveries (state, next_attempt_at, queued_at);

CREATE FUNCTION public.enqueue_username_request_telegram() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.username_request_telegram_deliveries (request_id) VALUES (NEW.id)
  ON CONFLICT (request_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER enqueue_username_request_telegram
AFTER INSERT ON public.username_requests
FOR EACH ROW WHEN (NEW.status = 'pending')
EXECUTE FUNCTION public.enqueue_username_request_telegram();

-- Include requests that were still awaiting review when notifications were enabled.
INSERT INTO public.username_request_telegram_deliveries (request_id, queued_at)
SELECT id, least(created_at, now()) FROM public.username_requests WHERE status = 'pending'
ON CONFLICT (request_id) DO NOTHING;

CREATE FUNCTION public.claim_username_request_telegram()
RETURNS TABLE (request_id uuid, claimed_at timestamptz, telegram_id bigint, current_name text, requested_name text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  recipient bigint;
  checked_at timestamptz;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('username-request-telegram', 0));
  checked_at := clock_timestamp();

  -- An interrupted sender may have delivered the message before losing its reply.
  UPDATE public.username_request_telegram_deliveries AS delivery SET state = 'unknown'
  WHERE delivery.state = 'sending' AND delivery.claimed_at < checked_at - interval '2 minutes';
  IF EXISTS (SELECT 1 FROM public.username_request_telegram_deliveries AS delivery WHERE delivery.state = 'sending')
    OR NOT EXISTS (
      SELECT 1 FROM public.username_request_telegram_deliveries AS delivery
      WHERE delivery.state = 'pending' AND delivery.next_attempt_at <= checked_at
    ) THEN
    RETURN;
  END IF;

  SELECT CASE WHEN count(DISTINCT v.telegram_user_id) = 1 THEN min(v.telegram_user_id) END
  INTO recipient
  FROM public.telegram_verifications AS v
  WHERE v.verified AND v.telegram_user_id > 0 AND lower(btrim(v.telegram_username, ' @')) = 'ias404'
    AND public.has_role(v.user_id, 'admin'::public.app_role);
  IF recipient IS NULL THEN RETURN; END IF;

  RETURN QUERY
  WITH next_request AS (
    SELECT delivery.request_id FROM public.username_request_telegram_deliveries AS delivery
    WHERE delivery.state = 'pending' AND delivery.next_attempt_at <= checked_at
    ORDER BY delivery.queued_at, delivery.request_id
    LIMIT 1 FOR UPDATE SKIP LOCKED
  )
  UPDATE public.username_request_telegram_deliveries AS delivery
  SET state = 'sending', claimed_at = checked_at
  FROM next_request JOIN public.username_requests AS request ON request.id = next_request.request_id
  WHERE delivery.request_id = next_request.request_id
  RETURNING delivery.request_id, delivery.claimed_at, recipient, left(request.current_name, 160), left(request.requested_name, 160);
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_username_request_telegram(), public.claim_username_request_telegram()
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_username_request_telegram() TO service_role;
