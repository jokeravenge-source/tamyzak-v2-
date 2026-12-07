CREATE OR REPLACE FUNCTION public.redeem_character_code(access_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid();
  _code text := lower(btrim(coalesce(access_code, '')));
  _key text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'unauthenticated' USING ERRCODE = '42501'; END IF;
  IF encode(sha256(convert_to(_code, 'UTF8')), 'hex') = '970ec274ca867815174ebe4eff19282000f9495a6c7254e94991d1fb4dc3df30' THEN
    _key := 'koki';
  ELSIF _code = 'samar' THEN
    _key := 'samar';
  ELSE
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_code');
  END IF;
  INSERT INTO public.character_unlocks(user_id, character_key) VALUES (_uid, _key)
    ON CONFLICT (user_id, character_key) DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'user_id', _uid, 'character_key', _key);
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_character_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_character_code(text) TO authenticated;