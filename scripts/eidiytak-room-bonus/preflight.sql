-- Production deployment guard. Run with migration in ONE transaction, before
-- 2026-12-30 15:00 UTC, using the official database migration path.
DO $guard$
BEGIN
  IF clock_timestamp() >= '2026-12-30 15:00+00'::timestamptz THEN
    RAISE EXCEPTION 'Room bonus preflight: event already started; no retrospective installation';
  END IF;
  IF (SELECT count(*) FROM public.eidiytak_contest) <> 1 OR NOT EXISTS (
    SELECT FROM public.eidiytak_contest WHERE singleton
      AND starts_at='2026-12-14 21:00+00'::timestamptz
      AND ends_at='2026-12-31 21:00+00'::timestamptz AND finalized_at IS NULL
  ) THEN RAISE EXCEPTION 'Room bonus preflight: contest identity/state mismatch'; END IF;
  IF NOT EXISTS (SELECT FROM public.study_rooms
    WHERE id='bf158cc7-4750-4d7e-9557-2254ec4daa20'::uuid AND code='37ECJK' AND is_active AND is_public)
  THEN RAISE EXCEPTION 'Room bonus preflight: target public room missing or inactive'; END IF;
  IF to_regclass('public.eidiytak_room_bonus_evidence') IS NOT NULL OR EXISTS (
    SELECT FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public'
      AND p.proname IN ('eidiytak_room_bonus_segment','reconcile_eidiytak_room_bonus_membership',
        'capture_eidiytak_room_bonus_membership','capture_eidiytak_room_bonus_enrolment','capture_eidiytak_room_bonus_room_state','capture_eidiytak_room_bonus_presence')
  ) OR EXISTS (
    SELECT FROM pg_trigger WHERE NOT tgisinternal AND tgname IN
      ('eidiytak_room_bonus_membership','eidiytak_room_bonus_enrolment','eidiytak_room_bonus_room_state','eidiytak_room_bonus_presence')
  ) THEN RAISE EXCEPTION 'Room bonus preflight: objects already exist; inspect before retry'; END IF;
  -- Direct authenticated active-session writes would invalidate the heartbeat
  -- trust assumption. Recheck the live schema rather than grant extra rights.
  IF has_table_privilege('authenticated','public.active_sessions','INSERT,UPDATE,DELETE')
    OR has_table_privilege('anon','public.active_sessions','INSERT,UPDATE,DELETE')
  THEN RAISE EXCEPTION 'Room bonus preflight: active session writes not server-only'; END IF;
END;
$guard$;
