BEGIN;
ALTER TABLE public.character_unlocks DROP CONSTRAINT IF EXISTS character_unlocks_character_key_check;
ALTER TABLE public.character_unlocks ADD CONSTRAINT character_unlocks_character_key_check CHECK (character_key IN ('koki','samar'));

CREATE OR REPLACE FUNCTION public.redeem_character_code(access_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid();
  _key text := lower(btrim(coalesce(access_code, '')));
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'unauthenticated' USING ERRCODE = '42501'; END IF;
  IF _key NOT IN ('koki','samar') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_code');
  END IF;
  INSERT INTO public.character_unlocks(user_id, character_key) VALUES (_uid, _key)
    ON CONFLICT (user_id, character_key) DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'user_id', _uid, 'character_key', _key);
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_code_character()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.character IS NOT NULL AND jsonb_typeof(NEW.character) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'invalid_character' USING ERRCODE = '22023';
  END IF;
  IF NEW.character ->> 'variant' IS NOT NULL THEN
    -- Match the supported integer catalog exactly: alternate number encodings
    -- must not bypass a renderer that would coerce them to variant 16.
    IF (NEW.character ->> 'variant') !~ '^([1-9]|1[0-7])$' THEN
      RAISE EXCEPTION 'invalid_character_variant' USING ERRCODE = '22023';
    END IF;
    IF NEW.character ->> 'variant' = '16' AND (
      NEW.gender IS DISTINCT FROM 'female' OR NOT EXISTS (
        SELECT 1 FROM public.character_unlocks WHERE user_id = NEW.user_id AND character_key = 'koki'
      )
    ) THEN
      RAISE EXCEPTION 'character_code_required' USING ERRCODE = '42501';
    END IF;
    IF NEW.character ->> 'variant' = '17' AND (
      NEW.gender IS DISTINCT FROM 'male' OR NOT EXISTS (
        SELECT 1 FROM public.character_unlocks WHERE user_id = NEW.user_id AND character_key = 'samar'
      )
    ) THEN
      RAISE EXCEPTION 'character_code_required' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_character_code(text), public.guard_code_character() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_character_code(text) TO authenticated;
COMMIT;
