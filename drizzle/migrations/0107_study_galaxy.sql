CREATE TABLE IF NOT EXISTS public.study_galaxy_worlds (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  biome text NOT NULL CHECK (biome IN ('azure', 'ember', 'glacier', 'violet')),
  seed integer NOT NULL CHECK (seed >= 0),
  earned text[] NOT NULL DEFAULT ARRAY['beacon']::text[],
  placements jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(placements) = 'object')
);

ALTER TABLE public.study_galaxy_worlds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.study_galaxy_worlds FROM PUBLIC, anon, authenticated;

-- A missing item reads the world. Plot zero moves an earned item back into storage.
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
