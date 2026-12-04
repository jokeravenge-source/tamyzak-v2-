-- Temporary admin-only beta. Keep all existing worlds and progress.
CREATE OR REPLACE FUNCTION public.study_galaxy(_expected_account uuid, _item text DEFAULT NULL, _plot integer DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  account uuid := auth.uid();
  world public.study_galaxy_worlds%ROWTYPE;
  seconds bigint;
  days integer;
  earned_items text[];
  collection jsonb;
  next_placements jsonb;
BEGIN
  IF account IS NULL OR account IS DISTINCT FROM _expected_account THEN
    RAISE EXCEPTION 'galaxy_auth_required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles AS r WHERE r.user_id = account AND r.role = 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'galaxy_admin_only' USING ERRCODE = '42501';
  END IF;
  IF (_item IS NULL) <> (_plot IS NULL) OR _plot NOT BETWEEN 0 AND 8 THEN
    RAISE EXCEPTION 'galaxy_invalid_plot' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.study_galaxy_worlds (user_id, biome, seed)
  VALUES (account,
    (ARRAY['azure', 'ember', 'glacier', 'violet'])[1 + floor(random() * 4)::integer],
    floor(random() * 2147483647)::integer)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO STRICT world
  FROM public.study_galaxy_worlds AS w WHERE w.user_id = account FOR UPDATE;

  SELECT coalesce(sum(daily.seconds), 0)::bigint, count(*) FILTER (WHERE daily.seconds >= 300)::integer
  INTO seconds, days
  FROM (
    SELECT sum(s.duration_seconds) AS seconds
    FROM public.study_sessions AS s
    WHERE s.user_id = account AND s.duration_seconds > 0
    GROUP BY (s.created_at AT TIME ZONE 'Asia/Baghdad')::date
  ) AS daily;

  -- Keep previously collected items even if the student removes a saved session.
  WITH rewards(position, item, minutes_needed, days_needed) AS (
    VALUES
      (1, 'beacon', 0, 0),
      (2, 'solar', 15, 0),
      (3, 'greenhouse', 45, 0),
      (4, 'telescope', 90, 0),
      (5, 'relay', 0, 3),
      (6, 'habitat', 180, 0),
      (7, 'shuttle', 0, 7)
  ), status AS (
    SELECT *, item = ANY(world.earned) OR
      (seconds >= minutes_needed * 60 AND days >= days_needed) AS unlocked
    FROM rewards
  )
  SELECT array_agg(item ORDER BY position) FILTER (WHERE unlocked),
    jsonb_agg(jsonb_build_object(
      'id', item, 'minutes', minutes_needed, 'days', days_needed, 'unlocked', unlocked
    ) ORDER BY position)
  INTO earned_items, collection
  FROM status;

  next_placements := world.placements;
  IF _item IS NOT NULL THEN
    IF NOT (_item = ANY(earned_items)) THEN
      RAISE EXCEPTION 'galaxy_item_locked' USING ERRCODE = '22023';
    END IF;
    IF _plot = 0 THEN
      next_placements := next_placements - _item;
    ELSE
      IF EXISTS (
        SELECT 1 FROM jsonb_each(world.placements) AS placed(item, plot)
        WHERE placed.item <> _item AND placed.plot = to_jsonb(_plot)
      ) THEN
        RAISE EXCEPTION 'galaxy_plot_occupied' USING ERRCODE = '23505';
      END IF;
      next_placements := next_placements || jsonb_build_object(_item, _plot);
    END IF;
  END IF;

  IF world.earned IS DISTINCT FROM earned_items OR world.placements IS DISTINCT FROM next_placements THEN
    UPDATE public.study_galaxy_worlds AS w SET earned = earned_items, placements = next_placements
    WHERE w.user_id = account;
  END IF;

  RETURN jsonb_build_object(
    'biome', world.biome, 'seed', world.seed, 'studySeconds', seconds, 'studyDays', days,
    'items', collection, 'placements', next_placements
  );
END;
$$;

REVOKE ALL ON FUNCTION public.study_galaxy(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.study_galaxy(uuid, text, integer) TO authenticated;


CREATE OR REPLACE FUNCTION public.study_galaxy_social(
  _expected_account uuid,
  _action text,
  _target uuid DEFAULT NULL,
  _value text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  account uuid := auth.uid();
  today date := (now() AT TIME ZONE 'Asia/Baghdad')::date;
  host public.study_galaxy_worlds%ROWTYPE;
  notice jsonb;
  host_name text;
  my_stamp text;
  visibility_level text;
BEGIN
  IF account IS NULL OR account IS DISTINCT FROM _expected_account THEN
    RAISE EXCEPTION 'galaxy_auth_required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles AS r WHERE r.user_id = account AND r.role = 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'galaxy_admin_only' USING ERRCODE = '42501';
  END IF;

  IF _action = 'discover' THEN
    SELECT coalesce(jsonb_agg(
      jsonb_build_object('id', found.user_id, 'name', found.display_name, 'biome', found.biome,
        'seed', found.seed, 'friend', found.is_friend, 'buildings', found.buildings)
      ORDER BY found.is_friend DESC, found.display_name, found.user_id), '[]'::jsonb)
    INTO notice
    FROM (
      SELECT w.user_id, w.biome, w.seed, p.display_name,
        (incoming.friend_id IS NOT NULL OR outgoing.friend_id IS NOT NULL) AS is_friend,
        (SELECT count(*)::integer FROM jsonb_object_keys(w.placements)) AS buildings
      FROM public.study_galaxy_worlds w
      JOIN public.profiles p ON p.user_id = w.user_id
      LEFT JOIN public.community_friends incoming ON incoming.owner_id = w.user_id AND incoming.friend_id = account
      LEFT JOIN public.community_friends outgoing ON outgoing.owner_id = account AND outgoing.friend_id = w.user_id
      WHERE w.user_id <> account AND w.visibility <> 'private'
        AND (w.visibility = 'public' OR incoming.friend_id IS NOT NULL)
        AND strpos(lower(coalesce(p.display_name, '')), lower(left(btrim(coalesce(_value, '')), 60))) > 0
      ORDER BY is_friend DESC, p.display_name, w.user_id
      LIMIT 30
    ) found;
    RETURN notice;
  END IF;

  IF _action = 'visibility' THEN
    IF _value IS NULL OR _value NOT IN ('private', 'friends', 'public') THEN
      RAISE EXCEPTION 'galaxy_invalid_visibility' USING ERRCODE = '22023';
    END IF;
    UPDATE public.study_galaxy_worlds SET visibility = _value WHERE user_id = account;
    IF NOT FOUND THEN RAISE EXCEPTION 'galaxy_world_unavailable' USING ERRCODE = '42501'; END IF;
    RETURN to_jsonb(_value);
  END IF;

  IF _action = 'guestbook' THEN
    SELECT w.visibility INTO visibility_level FROM public.study_galaxy_worlds w WHERE w.user_id = account;
    SELECT coalesce(jsonb_agg(
      jsonb_build_object('name', recent.display_name, 'stamp', recent.stamp, 'at', recent.created_at)
      ORDER BY recent.created_at DESC, recent.visitor_id), '[]'::jsonb)
    INTO notice
    FROM (
      SELECT s.visitor_id, s.stamp, s.created_at, p.display_name
      FROM public.study_galaxy_guestbook s
      LEFT JOIN public.profiles p ON p.user_id = s.visitor_id
      WHERE s.host_id = account
      ORDER BY s.created_at DESC, s.visitor_id
      LIMIT 30
    ) recent;
    RETURN jsonb_build_object('visibility', visibility_level, 'entries', notice);
  END IF;

  IF _action IS NULL OR _action NOT IN ('visit', 'stamp') THEN
    RAISE EXCEPTION 'galaxy_invalid_action' USING ERRCODE = '22023';
  END IF;

  SELECT w.* INTO host FROM public.study_galaxy_worlds w
  WHERE w.user_id = _target AND w.user_id <> account
    AND (w.visibility = 'public' OR (w.visibility = 'friends' AND EXISTS (
      SELECT 1 FROM public.community_friends f WHERE f.owner_id = w.user_id AND f.friend_id = account
    )))
  FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'galaxy_world_unavailable' USING ERRCODE = '42501'; END IF;

  IF _action = 'stamp' THEN
    IF _value IS NULL OR _value NOT IN ('star', 'orbit', 'leaf') THEN
      RAISE EXCEPTION 'galaxy_invalid_stamp' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.study_galaxy_guestbook (host_id, visitor_id, visit_day, stamp)
    VALUES (host.user_id, account, today, _value)
    ON CONFLICT (host_id, visitor_id, visit_day) DO UPDATE SET stamp = EXCLUDED.stamp;
    RETURN to_jsonb(_value);
  END IF;

  SELECT display_name INTO host_name FROM public.profiles WHERE user_id = host.user_id;
  SELECT s.stamp INTO my_stamp FROM public.study_galaxy_guestbook s
  WHERE s.host_id = host.user_id AND s.visitor_id = account AND s.visit_day = today;
  RETURN jsonb_build_object('name', host_name, 'biome', host.biome, 'seed', host.seed,
    'placements', host.placements, 'stamp', my_stamp);
END;
$$;

REVOKE ALL ON FUNCTION public.study_galaxy_social(uuid, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.study_galaxy_social(uuid, text, uuid, text) TO authenticated;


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
  IF NOT EXISTS (SELECT 1 FROM public.user_roles AS r WHERE r.user_id = account AND r.role = 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'galaxy_admin_only' USING ERRCODE = '42501';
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
