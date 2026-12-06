// Uses the same local PostgreSQL-compatible runner as the challenge tests.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const migration = (name) => readFile(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [student, pilot, guest, friend] = [1, 2, 3, 4].map(id);
const [firstTimer, secondTimer, thirdTimer] = [101, 102, 103].map(id);
const value = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const activity = (timer = null) => value("SELECT public.study_activity_state($1) AS value", [timer]);
const start = (timer) => value("SELECT public.start_study_timer($1)::text AS value", [timer]);
const heartbeat = (timer, elapsed = 0) => value("SELECT public.heartbeat_study_timer($1,'physics','', $2,false) AS value", [timer, elapsed]);
const finish = (timer, seconds = 1, periods = "{}") => value(
  "SELECT public.finish_study_timer($1,'physics','', $2,false,$3) AS value", [timer, seconds, periods],
);
const flight = (action, flightId = null, destination = null, invitee = null, accept = null) => value(
  "SELECT public.study_flights_action($1,$2,$3,$4,$5) AS value", [action, flightId, destination, invitee, accept],
);
const createRoom = (code) => value("SELECT public.create_joined_study_room($1,'Physics',true,'physics','Student') AS value", [code]);
const joinRoom = (room, user) => db.query(`
  INSERT INTO public.study_room_members(room_id,user_id) VALUES ($1,$2)
  ON CONFLICT (room_id,user_id) DO UPDATE SET last_seen_at = now()`, [room, user]);
const leaveRoom = (room, user) => db.query("DELETE FROM public.study_room_members WHERE room_id=$1 AND user_id=$2", [room, user]);

async function as(user) {
  await db.exec("RESET ROLE; SET ROLE authenticated;");
  await db.query("SELECT set_config('test.user_id',$1,false)", [user]);
}

try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('test.user_id', true), '')::uuid $$;
    CREATE TYPE public.app_role AS ENUM ('admin');
    CREATE FUNCTION public.has_role(uuid, public.app_role) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
    CREATE PUBLICATION supabase_realtime;
    CREATE TABLE public.profiles (user_id uuid PRIMARY KEY, display_name text, gender text, character jsonb);
    CREATE TABLE public.user_points (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, source text, points int, ref_id text);
    CREATE UNIQUE INDEX user_points_ref ON public.user_points(user_id,source,ref_id) WHERE ref_id IS NOT NULL;
    CREATE TABLE public.trip_journeys (id text, user_id uuid, data jsonb, updated_at timestamptz DEFAULT now());
    CREATE TABLE public.study_sessions (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, subject text, mission text,
      duration_seconds int, points int DEFAULT 0, mission_completed boolean, created_at timestamptz DEFAULT now()
    );
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_sessions TO authenticated;
    CREATE TABLE public.study_challenges (
      id uuid PRIMARY KEY, creator_id uuid, title text, starts_at timestamptz, ends_at timestamptz,
      status text, is_public boolean, room_state text, challenge_type text
    );
    CREATE TABLE public.study_challenge_members (challenge_id uuid, user_id uuid, status text, joined_at timestamptz);
  `);
  for (const user of [student, pilot, guest, friend]) {
    await db.query("INSERT INTO auth.users VALUES ($1)", [user]);
    await db.query("INSERT INTO public.profiles VALUES ($1,'Student','male',null)", [user]);
  }
  await db.exec(await migration("20260804150420_399fb0b8-bf91-4af4-9d4a-255e55dc7551"));
  await db.exec(await migration("20260923090000_public_study_rooms"));
  await db.exec(await migration("20260528224651_7efda47c-4d6d-496a-b3df-205e88f4a405"));
  await db.exec("ALTER TABLE public.active_sessions ADD elapsed_seconds int DEFAULT 0, ADD is_running boolean DEFAULT false;");
  await db.exec(await migration("20260628185002_a5f71e7d-d79a-4fc4-8c39-aae29121dc51"));
  await db.exec(await migration("20261113010000_study_flight_rooms"));
  await db.exec(await migration("20261114010000_flight_visa_rewards_and_study_time"));
  await db.exec(await migration("20261125161000_all_or_nothing_recorded_focus"));

  const room = await value("INSERT INTO public.study_rooms(code,name,owner_id) VALUES ('PINNED','Physics',$1) RETURNING id AS value", [friend]);
  await as(pilot);
  await joinRoom(room, pilot);
  const { journeyId } = await flight("create", null, "AE:dubai");
  await db.exec("RESET ROLE");
  const sql = await migration("20261206235000_exclusive_study_activity");
  assert.equal(sql, await readFile(new URL("../../drizzle/migrations/0116_exclusive_study_activity.sql", import.meta.url), "utf8"));
  await db.exec(sql);

  await as(pilot);
  assert.deepEqual(await activity(), { flightActive: true, roomId: null, hasTimer: false, ownsTimer: false });
  await assert.rejects(() => joinRoom(room, pilot), /study_flight_active/);
  await assert.rejects(() => start(firstTimer), /study_flight_active/);
  await assert.rejects(() => createRoom("BLOCKED"), /study_flight_active/);
  assert.equal(await value("SELECT count(*)::int AS value FROM public.study_rooms WHERE code='BLOCKED'"), 0);
  await flight("invite", journeyId, null, student);
  await flight("invite", journeyId, null, guest);
  await flight("invite", journeyId, null, friend);

  await as(student);
  await assert.rejects(() => db.query("SELECT timer_id FROM public.study_timer_leases"), /permission denied/);
  await assert.rejects(() => db.query("INSERT INTO public.study_sessions(user_id, duration_seconds) VALUES ($1, 3600)", [student]), /permission denied/);
  await assert.rejects(() => db.query("INSERT INTO public.active_sessions(user_id, subject) VALUES ($1,'physics')", [student]), /permission denied/);
  await assert.rejects(() => db.query("SELECT public.save_study_timer_session($1,'physics','',3600,false,'{}')", [firstTimer]), /permission denied/);
  const startedAt = await start(firstTimer);
  assert.equal(await start(firstTimer), startedAt);
  assert.deepEqual(await activity(firstTimer), { flightActive: false, roomId: null, hasTimer: true, ownsTimer: true });
  assert.equal((await activity(secondTimer)).ownsTimer, false);
  await assert.rejects(() => start(secondTimer), /study_timer_active/);
  await assert.rejects(() => finish(secondTimer), /study_timer_expired/);
  await assert.rejects(() => flight("create", null, "AE:dubai"), /study_timer_active/);
  await assert.rejects(() => flight("respond", journeyId, null, null, true), /study_timer_active/);
  assert.equal(await heartbeat(secondTimer), false);
  assert.equal(await heartbeat(firstTimer, 172800), true);
  assert.ok(await value("SELECT elapsed_seconds < 60 AS value FROM public.active_sessions WHERE user_id=$1", [student]));
  const ownRoom = await createRoom("MYROOM");
  assert.equal((await activity()).roomId, ownRoom.id);

  await as(guest);
  await joinRoom(room, guest);
  await assert.rejects(() => flight("respond", journeyId, null, null, true), /study_room_active/);
  await leaveRoom(room, guest);
  await flight("respond", journeyId, null, null, true);
  await assert.rejects(() => joinRoom(room, guest), /study_flight_active/);
  await assert.rejects(() => start(secondTimer), /study_flight_active/);
  await as(friend);
  await joinRoom(room, friend);
  assert.equal(await flight("respond", journeyId, null, null, false), true);

  await db.exec("RESET ROLE");
  await db.query("UPDATE public.study_timer_leases SET started_at=date_trunc('second',now()-interval '80 minutes') WHERE user_id=$1", [student]);
  const periods = await value(`SELECT tstzmultirange(
    tstzrange(started_at-interval '2 hours',started_at+interval '30 minutes','[)'),
    tstzrange(started_at+interval '35 minutes',started_at+interval '65 minutes','[)'),
    tstzrange(now()+interval '2 hours',now()+interval '3 hours','[)')
  )::text AS value FROM public.study_timer_leases WHERE user_id=$1`, [student]);
  await as(student);
  const saved = await finish(firstTimer, 14400, periods);
  assert.deepEqual(saved, { id: firstTimer, durationSeconds: 3600, points: 5 });
  assert.deepEqual(await finish(firstTimer), saved);
  assert.equal((await activity()).hasTimer, false);
  assert.equal(await heartbeat(firstTimer), false);
  await assert.rejects(() => flight("create", null, "AE:dubai"), /study_room_active/);
  await leaveRoom(ownRoom.id, student);

  await db.exec("RESET ROLE");
  assert.equal(await value("SELECT points AS value FROM public.user_points WHERE user_id=$1 AND ref_id=$2", [student, firstTimer]), 5);
  assert.equal(await value("SELECT count(*)::int AS value FROM public.study_sessions WHERE user_id=$1", [student]), 1);
  assert.equal(await value("SELECT s.study_periods=f.periods AS value FROM public.study_sessions s JOIN public.study_timer_focus f ON f.session_id=s.id WHERE s.id=$1", [firstTimer]), true);
  await as(student);
  await start(secondTimer);
  await db.exec("RESET ROLE");
  await db.query("UPDATE public.study_timer_leases SET expires_at=now()-interval '1 second' WHERE user_id=$1", [student]);
  await as(student);
  await assert.rejects(() => finish(secondTimer), /study_timer_expired/);
  assert.equal(await heartbeat(secondTimer), false);
  await start(thirdTimer);
  await db.query("SELECT public.discard_study_timer($1)", [secondTimer]);
  assert.equal((await activity(thirdTimer)).ownsTimer, true);
  await db.query("SELECT public.discard_study_timer($1)", [thirdTimer]);
  assert.equal((await activity()).hasTimer, false);
  assert.ok((await flight("create", null, "AE:dubai")).created);

  await as(pilot);
  await flight("pause", journeyId);
  await db.exec("RESET ROLE");
  await db.query("UPDATE public.study_flights SET arrival_at=now()-interval '1 second' WHERE id=$1", [journeyId]);
  await as(guest);
  assert.equal((await activity()).flightActive, true);
  await assert.rejects(() => joinRoom(room, guest), /study_flight_active/);
  await db.exec("RESET ROLE");
  await db.query("UPDATE public.study_flights SET paused_at=NULL WHERE id=$1", [journeyId]);
  await as(pilot);
  await assert.rejects(() => flight("pause", journeyId), /flight_not_active/);
  await as(guest);
  assert.equal((await activity()).flightActive, false);
  await joinRoom(room, guest);
  assert.equal((await activity()).roomId, room);
  console.log("Exclusive study activity passed: device locks, guarded room and flight entry, focus, retries, expiry, and arrival.");
} finally { await db.close(); }
