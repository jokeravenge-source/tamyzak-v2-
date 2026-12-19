BEGIN;

CREATE OR REPLACE FUNCTION public.guard_code_character()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.character IS NOT NULL AND jsonb_typeof(NEW.character) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'invalid_character' USING ERRCODE = '22023';
  END IF;
  IF NEW.character ->> 'variant' IS NOT NULL THEN
    -- Match the supported integer catalog exactly: alternate number encodings
    -- must not bypass a renderer that would coerce them to variant 16.
    IF (NEW.character ->> 'variant') !~ '^([1-9]|1[0-8])$' THEN
      RAISE EXCEPTION 'invalid_character_variant' USING ERRCODE = '22023';
    END IF;
    IF NEW.character ->> 'variant' = '18' AND NEW.gender IS DISTINCT FROM 'female' THEN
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
COMMIT;
