-- Visual-only extension. Return the existing public character presentation alongside each contest name.
-- The ranking, refresh cadence, eligibility, finalization and existing grants are unchanged.
CREATE OR REPLACE FUNCTION public.get_eidiytak(_include_board boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  caller uuid := auth.uid();
  checked_at timestamptz := clock_timestamp();
  contest public.eidiytak_contest%ROWTYPE;
  mine public.eidiytak_results%ROWTYPE;
  leaders jsonb := '[]';
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'authentication_required'; END IF;
  SELECT * INTO STRICT contest FROM public.eidiytak_contest;
  IF _include_board THEN
    IF checked_at >= contest.starts_at AND contest.finalized_at IS NULL
      AND (contest.refreshed_at IS NULL OR contest.refreshed_at <= checked_at - interval '1 minute')
      AND pg_try_advisory_xact_lock(20261215, 100) THEN
      SELECT * INTO STRICT contest FROM public.eidiytak_contest;
      IF contest.refreshed_at IS NULL OR contest.refreshed_at <= checked_at - interval '1 minute' THEN
        PERFORM public.refresh_eidiytak_results(checked_at);
        SELECT * INTO STRICT contest FROM public.eidiytak_contest;
      END IF;
    END IF;
    SELECT * INTO mine FROM public.eidiytak_results WHERE user_id = caller;
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'place', r.place, 'seconds', r.seconds, 'mine', r.user_id = caller,
      'name', left(nullif(btrim(p.display_name), ''), 70),
      'gender', p.gender,
      'traits', CASE WHEN jsonb_typeof(p.character::jsonb) = 'object' THEN
        p.character::jsonb - ARRAY(SELECT key FROM jsonb_object_keys(p.character::jsonb) AS keys(key)
          WHERE key NOT IN ('skin', 'hairColor', 'shirt', 'hair', 'accessory', 'blush', 'lipstick', 'eyeshadow', 'muscle', 'headband', 'necklace', 'hat', 'winterOutfit', 'chain', 'accessoryFits', 'variant', 'champagneGownUnlocked'))
        ELSE NULL END
    ) ORDER BY r.place, r.user_id), '[]') INTO leaders
    FROM (
      SELECT * FROM public.eidiytak_results ORDER BY place, user_id LIMIT 30
    ) r
    LEFT JOIN public.profiles p ON p.user_id = r.user_id;
  END IF;
  RETURN jsonb_build_object(
    'phase', CASE
      WHEN contest.finalized_at IS NOT NULL THEN 'final'
      WHEN checked_at >= contest.ends_at THEN 'review'
      WHEN checked_at < contest.starts_at THEN 'upcoming'
      ELSE 'open'
    END,
    'startsAt', contest.starts_at, 'endsAt', contest.ends_at,
    'joined', EXISTS (SELECT FROM public.eidiytak_members WHERE user_id = caller),
    'entrantCount', CASE WHEN _include_board THEN (SELECT count(*) FROM public.eidiytak_members) ELSE 0 END,
    'seconds', coalesce(mine.seconds, 0), 'place', mine.place,
    'leaders', leaders,
    'tiedFirst', _include_board AND (SELECT count(*) FROM public.eidiytak_results WHERE place = 1) > 1
  );
END;
$$;

