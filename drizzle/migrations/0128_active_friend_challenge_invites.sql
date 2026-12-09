-- Owners can add invitees to an active, private friend challenge.
ALTER TABLE public.study_challenge_members
  ADD COLUMN IF NOT EXISTS invited_after_start boolean NOT NULL DEFAULT false;

-- All membership mutations go through the rules in the challenge RPCs.
REVOKE INSERT, UPDATE ON TABLE public.study_challenge_members FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Users can answer challenge invites" ON public.study_challenge_members;

CREATE OR REPLACE FUNCTION public.invite_friends_to_study_challenge(_challenge_id uuid, _invitee_ids uuid[])
RETURNS uuid[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _owner_id uuid := auth.uid();
  _challenge public.study_challenges%ROWTYPE;
  _eligible_ids uuid[];
  _inserted_ids uuid[];
BEGIN
  IF _owner_id IS NULL THEN
    RAISE EXCEPTION 'study_challenge_invite_unavailable';
  END IF;

  -- Serialize invitation batches with other invitations, responses and cancellation.
  SELECT c.* INTO _challenge
  FROM public.study_challenges c
  WHERE c.id = _challenge_id AND c.creator_id = _owner_id
  FOR UPDATE;

  IF NOT FOUND OR _challenge.status <> 'active' OR _challenge.ends_at <= clock_timestamp()
      OR _challenge.is_public OR _challenge.challenge_type <> 'standard' OR _challenge.room_state <> 'running' THEN
    RAISE EXCEPTION 'study_challenge_invite_unavailable';
  END IF;

  SELECT coalesce(array_agg(DISTINCT p.user_id), '{}'::uuid[]) INTO _eligible_ids
  FROM public.profiles p
  WHERE p.user_id = ANY(_invitee_ids) AND p.user_id <> _owner_id
    AND NOT EXISTS (
      SELECT 1 FROM public.study_challenge_members m
      WHERE m.challenge_id = _challenge_id AND m.user_id = p.user_id
    );

  IF cardinality(_eligible_ids) = 0 THEN
    RETURN '{}'::uuid[];
  END IF;

  IF cardinality(_eligible_ids) + (
    SELECT count(*) FROM public.study_challenge_members m
    WHERE m.challenge_id = _challenge_id AND m.user_id <> _owner_id
  ) > 20 THEN
    RAISE EXCEPTION 'study_challenge_invite_limit';
  END IF;

  WITH invited AS (
    INSERT INTO public.study_challenge_members (challenge_id, user_id, invited_by, invited_after_start)
    SELECT _challenge_id, id, _owner_id, true
    FROM unnest(_eligible_ids) AS friend(id)
    ON CONFLICT (challenge_id, user_id) DO NOTHING
    RETURNING user_id
  )
  SELECT coalesce(array_agg(user_id ORDER BY user_id), '{}'::uuid[]) INTO _inserted_ids
  FROM invited;

  RETURN _inserted_ids;
END;
$$;

REVOKE ALL ON FUNCTION public.invite_friends_to_study_challenge(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.invite_friends_to_study_challenge(uuid, uuid[]) TO authenticated;

-- Late invitees start earning time upon accepting. Earlier members retain
-- their existing scoring window, including in public and points challenges.
CREATE OR REPLACE FUNCTION public.study_challenge_saved_ranges(_challenge_id uuid)
RETURNS TABLE(user_id uuid, studied tstzmultirange)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  WITH challenge AS (
    SELECT c.*,
      c.challenge_type = 'all_or_nothing' AND coalesce(c.require_recorded_focus, false) AS only_recorded
    FROM public.study_challenges c
    WHERE c.id = _challenge_id
  ), session_intervals AS (
    SELECT m.user_id,
      greatest(
        lower(span.period), c.starts_at,
        CASE WHEN c.only_recorded OR m.invited_after_start THEN m.joined_at END
      ) AS study_start,
      least(upper(span.period), c.ends_at, now()) AS study_end
    FROM public.study_challenge_members m
    JOIN challenge c ON c.id = m.challenge_id
    JOIN public.study_sessions s ON s.user_id = m.user_id
    LEFT JOIN public.study_timer_focus f ON f.session_id = s.id
    CROSS JOIN LATERAL unnest(
      CASE
        WHEN c.only_recorded AND s.flight_credit_id IS NULL THEN f.periods
        ELSE coalesce(s.study_periods, tstzmultirange(tstzrange(
          s.created_at - make_interval(secs => greatest(0, least(s.duration_seconds, 43200))),
          s.created_at, '[)')))
      END
    ) AS span(period)
    WHERE m.status = 'accepted'
      AND (NOT m.invited_after_start OR m.joined_at IS NOT NULL)
      AND s.created_at > c.starts_at
      AND s.created_at <= c.ends_at
      AND (s.duration_seconds > 0 OR
        (c.only_recorded AND s.flight_credit_id IS NULL AND f.session_id IS NOT NULL))
      AND (NOT c.only_recorded OR (
        m.joined_at IS NOT NULL AND c.room_state IN ('running', 'settled') AND s.created_at <= now()
      ))
  ), session_ranges AS (
    SELECT intervals.user_id,
      range_agg(tstzrange(study_start, study_end, '[)')) AS studied
    FROM session_intervals intervals
    WHERE study_end > study_start
    GROUP BY intervals.user_id
  )
  SELECT m.user_id, coalesce(r.studied, '{}'::tstzmultirange)
  FROM public.study_challenge_members m
  LEFT JOIN session_ranges r ON r.user_id = m.user_id
  WHERE m.challenge_id = _challenge_id AND m.status = 'accepted';
$$;
