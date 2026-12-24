BEGIN;
ALTER TABLE public.character_unlocks DROP CONSTRAINT IF EXISTS character_unlocks_character_key_check;
ALTER TABLE public.character_unlocks ADD CONSTRAINT character_unlocks_character_key_check
  CHECK (character_key IN ('koki', 'samar', 'champagne-gown', 'space-crown'));

CREATE OR REPLACE FUNCTION public.guard_code_character()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.character IS NOT NULL AND jsonb_typeof(NEW.character) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'invalid_character' USING ERRCODE = '22023';
  END IF;
  -- Treat the client-rendered entitlement indicator as server-owned. A
  -- legacy saved choice remains intact but is not entitled by its variant ID.
  IF NEW.character IS NOT NULL THEN
    NEW.character := NEW.character - 'champagneGownUnlocked' - 'spaceCrownUnlocked';
  END IF;
  IF NEW.character ->> 'variant' = '18' AND NEW.gender = 'female' THEN
    IF EXISTS (
      SELECT 1 FROM public.character_unlocks
      WHERE user_id = NEW.user_id AND character_key = 'champagne-gown'
    ) THEN
      NEW.character := NEW.character || '{"champagneGownUnlocked":true}'::jsonb;
    ELSIF TG_OP = 'INSERT' THEN
      -- PostgreSQL runs the INSERT trigger before resolving an UPSERT. A
      -- locked, pre-existing row can retain its old choice; a new row cannot.
      IF NOT EXISTS (
        SELECT 1 FROM public.profiles AS existing
        WHERE existing.user_id = NEW.user_id AND existing.gender = NEW.gender
          AND existing.character ->> 'variant' = '18'
        FOR KEY SHARE
      ) THEN
        RAISE EXCEPTION 'character_code_required' USING ERRCODE = '42501';
      END IF;
    ELSIF OLD.user_id IS DISTINCT FROM NEW.user_id
      OR OLD.gender IS DISTINCT FROM NEW.gender
      OR OLD.character ->> 'variant' IS DISTINCT FROM '18' THEN
      RAISE EXCEPTION 'character_code_required' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF NEW.character ->> 'variant' = '29' THEN
    IF NEW.gender IS NULL OR NEW.gender NOT IN ('female', 'male') OR NOT EXISTS (
      SELECT 1 FROM public.character_unlocks
      WHERE user_id = NEW.user_id AND character_key = 'space-crown'
    ) THEN
      RAISE EXCEPTION 'character_code_required' USING ERRCODE = '42501';
    END IF;
    NEW.character := NEW.character || '{"spaceCrownUnlocked":true}'::jsonb;
  END IF;
  IF NEW.character ->> 'variant' IS NOT NULL THEN
    -- Match the supported integer catalog exactly: alternate number encodings
    -- must not bypass a renderer that would coerce them to variant 16.
    IF (NEW.character ->> 'variant') !~ '^([1-9]|1[0-9]|2[0-9])$' THEN
      RAISE EXCEPTION 'invalid_character_variant' USING ERRCODE = '22023';
    END IF;
    -- Match the gender-specific catalogue for the new public avatars.
    IF ((NEW.character ->> 'variant') IN ('18', '19', '24', '26', '27', '28') AND NEW.gender IS DISTINCT FROM 'female')
      OR ((NEW.character ->> 'variant') IN ('20', '21', '22', '23', '25') AND NEW.gender IS DISTINCT FROM 'male') THEN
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

-- No code or verifier is shipped in this migration. The owner supplies only
-- a bcrypt $2a$ verifier (cost 12) in the server-only Vault.
CREATE OR REPLACE FUNCTION public.redeem_space_crown_code(access_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  _uid uuid := auth.uid();
  _candidate text;
  _verifier text;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'unauthenticated' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.character_unlocks
      WHERE user_id = _uid AND character_key = 'space-crown'
  ) THEN
    RETURN jsonb_build_object('ok', true, 'user_id', _uid, 'character_key', 'space-crown');
  END IF;
  IF NOT public.check_edge_rate_limit(_uid::text, 'space-crown-redemption', 5, 900) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'rate_limited');
  END IF;

  _candidate := btrim(coalesce(access_code, ''));
  IF octet_length(_candidate) NOT BETWEEN 1 AND 72 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_code');
  END IF;

  BEGIN
    SELECT decrypted_secret INTO STRICT _verifier FROM vault.decrypted_secrets
      WHERE name = 'space_crown_unlock_bcrypt';
  EXCEPTION WHEN no_data_found OR too_many_rows OR undefined_table OR invalid_schema_name THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'unavailable');
  END;
  IF _verifier IS NULL OR _verifier !~ '^\$2a\$12\$[./A-Za-z0-9]{53}$' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'unavailable');
  END IF;
  IF extensions.crypt(_candidate, _verifier) IS DISTINCT FROM _verifier THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_code');
  END IF;

  INSERT INTO public.character_unlocks (user_id, character_key)
    VALUES (_uid, 'space-crown')
    ON CONFLICT (user_id, character_key) DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'user_id', _uid, 'character_key', 'space-crown');
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_space_crown_code(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_space_crown_code(text) TO authenticated;

COMMIT;
