-- Galaxy credits are a separate allowance backed by lifetime Tamayzak points.
ALTER TABLE public.study_galaxy_worlds
  ADD COLUMN IF NOT EXISTS galaxy_spent bigint NOT NULL DEFAULT 0 CHECK (galaxy_spent >= 0),
  ADD COLUMN IF NOT EXISTS galaxy_revision integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS galaxy_upgrades jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(galaxy_upgrades) = 'object'),
  ADD COLUMN IF NOT EXISTS galaxy_decor jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(galaxy_decor) = 'object');

CREATE OR REPLACE FUNCTION public.study_galaxy_shop(
  _expected_account uuid, _action text DEFAULT 'read', _item text DEFAULT NULL,
  _slot integer DEFAULT NULL, _target integer DEFAULT NULL, _revision integer DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  account uuid := auth.uid();
  w public.study_galaxy_worlds%ROWTYPE;
  lifetime bigint;
  price integer := 0;
  tier integer;
  piece jsonb;
  slotkey text := _slot::text;
BEGIN
  IF account IS NULL OR account IS DISTINCT FROM _expected_account THEN
    RAISE EXCEPTION 'galaxy_auth_required' USING ERRCODE = '42501';
  END IF;
  IF _action IS NULL OR _action NOT IN ('read','buy','upgrade','decorate','rotate','move','remove') THEN
    RAISE EXCEPTION 'galaxy_invalid_action' USING ERRCODE = '22023';
  END IF;
  -- Existing function creates the world and syncs study-earned items.
  PERFORM public.study_galaxy(account);
  SELECT * INTO STRICT w FROM public.study_galaxy_worlds WHERE user_id = account FOR UPDATE;
  SELECT greatest(0,coalesce((SELECT lifetime_points::bigint FROM public.user_progress WHERE user_id = account),0)) INTO lifetime;
  IF _action <> 'read' THEN
    IF _revision IS DISTINCT FROM w.galaxy_revision THEN RAISE EXCEPTION 'galaxy_stale'; END IF;
    IF _action = 'buy' THEN
      price := CASE _item WHEN 'solar' THEN 350 WHEN 'greenhouse' THEN 500 WHEN 'telescope' THEN 650 WHEN 'relay' THEN 750 WHEN 'habitat' THEN 1000 WHEN 'shuttle' THEN 1500 ELSE NULL END;
      IF price IS NULL OR _item = ANY(w.earned) THEN RAISE EXCEPTION 'galaxy_invalid_purchase'; END IF;
      w.earned := array_append(w.earned,_item);
    ELSIF _action = 'upgrade' THEN
      IF _item IS NULL OR NOT (_item = ANY(w.earned)) OR NOT (w.placements ? _item) THEN RAISE EXCEPTION 'galaxy_build_first'; END IF;
      tier := coalesce((w.galaxy_upgrades ->> _item)::integer,1);
      price := CASE tier WHEN 1 THEN 300 WHEN 2 THEN 600 WHEN 3 THEN 1000 WHEN 4 THEN 1500 ELSE NULL END;
      IF price IS NULL THEN RAISE EXCEPTION 'galaxy_max_upgrade'; END IF;
      w.galaxy_upgrades := jsonb_set(w.galaxy_upgrades,ARRAY[_item],to_jsonb(tier+1),true);
    ELSE
      IF _slot IS NULL OR _slot NOT BETWEEN 1 AND 24 THEN RAISE EXCEPTION 'galaxy_invalid_slot'; END IF;
      piece := w.galaxy_decor -> slotkey;
      IF _action = 'decorate' THEN
        price := CASE _item WHEN 'garden' THEN 150 WHEN 'road' THEN 60 WHEN 'lamp' THEN 90 WHEN 'tree' THEN 75 WHEN 'tower' THEN 250 WHEN 'plaza' THEN 200 ELSE NULL END;
        IF price IS NULL OR piece IS NOT NULL THEN RAISE EXCEPTION 'galaxy_invalid_purchase'; END IF;
        w.galaxy_decor := jsonb_set(w.galaxy_decor,ARRAY[slotkey],jsonb_build_object('item',_item,'rotation',0),true);
      ELSE
        IF piece IS NULL THEN RAISE EXCEPTION 'galaxy_empty_slot'; END IF;
        IF _action = 'rotate' THEN
          w.galaxy_decor := jsonb_set(w.galaxy_decor,ARRAY[slotkey,'rotation'],to_jsonb((coalesce((piece->>'rotation')::integer,0)+1)%4),false);
        ELSIF _action = 'move' THEN
          IF _target IS NULL OR _target NOT BETWEEN 1 AND 24 OR w.galaxy_decor ? _target::text THEN RAISE EXCEPTION 'galaxy_invalid_slot'; END IF;
          w.galaxy_decor := (w.galaxy_decor - slotkey) || jsonb_build_object(_target::text,piece);
        ELSIF _action = 'remove' THEN
          w.galaxy_decor := w.galaxy_decor - slotkey;
        END IF;
      END IF;
    END IF;
    IF price > 0 AND lifetime - w.galaxy_spent < price THEN RAISE EXCEPTION 'galaxy_insufficient_credits'; END IF;
    w.galaxy_spent := w.galaxy_spent + price;
    w.galaxy_revision := w.galaxy_revision + 1;
    UPDATE public.study_galaxy_worlds SET earned=w.earned,galaxy_spent=w.galaxy_spent,galaxy_revision=w.galaxy_revision,galaxy_upgrades=w.galaxy_upgrades,galaxy_decor=w.galaxy_decor WHERE user_id=account;
  END IF;
  RETURN jsonb_build_object('lifetime',lifetime,'balance',greatest(0,lifetime-w.galaxy_spent),'spent',w.galaxy_spent,'revision',w.galaxy_revision,'upgrades',w.galaxy_upgrades,'decor',w.galaxy_decor);
END;
$$;
REVOKE ALL ON FUNCTION public.study_galaxy_shop(uuid,text,text,integer,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.study_galaxy_shop(uuid,text,text,integer,integer,integer) TO authenticated;
