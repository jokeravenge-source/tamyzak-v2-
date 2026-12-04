ALTER TABLE public.study_galaxy_worlds
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'private'
  CHECK (visibility IN ('private', 'friends', 'public'));

CREATE INDEX IF NOT EXISTS study_galaxy_visible_worlds_idx
  ON public.study_galaxy_worlds (visibility, user_id) WHERE visibility <> 'private';

CREATE TABLE IF NOT EXISTS public.study_galaxy_guestbook (
  host_id uuid NOT NULL REFERENCES public.study_galaxy_worlds(user_id) ON DELETE CASCADE,
  visitor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  visit_day date NOT NULL,
  stamp text NOT NULL CHECK (stamp IN ('star', 'orbit', 'leaf')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (host_id, visitor_id, visit_day),
  CHECK (host_id <> visitor_id)
);

CREATE INDEX IF NOT EXISTS study_galaxy_guestbook_recent_idx
  ON public.study_galaxy_guestbook (host_id, created_at DESC);
ALTER TABLE public.study_galaxy_guestbook ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.study_galaxy_guestbook FROM PUBLIC, anon, authenticated;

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
