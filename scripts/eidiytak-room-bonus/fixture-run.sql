-- Run AFTER 0186 in the isolated database, with clock_timestamp replaced
-- only by public.test_room_bonus_clock() in the migration copy.
SELECT fixture_assert((SELECT isempty(confirmed_periods) AND last_presence_at IS NULL AND selected_from='2026-12-30 15:00+00'
 FROM public.eidiytak_room_bonus_evidence WHERE user_id='00000000-0000-0000-0000-000000000001'),'seed stale member has no confirmed presence');
SELECT fixture_assert(NOT has_table_privilege('authenticated','public.eidiytak_room_bonus_evidence','SELECT,INSERT,UPDATE,DELETE')
 AND NOT has_table_privilege('anon','public.eidiytak_room_bonus_evidence','SELECT,INSERT,UPDATE,DELETE')
 AND NOT has_function_privilege('authenticated','public.reconcile_eidiytak_room_bonus_membership(uuid)','EXECUTE'),'ledger and tracker inaccessible to students');

-- A: requested acceptance: room 14:40--15:10 and 15:30--15:50 (only after 15:00);
-- validated timer focus 14:50--15:40. 50 min base + 20 min bonus = 70 min.
SELECT fixture_set_time('2026-12-30 14:55+00');
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock() WHERE user_id='00000000-0000-0000-0000-000000000001';
SELECT fixture_assert((SELECT isempty(confirmed_periods) FROM public.eidiytak_room_bonus_evidence WHERE user_id='00000000-0000-0000-0000-000000000001'),'no before-event or single-observation credit');
SELECT fixture_set_time('2026-12-30 15:05+00');
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock() WHERE user_id='00000000-0000-0000-0000-000000000001';
SELECT fixture_set_time('2026-12-30 15:10+00');
DELETE FROM public.study_room_members WHERE user_id='00000000-0000-0000-0000-000000000001';
SELECT fixture_set_time('2026-12-30 15:15+00');
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock() WHERE user_id='00000000-0000-0000-0000-000000000001';
SELECT fixture_set_time('2026-12-30 15:30+00');
INSERT INTO public.study_room_members(room_id,user_id,last_seen_at) VALUES ('bf158cc7-4750-4d7e-9557-2254ec4daa20','00000000-0000-0000-0000-000000000001',public.test_room_bonus_clock());
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock() WHERE user_id='00000000-0000-0000-0000-000000000001';
SELECT fixture_set_time('2026-12-30 15:40+00');
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock() WHERE user_id='00000000-0000-0000-0000-000000000001';
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock() WHERE user_id='00000000-0000-0000-0000-000000000001';
SELECT fixture_assert((SELECT confirmed_periods = '{["2026-12-30 15:00+00","2026-12-30 15:10+00"),["2026-12-30 15:30+00","2026-12-30 15:40+00")}'::tstzmultirange
 FROM public.eidiytak_room_bonus_evidence WHERE user_id='00000000-0000-0000-0000-000000000001'),'room gaps and duplicate heartbeats');
INSERT INTO public.study_sessions(id,user_id,created_at) VALUES ('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001','2026-12-30 15:40+00');
INSERT INTO public.study_timer_focus VALUES ('00000000-0000-0000-0000-000000000011','{["2026-12-30 14:50+00","2026-12-30 15:40+00")}'::tstzmultirange);
DELETE FROM public.study_timer_leases WHERE user_id='00000000-0000-0000-0000-000000000001';
DELETE FROM public.active_sessions WHERE user_id='00000000-0000-0000-0000-000000000001';
SELECT public.refresh_eidiytak_results(public.test_room_bonus_clock());
SELECT fixture_assert((SELECT seconds=4200 FROM public.eidiytak_results WHERE user_id='00000000-0000-0000-0000-000000000001'),'requested 4200 seconds');
SELECT public.refresh_eidiytak_results(public.test_room_bonus_clock());
SELECT fixture_assert((SELECT seconds=4200 FROM public.eidiytak_results WHERE user_id='00000000-0000-0000-0000-000000000001'),'repeated refresh idempotent');

-- B: multiple memberships and selection switches. Other is selected for first
-- two minutes, target only after an explicit new server-observed selection.
SELECT fixture_set_time('2026-12-30 16:00+00');
INSERT INTO public.study_room_members(room_id,user_id,last_seen_at) VALUES
 ('bf158cc7-4750-4d7e-9557-2254ec4daa20','00000000-0000-0000-0000-000000000002','2026-12-30 15:59+00'),
 ('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000002','2026-12-30 16:00+00');
INSERT INTO public.study_timer_leases VALUES ('00000000-0000-0000-0000-000000000002','2026-12-30 16:00+00');
INSERT INTO public.active_sessions VALUES ('00000000-0000-0000-0000-000000000002','2026-12-30 16:00+00','2026-12-30 16:00+00',true);
SELECT fixture_set_time('2026-12-30 16:02+00');
UPDATE public.study_room_members SET last_seen_at=public.test_room_bonus_clock() WHERE user_id='00000000-0000-0000-0000-000000000002' AND room_id='bf158cc7-4750-4d7e-9557-2254ec4daa20';
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock() WHERE user_id='00000000-0000-0000-0000-000000000002';
SELECT fixture_set_time('2026-12-30 16:07+00');
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock(),is_running=false WHERE user_id='00000000-0000-0000-0000-000000000002';
SELECT fixture_set_time('2026-12-30 16:10+00');
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock(),is_running=true WHERE user_id='00000000-0000-0000-0000-000000000002';
SELECT fixture_set_time('2026-12-30 16:26+00');
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock() WHERE user_id='00000000-0000-0000-0000-000000000002';
SELECT fixture_assert((SELECT confirmed_periods='{["2026-12-30 16:02+00","2026-12-30 16:07+00")}'::tstzmultirange
 FROM public.eidiytak_room_bonus_evidence WHERE user_id='00000000-0000-0000-0000-000000000002'),'canonical selection, pause, stale 16-minute gap');

-- E/F: a pre-existing room selection is not recorded for a non-entrant.
-- When a student enrols during the event the enrolment trigger starts
-- prospective evidence without requiring them to leave/rejoin the room.
SELECT fixture_set_time('2026-12-30 16:30+00');
INSERT INTO public.study_room_members(room_id,user_id,last_seen_at) VALUES
 ('bf158cc7-4750-4d7e-9557-2254ec4daa20','00000000-0000-0000-0000-000000000005',public.test_room_bonus_clock()),
 ('bf158cc7-4750-4d7e-9557-2254ec4daa20','00000000-0000-0000-0000-000000000006',public.test_room_bonus_clock());
INSERT INTO public.study_timer_leases VALUES ('00000000-0000-0000-0000-000000000005','2026-12-30 16:30+00'),
 ('00000000-0000-0000-0000-000000000006','2026-12-30 16:30+00');
INSERT INTO public.active_sessions VALUES ('00000000-0000-0000-0000-000000000005','2026-12-30 16:30+00','2026-12-30 16:30+00',true),
 ('00000000-0000-0000-0000-000000000006','2026-12-30 16:30+00','2026-12-30 16:30+00',true);
SELECT fixture_assert(NOT EXISTS(SELECT FROM public.eidiytak_room_bonus_evidence WHERE user_id IN ('00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000006')),'nonparticipants not recorded');
SELECT fixture_set_time('2026-12-30 16:35+00');
INSERT INTO public.eidiytak_members VALUES ('00000000-0000-0000-0000-000000000005',public.test_room_bonus_clock());
SELECT fixture_set_time('2026-12-30 16:40+00');
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock() WHERE user_id IN ('00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000006');
SELECT fixture_assert((SELECT confirmed_periods='{["2026-12-30 16:35+00","2026-12-30 16:40+00")}'::tstzmultirange FROM public.eidiytak_room_bonus_evidence WHERE user_id='00000000-0000-0000-0000-000000000005'),'mid-event enrolment captures after join only');
SELECT fixture_assert(NOT EXISTS(SELECT FROM public.eidiytak_room_bonus_evidence WHERE user_id='00000000-0000-0000-0000-000000000006'),'unrelated target-room student still not recorded');
INSERT INTO public.study_sessions(id,user_id,created_at) VALUES ('00000000-0000-0000-0000-000000000015','00000000-0000-0000-0000-000000000005','2026-12-30 16:40+00');
INSERT INTO public.study_timer_focus VALUES ('00000000-0000-0000-0000-000000000015','{["2026-12-30 16:30+00","2026-12-30 16:40+00")}'::tstzmultirange);
SELECT public.refresh_eidiytak_results(public.test_room_bonus_clock());
SELECT fixture_assert((SELECT seconds=600 FROM public.eidiytak_results WHERE user_id='00000000-0000-0000-0000-000000000005'),'late entrant scored base and bonus from join only');

-- C: late stop is corroborating, but never extends past 21:00 UTC.
SELECT fixture_set_time('2026-12-30 20:50+00');
INSERT INTO public.study_room_members(room_id,user_id,last_seen_at) VALUES ('bf158cc7-4750-4d7e-9557-2254ec4daa20','00000000-0000-0000-0000-000000000003',public.test_room_bonus_clock());
INSERT INTO public.study_timer_leases VALUES ('00000000-0000-0000-0000-000000000003','2026-12-30 20:50+00');
INSERT INTO public.active_sessions VALUES ('00000000-0000-0000-0000-000000000003','2026-12-30 20:50+00','2026-12-30 20:50+00',true);
SELECT fixture_set_time('2026-12-30 20:55+00');
UPDATE public.active_sessions SET last_seen_at=public.test_room_bonus_clock() WHERE user_id='00000000-0000-0000-0000-000000000003';
SELECT fixture_set_time('2026-12-30 21:05+00');
DELETE FROM public.study_timer_leases WHERE user_id='00000000-0000-0000-0000-000000000003';
DELETE FROM public.active_sessions WHERE user_id='00000000-0000-0000-0000-000000000003';
SELECT fixture_assert((SELECT confirmed_periods='{["2026-12-30 20:50+00","2026-12-30 21:00+00")}'::tstzmultirange
 FROM public.eidiytak_room_bonus_evidence WHERE user_id='00000000-0000-0000-0000-000000000003'),'late stop clipped to cutoff');

-- Verify flight and correction independence in full scoring function.
INSERT INTO public.study_flight_study_credits VALUES ('00000000-0000-0000-0000-000000000001','["2026-12-30 15:00+00","2026-12-30 15:05+00")');
INSERT INTO public.study_hour_corrections VALUES ('00000000-0000-0000-0000-000000000001',100,'2026-12-30 16:00+00','2026-12-14 21:00+00');
SELECT public.refresh_eidiytak_results(public.test_room_bonus_clock());
SELECT fixture_assert((SELECT seconds=4000 FROM public.eidiytak_results WHERE user_id='00000000-0000-0000-0000-000000000001'),'flight overlap excluded from bonus, correction once: 4200-300+100');
INSERT INTO public.study_flight_study_credits VALUES ('00000000-0000-0000-0000-000000000004','["2026-12-30 15:00+00","2026-12-30 16:00+00")');
SELECT public.refresh_eidiytak_results(public.test_room_bonus_clock());
SELECT fixture_assert((SELECT seconds=3600 FROM public.eidiytak_results WHERE user_id='00000000-0000-0000-0000-000000000004'),'flight only not multiplied');
SELECT 'All room bonus integration assertions passed' AS result;
