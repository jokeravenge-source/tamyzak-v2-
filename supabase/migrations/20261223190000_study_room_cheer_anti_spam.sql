-- Durable cooldowns survive disconnects, room changes and deleted inbox rows.
CREATE TABLE IF NOT EXISTS public.study_room_cheer_limits (
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  last_sent_at timestamptz NOT NULL,
  PRIMARY KEY (sender_id, recipient_id),
  CHECK (sender_id <> recipient_id)
);
ALTER TABLE public.study_room_cheer_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.study_room_cheer_limits FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS study_room_cheer_limits_recipient ON public.study_room_cheer_limits (recipient_id, last_sent_at DESC);

-- Keep cooldown windows for cheers already accepted immediately before deployment.
INSERT INTO public.study_room_cheer_limits (sender_id, recipient_id, last_sent_at)
SELECT e.sender_id, e.recipient_id, max(e.created_at)
FROM public.study_room_encouragements e
JOIN auth.users s ON s.id = e.sender_id
JOIN auth.users r ON r.id = e.recipient_id
WHERE e.created_at > clock_timestamp() - interval '10 minutes'
GROUP BY e.sender_id, e.recipient_id
ON CONFLICT (sender_id, recipient_id) DO UPDATE
SET last_sent_at = greatest(public.study_room_cheer_limits.last_sent_at, EXCLUDED.last_sent_at);

CREATE OR REPLACE FUNCTION public.encourage_study_room_member(_room uuid, _recipient uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  caller uuid := auth.uid();
  sender text;
  accepted_at timestamptz;
  checked_at timestamptz;
  sender_lock bigint;
  recipient_lock bigint;
  cheer_reward constant integer := 5;
BEGIN
  IF caller IS NULL OR _recipient IS NULL OR caller = _recipient
     OR is_banned_from_room(_room)
     OR NOT EXISTS (SELECT 1 FROM study_rooms WHERE id = _room AND is_active)
     OR NOT EXISTS (SELECT 1 FROM study_room_members WHERE room_id = _room AND user_id = _recipient)
     OR EXISTS (SELECT 1 FROM study_room_bans WHERE room_id = _room AND user_id = _recipient) THEN
    RAISE EXCEPTION 'ROOM_MEMBERSHIP_REQUIRED';
  END IF;

  -- Serialize the same participants even when requests come from multiple rooms/devices.
  sender_lock := hashtextextended('study-room-cheer:' || caller::text, 0);
  recipient_lock := hashtextextended('study-room-cheer:' || _recipient::text, 0);
  PERFORM pg_advisory_xact_lock(least(sender_lock, recipient_lock));
  IF sender_lock <> recipient_lock THEN
    PERFORM pg_advisory_xact_lock(greatest(sender_lock, recipient_lock));
  END IF;
  checked_at := clock_timestamp();

  SELECT display_name INTO sender FROM study_room_members WHERE room_id = _room AND user_id = caller FOR NO KEY UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ROOM_MEMBERSHIP_REQUIRED'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.study_room_cheer_limits WHERE sender_id = caller
      AND (last_sent_at > checked_at - interval '1 minute'
        OR (recipient_id = _recipient AND last_sent_at > checked_at - interval '10 minutes'))
  ) THEN RAISE EXCEPTION 'ENCOURAGEMENT_COOLDOWN'; END IF;

  -- Several different accounts must not flood a single student's screen.
  IF EXISTS (
    SELECT 1 FROM public.study_room_cheer_limits WHERE recipient_id = _recipient
      AND last_sent_at > checked_at - interval '20 seconds'
  ) THEN RAISE EXCEPTION 'ENCOURAGEMENT_RECIPIENT_COOLDOWN'; END IF;

  INSERT INTO study_room_encouragements (room_id, sender_id, recipient_id, sender_name, created_at, reward_points)
  VALUES (_room, caller, _recipient, sender, checked_at, cheer_reward)
  ON CONFLICT (room_id, sender_id, recipient_id) DO UPDATE
    SET sender_name = EXCLUDED.sender_name, created_at = EXCLUDED.created_at, seen_at = NULL, reward_points = EXCLUDED.reward_points
    WHERE study_room_encouragements.created_at <= checked_at - interval '10 minutes'
  RETURNING created_at INTO accepted_at;
  IF NOT FOUND THEN RAISE EXCEPTION 'ENCOURAGEMENT_COOLDOWN'; END IF;

  INSERT INTO public.study_room_cheer_limits (sender_id, recipient_id, last_sent_at)
  VALUES (caller, _recipient, accepted_at)
  ON CONFLICT (sender_id, recipient_id) DO UPDATE SET last_sent_at = EXCLUDED.last_sent_at;

  INSERT INTO public.user_points (user_id, source, points, ref_id)
  VALUES (_recipient, 'study_room_cheer', cheer_reward,
    concat_ws(':', _room, caller, extract(epoch from accepted_at)))
  ON CONFLICT (user_id, source, ref_id) WHERE ref_id IS NOT NULL DO NOTHING;

  PERFORM realtime.send('{}'::jsonb, 'changed', 'study-room-inbox:' || _room::text || ':' || _recipient::text, true);
END;
$$;

