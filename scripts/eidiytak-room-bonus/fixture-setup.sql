-- Synthetic, disposable PostgreSQL only. NEVER run against production.
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE TABLE public.study_rooms(id uuid PRIMARY KEY, code text, is_active boolean, is_public boolean);
CREATE TABLE public.study_room_members(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), room_id uuid NOT NULL REFERENCES public.study_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL, last_seen_at timestamptz NOT NULL, UNIQUE(room_id,user_id)
);
CREATE TABLE public.active_sessions(user_id uuid PRIMARY KEY, started_at timestamptz NOT NULL, last_seen_at timestamptz NOT NULL, is_running boolean NOT NULL);
CREATE TABLE public.study_timer_leases(user_id uuid PRIMARY KEY, started_at timestamptz NOT NULL);
CREATE FUNCTION public.study_account_room(_user_id uuid) RETURNS uuid LANGUAGE sql STABLE SET search_path TO ''
AS $$ SELECT m.room_id FROM public.study_room_members m WHERE m.user_id = _user_id ORDER BY m.last_seen_at DESC,m.room_id LIMIT 1 $$;
CREATE TABLE public.eidiytak_contest(singleton boolean PRIMARY KEY DEFAULT true, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, finalized_at timestamptz, refreshed_at timestamptz);
CREATE TABLE public.eidiytak_members(user_id uuid PRIMARY KEY, joined_at timestamptz NOT NULL);
CREATE TABLE public.study_sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, created_at timestamptz NOT NULL);
CREATE TABLE public.study_timer_focus(session_id uuid PRIMARY KEY REFERENCES public.study_sessions(id), periods tstzmultirange NOT NULL);
CREATE TABLE public.study_flight_study_credits(user_id uuid NOT NULL, period tstzrange NOT NULL);
CREATE TABLE public.study_hour_corrections(user_id uuid NOT NULL, seconds integer NOT NULL, approved_at timestamptz NOT NULL, contest_starts_at timestamptz NOT NULL);
CREATE TABLE public.eidiytak_results(user_id uuid PRIMARY KEY, seconds integer NOT NULL, place integer NOT NULL);
CREATE TABLE public.fixture_clock(at timestamptz NOT NULL);
INSERT INTO public.fixture_clock VALUES ('2026-12-30 14:40+00');
CREATE FUNCTION public.test_room_bonus_clock() RETURNS timestamptz LANGUAGE sql VOLATILE SET search_path TO ''
AS $$ SELECT at FROM public.fixture_clock $$;
CREATE FUNCTION public.fixture_set_time(at_time timestamptz) RETURNS void LANGUAGE sql AS $$ UPDATE public.fixture_clock SET at=at_time $$;
CREATE FUNCTION public.fixture_assert(ok boolean, label text) RETURNS void LANGUAGE plpgsql
AS $$ BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'fixture failed: %',label; END IF; END $$;

INSERT INTO auth.users SELECT ('00000000-0000-0000-0000-00000000000'||n)::uuid FROM generate_series(1,6) n;
INSERT INTO public.study_rooms VALUES
 ('bf158cc7-4750-4d7e-9557-2254ec4daa20','37ECJK',true,true),
 ('00000000-0000-0000-0000-000000000010','OTHER',true,true);
INSERT INTO public.eidiytak_contest VALUES (true,'2026-12-14 21:00+00','2026-12-31 21:00+00',NULL,NULL);
INSERT INTO public.eidiytak_members SELECT id,'2026-12-20 00:00+00' FROM auth.users WHERE id NOT IN ('00000000-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000006');
-- Existing target-room member A, but stale timer: seed no time.
INSERT INTO public.study_room_members(room_id,user_id,last_seen_at) VALUES ('bf158cc7-4750-4d7e-9557-2254ec4daa20','00000000-0000-0000-0000-000000000001','2026-12-30 14:00+00');
INSERT INTO public.study_timer_leases VALUES ('00000000-0000-0000-0000-000000000001','2026-12-30 14:00+00');
INSERT INTO public.active_sessions VALUES ('00000000-0000-0000-0000-000000000001','2026-12-30 14:00+00','2026-12-30 14:20+00',true);
