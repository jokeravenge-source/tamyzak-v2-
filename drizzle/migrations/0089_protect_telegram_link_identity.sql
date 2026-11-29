-- Only trusted webhook/start/recheck Edge Functions may write linked Telegram identities.
-- Clients may continue reading their own connection under existing RLS.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.telegram_verifications FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.telegram_verifications TO service_role;
