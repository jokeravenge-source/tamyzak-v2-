-- Eidiytak one-off room-only double hours: 30 Dec 2026, 18:00--24:00 Baghdad.
-- This is prospective evidence capture, not a correction to prior student hours.
-- Deploy before 15:00 UTC. Late installation cannot reconstruct missing evidence.
-- Existing account-selected room is study_account_room(user_id); the canonical
-- public room 37ECJK is bf158cc7-4750-4d7e-9557-2254ec4daa20 in production.
-- Membership can outlive the tab, so it is NOT itself evidence of active study.
-- A 10-second timer heartbeat is the normal server observation cadence; allow
-- up to the existing room-count freshness limit of 15 minutes for throttling.
-- Do not project even one second beyond a corroborating server observation.

CREATE TABLE IF NOT EXISTS public.eidiytak_room_bonus_evidence (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  membership_periods tstzmultirange NOT NULL DEFAULT '{}'::tstzmultirange,
  selected_from timestamptz,
  last_timer_started_at timestamptz,
  last_presence_at timestamptz,
  last_presence_running boolean NOT NULL DEFAULT false,
  confirmed_periods tstzmultirange NOT NULL DEFAULT '{}'::tstzmultirange
);
--> statement-breakpoint
ALTER TABLE public.eidiytak_room_bonus_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eidiytak_room_bonus_evidence FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.eidiytak_room_bonus_evidence FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.eidiytak_room_bonus_evidence TO service_role;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.eidiytak_room_bonus_segment(
  _previous_at timestamptz, _previous_timer timestamptz, _previous_running boolean,
  _observed_at timestamptz, _started_at timestamptz, _running boolean,
  _seed_lease boolean, _membership tstzmultirange
) RETURNS tstzmultirange
LANGUAGE sql IMMUTABLE
SET search_path TO ''
AS $function$
  WITH candidate AS (
    SELECT CASE
      WHEN _previous_timer = _started_at AND _previous_running THEN _previous_at
      -- A server-created new lease followed by a timely running heartbeat is
      -- also two observations. Never seed a resumed or paused existing timer.
      WHEN _previous_timer IS DISTINCT FROM _started_at AND _seed_lease AND _running THEN _started_at
      ELSE NULL END AS begins
  )
  SELECT CASE
    WHEN begins IS NOT NULL AND _observed_at > begins
      AND _observed_at - begins <= interval '15 minutes'
    THEN _membership * tstzmultirange(tstzrange(begins, _observed_at, '[)'))
      * tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz, '2026-12-30 21:00+00'::timestamptz, '[)'))
    ELSE '{}'::tstzmultirange END
  FROM candidate;
$function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.eidiytak_room_bonus_segment(timestamptz,timestamptz,boolean,timestamptz,timestamptz,boolean,boolean,tstzmultirange) FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.reconcile_eidiytak_room_bonus_membership(_user_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  _start constant timestamptz := '2026-12-30 15:00+00';
  _end constant timestamptz := '2026-12-30 21:00+00';
  _room constant uuid := 'bf158cc7-4750-4d7e-9557-2254ec4daa20';
  _at timestamptz;
  _selected boolean;
  _entrant boolean;
  _row public.eidiytak_room_bonus_evidence%ROWTYPE;
  _presence public.active_sessions%ROWTYPE;
BEGIN
  IF clock_timestamp() >= _end THEN RETURN; END IF;
  IF NOT EXISTS (SELECT FROM public.eidiytak_room_bonus_evidence WHERE user_id = _user_id)
    AND NOT EXISTS (SELECT FROM public.study_room_members WHERE user_id = _user_id AND room_id = _room)
  THEN RETURN; END IF;

  -- Serialize only this event's evidence updates for this account. No lock on
  -- another user's timer and no changes to the normal timer or membership row.
  PERFORM pg_advisory_xact_lock(hashtextextended('eidiytak-room-bonus-20261230:' || _user_id::text, 0));
  _at := clock_timestamp();
  IF _at >= _end THEN RETURN; END IF;
  _entrant := EXISTS (SELECT FROM public.eidiytak_members WHERE user_id = _user_id AND joined_at < _end)
    AND EXISTS (SELECT FROM public.eidiytak_contest WHERE singleton
      AND starts_at = '2026-12-14 21:00+00'::timestamptz
      AND ends_at = '2026-12-31 21:00+00'::timestamptz
      AND finalized_at IS NULL);
  _selected := _entrant AND public.study_account_room(_user_id) = _room AND EXISTS (
    SELECT FROM public.study_rooms WHERE id = _room AND code = '37ECJK' AND is_active
  );
  SELECT * INTO _row FROM public.eidiytak_room_bonus_evidence WHERE user_id = _user_id FOR UPDATE;

  IF NOT FOUND THEN
    IF _selected IS NOT TRUE THEN RETURN; END IF;
    INSERT INTO public.eidiytak_room_bonus_evidence(user_id, selected_from)
      VALUES (_user_id, greatest(_start, _at));
    -- A freshly observed, server-backed timer may already be running when a
    -- member joins. Seed an observation, never a credited interval.
    SELECT a.* INTO _presence FROM public.active_sessions a
      JOIN public.study_timer_leases l ON l.user_id = a.user_id AND l.started_at = a.started_at
      WHERE a.user_id = _user_id AND a.last_seen_at BETWEEN _at - interval '15 minutes' AND _at;
    IF FOUND THEN
      UPDATE public.eidiytak_room_bonus_evidence SET
        last_timer_started_at = _presence.started_at, last_presence_at = _presence.last_seen_at,
        last_presence_running = _presence.is_running IS TRUE
      WHERE user_id = _user_id;
    END IF;
    RETURN;
  END IF;

  IF _selected IS TRUE AND _row.selected_from IS NULL THEN
    UPDATE public.eidiytak_room_bonus_evidence SET selected_from = greatest(_start, _at)
      WHERE user_id = _user_id;
    -- Re-entry or enrolment may follow a period without observed heartbeats.
    -- A newer fresh server heartbeat is a baseline, never retrospective credit.
    SELECT a.* INTO _presence FROM public.active_sessions a
      JOIN public.study_timer_leases l ON l.user_id = a.user_id AND l.started_at = a.started_at
      WHERE a.user_id = _user_id AND a.last_seen_at BETWEEN _at - interval '15 minutes' AND _at
      AND (_row.last_presence_at IS NULL OR a.last_seen_at > _row.last_presence_at);
    IF FOUND THEN
      UPDATE public.eidiytak_room_bonus_evidence SET
        last_timer_started_at = _presence.started_at, last_presence_at = _presence.last_seen_at,
        last_presence_running = _presence.is_running IS TRUE
      WHERE user_id = _user_id;
    END IF;
  ELSIF _selected IS NOT TRUE AND _row.selected_from IS NOT NULL THEN
    UPDATE public.eidiytak_room_bonus_evidence SET selected_from = NULL,
      membership_periods = membership_periods + CASE WHEN _at > _row.selected_from
        THEN tstzmultirange(tstzrange(_row.selected_from, _at, '[)'))
        ELSE '{}'::tstzmultirange END
      WHERE user_id = _user_id;
  END IF;
END;
$function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.reconcile_eidiytak_room_bonus_membership(uuid) FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.capture_eidiytak_room_bonus_membership()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.reconcile_eidiytak_room_bonus_membership(OLD.user_id);
  ELSE
    IF TG_OP = 'UPDATE' AND OLD.user_id IS DISTINCT FROM NEW.user_id THEN
      PERFORM public.reconcile_eidiytak_room_bonus_membership(OLD.user_id);
    END IF;
    PERFORM public.reconcile_eidiytak_room_bonus_membership(NEW.user_id);
  END IF;
  RETURN NULL;
END;
$function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.capture_eidiytak_room_bonus_membership() FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.capture_eidiytak_room_bonus_enrolment()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.reconcile_eidiytak_room_bonus_membership(OLD.user_id);
  ELSE
    PERFORM public.reconcile_eidiytak_room_bonus_membership(NEW.user_id);
  END IF;
  RETURN NULL;
END;
$function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.capture_eidiytak_room_bonus_enrolment() FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.capture_eidiytak_room_bonus_room_state()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE _uid uuid;
BEGIN
  IF NEW.id <> 'bf158cc7-4750-4d7e-9557-2254ec4daa20'::uuid OR
    NEW.is_active IS NOT DISTINCT FROM OLD.is_active OR
    clock_timestamp() >= '2026-12-30 21:00+00'::timestamptz THEN RETURN NULL; END IF;
  FOR _uid IN (
    SELECT user_id FROM public.study_room_members WHERE room_id = NEW.id
    UNION
    SELECT user_id FROM public.eidiytak_room_bonus_evidence WHERE selected_from IS NOT NULL
    ORDER BY user_id
  ) LOOP
    PERFORM public.reconcile_eidiytak_room_bonus_membership(_uid);
  END LOOP;
  RETURN NULL;
END;
$function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.capture_eidiytak_room_bonus_room_state() FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.capture_eidiytak_room_bonus_presence()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  _start constant timestamptz := '2026-12-30 15:00+00';
  _end constant timestamptz := '2026-12-30 21:00+00';
  _user_id uuid;
  _at timestamptz;
  _observed_at timestamptz;
  _started_at timestamptz;
  _running boolean;
  _seed_lease boolean;
  _row public.eidiytak_room_bonus_evidence%ROWTYPE;
  _membership tstzmultirange;
BEGIN
  -- Allow a late corroborating heartbeat/stop through the freshness limit
  -- after midnight, but the awarded range always ends at midnight Baghdad.
  _at := clock_timestamp();
  IF _at < _start - interval '15 minutes' OR _at > _end + interval '15 minutes' THEN RETURN NULL; END IF;
  IF TG_OP = 'DELETE' THEN _user_id := OLD.user_id; ELSE _user_id := NEW.user_id; END IF;
  IF NOT EXISTS (SELECT FROM public.eidiytak_room_bonus_evidence WHERE user_id = _user_id)
    OR NOT EXISTS (SELECT FROM public.eidiytak_members WHERE user_id = _user_id AND joined_at < _end)
  THEN RETURN NULL; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('eidiytak-room-bonus-20261230:' || _user_id::text, 0));
  _at := clock_timestamp();
  IF _at > _end + interval '15 minutes' THEN RETURN NULL; END IF;
  SELECT * INTO _row FROM public.eidiytak_room_bonus_evidence WHERE user_id = _user_id FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (SELECT FROM public.eidiytak_members WHERE user_id = _user_id AND joined_at < _end)
  THEN RETURN NULL; END IF;

  IF TG_OP = 'DELETE' THEN
    -- Normal finish/discard/expiry removes this trusted presence row. A stop
    -- is a server observation, but never seed a timer or bridge a stale gap.
    _started_at := OLD.started_at;
    _observed_at := _at;
    _running := false;
    _seed_lease := false;
    IF _row.last_timer_started_at IS DISTINCT FROM _started_at THEN RETURN NULL; END IF;
  ELSE
    _started_at := NEW.started_at;
    _observed_at := NEW.last_seen_at;
    _running := NEW.is_running IS TRUE;
    -- Authenticated users no longer have direct write grants on active_sessions.
    -- Require the matching server lease nonetheless. A client-supplied timestamp
    -- cannot establish room history or extend the event beyond observed time.
    _seed_lease := EXISTS (
      SELECT FROM public.study_timer_leases WHERE user_id = _user_id AND started_at = _started_at
    );
    IF NOT _seed_lease OR _observed_at IS NULL OR _observed_at > _at OR _observed_at < _started_at THEN RETURN NULL; END IF;
  END IF;

  IF _row.last_timer_started_at = _started_at AND _row.last_presence_at >= _observed_at THEN RETURN NULL; END IF;
  _membership := _row.membership_periods;
  IF _row.selected_from IS NOT NULL AND _observed_at > _row.selected_from THEN
    _membership := _membership + tstzmultirange(tstzrange(_row.selected_from, _observed_at, '[)'));
  END IF;
  UPDATE public.eidiytak_room_bonus_evidence SET
    confirmed_periods = confirmed_periods + public.eidiytak_room_bonus_segment(
      _row.last_presence_at, _row.last_timer_started_at, _row.last_presence_running,
      _observed_at, _started_at, _running, _seed_lease, _membership
    ),
    last_timer_started_at = _started_at,
    last_presence_at = _observed_at,
    last_presence_running = _running
  WHERE user_id = _user_id;
  RETURN NULL;
END;
$function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.capture_eidiytak_room_bonus_presence() FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
-- Creating triggers takes a table lock, so the migration/transaction seeds the
-- currently selected members without an unobserved join/leave race.
DROP TRIGGER IF EXISTS eidiytak_room_bonus_membership ON public.study_room_members;
CREATE TRIGGER eidiytak_room_bonus_membership
  AFTER INSERT OR UPDATE OF user_id, room_id, last_seen_at OR DELETE ON public.study_room_members
  FOR EACH ROW EXECUTE FUNCTION public.capture_eidiytak_room_bonus_membership();
--> statement-breakpoint
DROP TRIGGER IF EXISTS eidiytak_room_bonus_enrolment ON public.eidiytak_members;
CREATE TRIGGER eidiytak_room_bonus_enrolment
  AFTER INSERT OR DELETE ON public.eidiytak_members
  FOR EACH ROW EXECUTE FUNCTION public.capture_eidiytak_room_bonus_enrolment();
--> statement-breakpoint
DROP TRIGGER IF EXISTS eidiytak_room_bonus_room_state ON public.study_rooms;
CREATE TRIGGER eidiytak_room_bonus_room_state
  AFTER UPDATE OF is_active ON public.study_rooms
  FOR EACH ROW EXECUTE FUNCTION public.capture_eidiytak_room_bonus_room_state();
--> statement-breakpoint
DROP TRIGGER IF EXISTS eidiytak_room_bonus_presence ON public.active_sessions;
CREATE TRIGGER eidiytak_room_bonus_presence
  AFTER INSERT OR UPDATE OF last_seen_at, is_running, started_at OR DELETE ON public.active_sessions
  FOR EACH ROW EXECUTE FUNCTION public.capture_eidiytak_room_bonus_presence();
--> statement-breakpoint
-- Seed prospective membership only. This never uses client-supplied joined_at
-- or a retrospective last_seen_at as actual time spent in the room.
DO $seed$
DECLARE _uid uuid;
BEGIN
  FOR _uid IN SELECT r.user_id FROM public.study_room_members r JOIN public.eidiytak_members m USING (user_id)
    WHERE r.room_id = 'bf158cc7-4750-4d7e-9557-2254ec4daa20'::uuid ORDER BY r.user_id
  LOOP
    PERFORM public.reconcile_eidiytak_room_bonus_membership(_uid);
  END LOOP;
END;
$seed$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.refresh_eidiytak_results(_at timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  contest public.eidiytak_contest%ROWTYPE;
  cutoff timestamptz;
BEGIN
  SELECT * INTO STRICT contest FROM public.eidiytak_contest;
  IF contest.finalized_at IS NOT NULL THEN RETURN; END IF;
  cutoff := least(contest.ends_at, _at);

  WITH timer_clipped AS (
    SELECT m.user_id,
      greatest(lower(focus.period), m.joined_at, contest.starts_at) AS begins,
      least(upper(focus.period), s.created_at, cutoff) AS finishes
    FROM public.eidiytak_members m
    JOIN public.study_sessions s ON s.user_id = m.user_id
      AND s.created_at > greatest(contest.starts_at, m.joined_at)
      AND s.created_at <= cutoff
    JOIN public.study_timer_focus f ON f.session_id = s.id
    CROSS JOIN LATERAL unnest(f.periods) focus(period)
    WHERE NOT isempty(focus.period)
      AND isfinite(lower(focus.period)) AND isfinite(upper(focus.period))

  ), flight_clipped AS (
    -- A flight can start before an entrant joins. Credit the portion after
    -- both the contest start and the entrant's recorded join time.
    SELECT m.user_id,
      greatest(lower(c.period), m.joined_at, contest.starts_at) AS begins,
      least(upper(c.period), cutoff) AS finishes
    FROM public.eidiytak_members m
    JOIN public.study_flight_study_credits c ON c.user_id = m.user_id
    WHERE m.joined_at <= cutoff
      AND lower(c.period) < cutoff
      AND upper(c.period) > greatest(m.joined_at, contest.starts_at)
      AND isfinite(lower(c.period)) AND isfinite(upper(c.period))
  ), clipped AS (
    SELECT * FROM timer_clipped
    UNION ALL
    SELECT * FROM flight_clipped
  ), merged AS (
    SELECT user_id, range_agg(tstzrange(begins, finishes, '[)')) AS periods
    FROM clipped
    WHERE finishes > begins
    GROUP BY user_id
  ), timer_merged AS (
    SELECT user_id, range_agg(tstzrange(begins, finishes, '[)')) AS periods
    FROM timer_clipped WHERE finishes > begins GROUP BY user_id
  ), flight_merged AS (
    SELECT user_id, range_agg(tstzrange(begins, finishes, '[)')) AS periods
    FROM flight_clipped WHERE finishes > begins GROUP BY user_id
  ), room_bonus AS (
    -- Only recorded timer focus that intersects independently corroborated room
    -- presence. Never multiply the base union or an administrative correction.
    -- If flight evidence overlaps a timer, do not grant a second credit for
    -- the contradictory overlap. All other flight seconds remain in the base.
    SELECT t.user_id,
      floor(sum(extract(epoch FROM upper(span.period) - lower(span.period))))::integer AS seconds
    FROM timer_merged t
    JOIN public.eidiytak_room_bonus_evidence e USING (user_id)
    LEFT JOIN flight_merged flight USING (user_id)
    CROSS JOIN LATERAL unnest(
      (t.periods * e.confirmed_periods *
        tstzmultirange(tstzrange('2026-12-30 15:00+00'::timestamptz, '2026-12-30 21:00+00'::timestamptz, '[)')))
      - coalesce(flight.periods, '{}'::tstzmultirange)
    ) span(period)
    WHERE contest.starts_at = '2026-12-14 21:00+00'::timestamptz
    GROUP BY t.user_id
  ), recorded_base AS (
    SELECT m.user_id, floor(sum(extract(epoch FROM upper(span.period) - lower(span.period))))::integer AS seconds,
      max(upper(span.period)) AS reached_at
    FROM merged m
    CROSS JOIN LATERAL unnest(m.periods) span(period)
    GROUP BY m.user_id
  ), recorded_totals AS (
    SELECT b.user_id, b.seconds + coalesce(x.seconds, 0) AS seconds, b.reached_at
    FROM recorded_base b LEFT JOIN room_bonus x USING (user_id)
  ), corrections AS (
    SELECT h.user_id, sum(h.seconds)::integer AS seconds, max(h.approved_at) AS reached_at
    FROM public.study_hour_corrections h
    JOIN public.eidiytak_members m ON m.user_id = h.user_id
    WHERE h.contest_starts_at = contest.starts_at
      AND m.joined_at <= h.approved_at AND h.approved_at <= cutoff
    GROUP BY h.user_id
  ), totals AS (
    SELECT coalesce(r.user_id, c.user_id) AS user_id,
      (coalesce(r.seconds, 0) + coalesce(c.seconds, 0))::integer AS seconds,
      greatest(r.reached_at, c.reached_at) AS reached_at
    FROM recorded_totals r FULL OUTER JOIN corrections c ON r.user_id = c.user_id
  ), ranked AS (
    SELECT user_id, seconds, rank() OVER (ORDER BY seconds DESC, reached_at ASC)::integer AS place
    FROM totals
    WHERE seconds > 0
  ), updated_scores AS (
    INSERT INTO public.eidiytak_results AS cached (user_id, seconds, place)
    SELECT user_id, seconds, place FROM ranked
    ON CONFLICT (user_id) DO UPDATE
      SET seconds = excluded.seconds, place = excluded.place
    WHERE (cached.seconds, cached.place) IS DISTINCT FROM (excluded.seconds, excluded.place)
  )
  -- Remove only cached entries that no longer have eligible study time.
  DELETE FROM public.eidiytak_results AS cached
  WHERE NOT EXISTS (SELECT 1 FROM ranked WHERE ranked.user_id = cached.user_id);

  UPDATE public.eidiytak_contest SET refreshed_at = _at WHERE singleton;
END;
$function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.refresh_eidiytak_results(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_eidiytak_results(timestamptz) TO service_role;
