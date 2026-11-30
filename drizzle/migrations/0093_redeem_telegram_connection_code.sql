-- Consume a private one-time Telegram connection code atomically.
CREATE OR REPLACE FUNCTION public.redeem_telegram_connection_code(_code text, _telegram_id bigint, _username text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $redeem$
DECLARE
  target public.telegram_verifications%ROWTYPE;
  checked_at timestamptz;
BEGIN
  IF _code IS NULL OR _code !~ '^[a-f0-9]{48}$' OR _telegram_id IS NULL OR _telegram_id <= 0 THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(930041);
  SELECT * INTO target FROM public.telegram_verifications WHERE token = _code FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  checked_at := clock_timestamp();
  IF target.verified OR target.token_used_at IS NOT NULL OR target.token_expires_at IS NULL
      OR target.token_expires_at <= checked_at THEN RETURN false; END IF;
  UPDATE public.telegram_verifications
    SET telegram_user_id=NULL, telegram_username=NULL, verified=false
    WHERE telegram_user_id=_telegram_id AND user_id<>target.user_id;
  UPDATE public.telegram_verifications SET
    telegram_user_id=_telegram_id, telegram_username=_username, verified=true,
    token_used_at=checked_at, token_expires_at=NULL, connected_at=checked_at,
    last_checked_at=checked_at, last_error=NULL
    WHERE user_id=target.user_id AND token=_code;
  RETURN FOUND;
END;
$redeem$;
REVOKE ALL ON FUNCTION public.redeem_telegram_connection_code(text,bigint,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_telegram_connection_code(text,bigint,text) TO service_role;
