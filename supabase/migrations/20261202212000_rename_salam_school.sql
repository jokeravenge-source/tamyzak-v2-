-- Rename the existing school in place, preserving school ID, memberships and study totals.
SELECT pg_advisory_xact_lock(7122026,100);
UPDATE public.excellence_league_schools
SET name = 'متميزات السلام'
WHERE id = 21 AND name = 'متميزات الكرخ الثانية' AND governorate = 'بغداد';
UPDATE public.excellence_league_config
SET cached_at = NULL,
    cached_rows = COALESCE((
      SELECT jsonb_agg(CASE WHEN (entry->>'id')::integer = 21 AND entry->>'name' = 'متميزات الكرخ الثانية'
        THEN jsonb_set(entry, '{name}', to_jsonb('متميزات السلام'::text))
        ELSE entry END ORDER BY ord)
      FROM jsonb_array_elements(cached_rows) WITH ORDINALITY AS r(entry,ord)
    ), '[]'::jsonb)
WHERE id = true;
