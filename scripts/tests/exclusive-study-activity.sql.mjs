// Uses the same local PostgreSQL-compatible runner as the challenge tests.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const migration = (name) => readFile(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [student, pilot, guest, friend] = [1, 2, 3, 4].map(id);
const [firstTimer, secondTimer, thirdTimer] = [101, 102, 103].map(id);
const [nightStudent, inactiveStudent, legacyStudent, manualStudent, emptyStudent] = [5, 6, 7, 8, 9].map(id);
const [inactiveTimer, legacyTimer, manualTimer, emptyTimer] = [104, 105, 106, 107].map(id);
const nightTimer = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const value = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const activity = (timer = null) => value("SELECT public.study_activity_state($1) AS value", [timer]);
const start = (timer) => value("SELECT public.start_study_timer($1)::text AS value", [timer]);
const heartbeat = (timer, elapsed = 0) => value("SELECT public.heartbeat_study_timer($1,'physics','', $2,false) AS value", [timer, elapsed]);
const finish = (timer, seconds = 1, periods = "{}") => value(
  "SELECT public.finish_study_timer($1,'physics','', $2,false,$3) AS value", [timer, seconds, periods],
);
const sync = (timer, periods, elapsed = 0) => value(
  "SELECT public.sync_study_timer($1,'physics','Review', $2,false,$3,true) AS value", [timer, elapsed, periods],
);
const checkpoint = (timer, periods, sampledAt, running = false) => value(
  "SELECT public.checkpoint_study_timer($1,'physics','Review',0,$2,$3,true,$4) AS value", [timer, running, periods, sampledAt],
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
    CREATE SCHEMA cron;
    CREATE TABLE cron.job (id serial, name text, schedule text, command text);
    CREATE FUNCTION cron.schedule(text,text,text) RETURNS int LANGUAGE sql AS
      $$ INSERT INTO cron.job(name,schedule,command) VALUES ($1,$2,$3) RETURNING id $$;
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
  for (const user of [student, pilot, guest, friend, nightStudent, inactiveStudent, legacyStudent, manualStudent, emptyStudent]) {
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

  await db.exec("RESET ROLE");
  const autoSaveSql = await migration("20261207114300_auto_save_study_timers");
  assert.equal(autoSaveSql, await readFile(new URL("../../drizzle/migrations/0118_auto_save_study_timers.sql", import.meta.url), "utf8"));
  await db.exec(autoSaveSql);

  async function seedDueTimer(user, timer, started, expires, sampled, focus, elapsed) {
    await db.query(`INSERT INTO public.study_timer_leases(user_id,timer_id,started_at,expires_at,focus_periods,mission_completed)
      VALUES ($1,$2,$3,$4,$5,true)`, [user, timer, started, expires, focus]);
    await db.query(`INSERT INTO public.active_sessions(user_id,subject,mission,started_at,last_seen_at,elapsed_seconds,is_running)
      VALUES ($1,'physics','Review',$2,$3,$4,true)`, [user, started, sampled, elapsed]);
  }

  const midnight = "2026-12-06T21:00:00Z";
  const eveningStart = "2026-12-06T19:30:00Z";
  const nightPeriods = "{[2026-12-06 19:30Z,2026-12-06 20:00Z),[2026-12-06 20:30Z,2026-12-06 21:00Z)}";
  await seedDueTimer(nightStudent, nightTimer, eveningStart, midnight, midnight, nightPeriods, 3600);
  await seedDueTimer(inactiveStudent, inactiveTimer, "2026-12-06T04:00:00Z", "2026-12-06T20:00:00Z", "2026-12-06T18:00:00Z",
    "{[2026-12-06 04:00Z,2026-12-06 18:00Z)}", 50400);
  await seedDueTimer(legacyStudent, legacyTimer, "2026-12-06T04:00:00Z", "2026-12-06T07:00:00Z", "2026-12-06T05:00:00Z", null, 3600);
  await seedDueTimer(emptyStudent, emptyTimer, eveningStart, midnight, eveningStart, "{}", 0);

  await as(nightStudent);
  await assert.rejects(() => db.query("SELECT public.finalize_due_study_timers()"), /permission denied/);
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.user_id','',false)");
  const scheduled = (await db.query("SELECT schedule, command FROM cron.job WHERE name = 'tamayzak-auto-save-study-timers'")).rows[0];
  assert.deepEqual(scheduled, { schedule: "* * * * *", command: "SELECT public.finalize_due_study_timers();" });
  await db.exec("SET ROLE service_role");
  await db.exec(scheduled.command);
  await db.exec(scheduled.command);
  await db.exec("RESET ROLE");

  const nightReceipt = { id: nightTimer, durationSeconds: 3600, points: 10, endReason: "midnight" };
  assert.deepEqual(await value("SELECT public.study_timer_receipt($1,$2) AS value", [nightStudent, nightTimer]), nightReceipt);
  assert.deepEqual(await value("SELECT public.study_timer_receipt($1,$2) AS value", [inactiveStudent, inactiveTimer]),
    { id: inactiveTimer, durationSeconds: 50400, points: 140, endReason: "inactive" });
  assert.equal(await value("SELECT (created_at AT TIME ZONE 'Asia/Baghdad')::date::text AS value FROM public.study_sessions WHERE id=$1", [nightTimer]), "2026-12-06");
  assert.equal(await value("SELECT mission_completed AS value FROM public.study_sessions WHERE id=$1", [nightTimer]), true);
  assert.equal(await value("SELECT periods = $2::tstzmultirange AS value FROM public.study_timer_focus WHERE session_id=$1", [nightTimer, nightPeriods]), true);
  assert.equal(await value("SELECT isempty(periods) AS value FROM public.study_timer_focus WHERE session_id=$1", [legacyTimer]), true);
  assert.equal(await value("SELECT duration_seconds AS value FROM public.study_sessions WHERE id=$1", [legacyTimer]), 3600);
  assert.equal(await value("SELECT count(*)::int AS value FROM public.study_sessions WHERE id=$1", [emptyTimer]), 0);
  assert.equal(await value("SELECT count(*)::int AS value FROM public.active_sessions WHERE user_id=$1", [nightStudent]), 0);

  await as(nightStudent);
  assert.deepEqual(await sync(nightTimer, nightPeriods), { active: false, saved: nightReceipt });
  assert.deepEqual(await finish(nightTimer), nightReceipt);
  assert.equal(await heartbeat(nightTimer), false);
  assert.equal(await value("SELECT public.award_points_safe('session',120,$1) AS value", [nightTimer.toUpperCase()]), null);
  assert.equal(await value("SELECT public.award_points_safe('session',120,$1) AS value", [manualTimer]), null);
  assert.ok(await start(secondTimer));
  await db.exec("RESET ROLE");
  assert.equal(await value("SELECT sum(points)::int AS value FROM public.user_points WHERE user_id=$1", [nightStudent]), 10);
  assert.equal(await value("SELECT points AS value FROM public.user_points WHERE user_id=$1 AND ref_id=$2", [student, firstTimer]), 5);

  await as(manualStudent);
  await start(manualTimer);
  assert.deepEqual(await sync(manualTimer, "{}", 50000), { active: true, saved: null });
  assert.equal(await value("SELECT elapsed_seconds AS value FROM public.active_sessions WHERE user_id=$1", [manualStudent]), 0);
  assert.equal(await heartbeat(manualTimer), true);
  await db.exec("RESET ROLE");
  assert.equal(await value("SELECT expires_at <= public.study_timer_midnight(started_at) AS value FROM public.study_timer_leases WHERE user_id=$1", [manualStudent]), true);
  // Give the manual timer a complete hour even if this test runs shortly after local midnight.
  const manualPeriods = await value(`UPDATE public.study_timer_leases SET started_at=date_trunc('second',now()-interval '65 minutes'), expires_at=now()+interval '1 minute'
    WHERE user_id=$1 RETURNING tstzmultirange(tstzrange(started_at,started_at+interval '1 hour','[)'))::text AS value`, [manualStudent]);
  await as(manualStudent);
  assert.deepEqual(await finish(manualTimer, 3600, manualPeriods), { id: manualTimer, durationSeconds: 3600, points: 10, endReason: "manual" });
  console.log("Automatic timer saving passed: Baghdad midnight, inactivity, old clients, retries, and ten points per hour.");

  await as(nightStudent);
  assert.equal(await heartbeat(secondTimer), true);
  await db.exec("RESET ROLE");
  await seedDueTimer(emptyStudent, emptyTimer, eveningStart, midnight, eveningStart, "{}", 0);
  const inactivitySql = await migration("20261207133630_extend_study_timer_inactivity");
  assert.equal(inactivitySql, await readFile(new URL("../../drizzle/migrations/0121_extend_study_timer_inactivity.sql", import.meta.url), "utf8"));
  await db.exec(inactivitySql);

  assert.equal(await value(`SELECT public.study_timer_expiration('2026-12-06 04:00Z', '2026-12-06 05:00Z')
    = '2026-12-06 17:00Z'::timestamptz AS value`), true);
  assert.equal(await value(`SELECT public.study_timer_expiration('2026-12-06 05:00Z', '2026-12-06 18:00Z')
    = '2026-12-06 21:00Z'::timestamptz AS value`), true);
  const migratedExpiryIsCorrect = () => value(`SELECT t.expires_at = least(public.study_timer_midnight(t.started_at), p.last_seen_at + interval '12 hours') AS value
    FROM public.study_timer_leases t JOIN public.active_sessions p USING (user_id) WHERE t.timer_id=$1`, [secondTimer]);
  assert.equal(await migratedExpiryIsCorrect(), true);
  assert.equal(await value("SELECT expires_at = $2::timestamptz AS value FROM public.study_timer_leases WHERE timer_id=$1", [emptyTimer, midnight]), true);
  await as(nightStudent);
  assert.equal(await heartbeat(secondTimer), true);
  await db.exec("RESET ROLE");
  assert.equal(await migratedExpiryIsCorrect(), true);

  await as(manualStudent);
  const extendedTimer = id(108);
  await start(extendedTimer);
  await db.exec("RESET ROLE");
  assert.equal(await value(`SELECT expires_at = least(public.study_timer_midnight(started_at), started_at + interval '12 hours') AS value
    FROM public.study_timer_leases WHERE timer_id=$1`, [extendedTimer]), true);
  console.log("The 12-hour grace period applies to new timers, existing leases, and heartbeats, with the Baghdad midnight cutoff.");

  const checkpointSql = await migration("20261207212500_order_study_timer_checkpoints");
  assert.equal(checkpointSql, await readFile(new URL("../../drizzle/migrations/0126_order_study_timer_checkpoints.sql", import.meta.url), "utf8"));
  await db.exec(checkpointSql);
  const exitTimer = id(109);
  await as(friend);
  await start(exitTimer);
  await db.exec("RESET ROLE");
  const keepFixtureActive = () => db.query("UPDATE public.study_timer_leases SET expires_at=now()+interval '2 minutes' WHERE timer_id=$1", [exitTimer]);
  await db.query("UPDATE public.study_timer_leases SET started_at=date_trunc('second',now()-interval '65 minutes') WHERE timer_id=$1", [exitTimer]);
  await keepFixtureActive();
  const { latestPeriods, latestAt, earlierAt } = await value(`SELECT jsonb_build_object(
    'latestPeriods', tstzmultirange(tstzrange(started_at, started_at + interval '1 hour','[)'))::text,
    'latestAt', started_at + interval '1 hour', 'earlierAt', started_at + interval '59 minutes') AS value
    FROM public.study_timer_leases WHERE timer_id = $1`, [exitTimer]);

  await as(manualStudent);
  assert.deepEqual(await checkpoint(exitTimer, latestPeriods, latestAt), { active: false, saved: null });
  await as(friend);
  assert.deepEqual(await checkpoint(exitTimer, latestPeriods, latestAt), { active: true, saved: null });
  // Keep the fixture active even if its simulated start falls on the previous day.
  await db.exec("RESET ROLE");
  await keepFixtureActive();
  await as(friend);
  assert.deepEqual(await checkpoint(exitTimer, "{}", earlierAt, true), { active: true, saved: null });
  assert.deepEqual(await checkpoint(exitTimer, "{}", latestAt, true), { active: true, saved: null });
  assert.equal(await value("SELECT elapsed_seconds AS value FROM public.active_sessions WHERE user_id=$1", [friend]), 3600);
  assert.equal(await value("SELECT is_running AS value FROM public.active_sessions WHERE user_id=$1", [friend]), false);

  await db.exec("RESET ROLE");
  await db.query("UPDATE public.study_timer_leases SET expires_at=now()-interval '1 second' WHERE timer_id=$1", [exitTimer]);
  await db.exec(scheduled.command);
  await as(friend);
  const exitSave = { id: exitTimer, durationSeconds: 3600, points: 10, endReason: "inactive" };
  assert.deepEqual(await checkpoint(exitTimer, "{}", earlierAt), { active: false, saved: exitSave });
  assert.deepEqual(await finish(exitTimer), exitSave);

  // A close checkpoint sampled before the cutoff can finish a due lease before cron runs.
  await db.exec("RESET ROLE");
  await seedDueTimer(emptyStudent, emptyTimer, eveningStart, midnight, eveningStart, "{}", 0);
  await as(emptyStudent);
  const midnightSave = { id: emptyTimer, durationSeconds: 3600, points: 10, endReason: "midnight" };
  assert.deepEqual(await checkpoint(emptyTimer, nightPeriods, midnight), { active: false, saved: midnightSave });
  assert.deepEqual(await checkpoint(emptyTimer, "{}", midnight), { active: false, saved: midnightSave });
  console.log("The exit checkpoint survives reordering, retries, account isolation, and automatic saving.");
  await db.exec("RESET ROLE");
  const [checkInPilot, checkInGuest] = [501, 502].map(id);
  await db.query("INSERT INTO auth.users(id) VALUES ($1), ($2)", [checkInPilot, checkInGuest]);
  await db.query("INSERT INTO public.profiles VALUES ($1,'Pilot','male',null), ($2,'Guest','male',null)", [checkInPilot, checkInGuest]);
  await db.exec(`INSERT INTO public.study_flight_routes VALUES ('fixture-long-flight',
    '{"durationSec":10800,"itinerary":[{"kind":"cruise","durationSec":10800}]}')`);
  await db.exec(await readFile(new URL("../../drizzle/migrations/0157_two_hour_flight_check_ins.sql", import.meta.url), "utf8"));
  await as(checkInPilot);
  const long = await flight("create", null, "fixture-long-flight");
  const firstSnapshot = (await flight("state")).journeys.find(journey => journey.id === long.journeyId);
  assert.equal(firstSnapshot.checkInAt - firstSnapshot.startedAt, 7_200_000);
  await flight("invite", long.journeyId, null, checkInGuest);
  await as(checkInGuest);
  await flight("respond", long.journeyId, null, null, true);

  // Simulate a closed browser: the scheduled arrival is already in the past,
  // but the two-hour check-in should have frozen the shared clock first.
  await db.exec("RESET ROLE");
  await db.query(`UPDATE public.study_flights SET started_at=date_trunc('second',now())-interval '4 hours',
    check_in_at=date_trunc('second',now())-interval '2 hours', arrival_at=date_trunc('second',now())-interval '1 hour'
    WHERE id=$1`, [long.journeyId]);
  await db.query(`UPDATE public.study_flight_members SET accepted_at=
    (SELECT started_at + interval '10 minutes' FROM public.study_flights WHERE id=$1)
    WHERE flight_id=$1 AND user_id=$2`, [long.journeyId, checkInGuest]);
  await as(checkInGuest);
  await assert.rejects(() => start(id(599)), /study_flight_active/);
  const pausedFlight = (await flight("state")).journeys.find(journey => journey.id === long.journeyId);
  assert.equal(pausedFlight.pausedAt, pausedFlight.checkInAt);
  assert.equal(pausedFlight.status, "in_flight");
  assert.equal(pausedFlight.visaAwardedAt, null);
  await assert.rejects(() => flight("resume", long.journeyId), /host_only/);

  await as(checkInPilot);
  const synced = await value("SELECT public.sync_my_study_flights() AS value");
  assert.deepEqual(synced, { pointsAdded: 0, studySecondsAdded: 7200 });
  assert.deepEqual(await value("SELECT public.sync_my_study_flights() AS value"), { pointsAdded: 0, studySecondsAdded: 0 });
  await flight("resume", long.journeyId);
  const resumedFlight = (await flight("state")).journeys.find(journey => journey.id === long.journeyId);
  assert.equal(resumedFlight.pausedAt, null);
  assert.ok(resumedFlight.checkInAt - resumedFlight.arrivalAt === 3_600_000);
  await flight("pause", long.journeyId);
  const manual = (await flight("state")).journeys.find(journey => journey.id === long.journeyId);
  assert.ok(manual.pausedAt < manual.checkInAt);
  await flight("resume", long.journeyId);
  const manualResume = (await flight("state")).journeys.find(journey => journey.id === long.journeyId);
  assert.equal(manualResume.checkInAt - manualResume.arrivalAt, manual.checkInAt - manual.arrivalAt);
  console.log("Flight check-in passed: shared deadline, late sync, focus cap, no premature visa, and host resume.");
} finally { await db.close(); }
