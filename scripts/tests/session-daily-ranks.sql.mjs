import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [a,b,c,d] = [1,2,3,4].map(id);
const get = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.v;
try {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE SCHEMA cron;
    CREATE TABLE cron.job(jobname text, schedule text, command text);
    CREATE FUNCTION cron.schedule(text,text,text) RETURNS int LANGUAGE sql AS
      $$ INSERT INTO cron.job VALUES($1,$2,$3) RETURNING 1 $$;
    CREATE TABLE public.study_timer_leases(started_at timestamptz, expires_at timestamptz);
    CREATE TABLE public.study_sessions(id uuid PRIMARY KEY, user_id uuid, created_at timestamptz);
    CREATE TABLE public.study_timer_focus(session_id uuid, periods tstzmultirange);
    CREATE TABLE public.study_flight_study_credits(user_id uuid, period tstzrange);
    CREATE TABLE public.profiles(user_id uuid PRIMARY KEY, username text, show_study_hours boolean);
  `);
  const migration = await readFile(new URL("../../supabase/migrations/20261221153000_session_daily_ranks.sql", import.meta.url), "utf8");
  await db.exec(migration);
  await db.exec(migration);
  assert.equal(await get("SELECT count(*)::int AS v FROM cron.job"), 1, "rerunning the migration does not duplicate the cron");
  const close = await get("SELECT date_trunc('day', now() AT TIME ZONE 'Asia/Baghdad') AT TIME ZONE 'Asia/Baghdad' AS v");
  const day = await get("SELECT (($1::timestamptz AT TIME ZONE 'Asia/Baghdad')::date - 1)::text AS v", [close]);
  const capture = () => get("SELECT public.capture_session_daily_ranks($1) AS v", [close]);
  const current = () => get("SELECT public.get_session_daily_ranks() AS v");
  const job = await get("SELECT command AS v FROM cron.job WHERE jobname = 'tamayzak-session-daily-ranks' AND schedule = '* * * * *'");
  assert.ok(job?.includes("capture_session_daily_ranks"));
  await db.exec(job);
  assert.equal(await get("SELECT count(*)::int AS v FROM public.session_daily_rank_days"), 0, "only start at the next Baghdad midnight");
  await db.query("INSERT INTO public.study_timer_leases VALUES ($1::timestamptz - interval '10 min', $1)", [close]);
  assert.equal(await capture(), false, "don’t freeze before autosave");
  await db.exec("DELETE FROM public.study_timer_leases");
  await db.query("INSERT INTO auth.users VALUES($1),($2),($3),($4)", [a,b,c,d]);
  await db.query("INSERT INTO public.profiles VALUES($1,'visible',true),($2,'hidden',false),($3,'also_visible',true),($4,NULL,true)", [a,b,c,d]);
  // Two periods plus an overlapping flight: 25+20+10 exclusive minutes.
  // A second student ties on time, and a private profile finishes first.
  await db.query(`
    INSERT INTO public.study_sessions VALUES
      ($1,$1,$5::timestamptz - interval '1 second'),($2,$2,$5::timestamptz - interval '1 second'),
      ($3,$3,$5::timestamptz - interval '1 second'),($4,$4,$5::timestamptz + interval '1 second');
    `, [a,b,c,d,close]);
  await db.query(`
    INSERT INTO public.study_timer_focus VALUES
    ($1,tstzmultirange(tstzrange($4::timestamptz - interval '65 min',$4::timestamptz - interval '40 min'),
                      tstzrange($4::timestamptz - interval '30 min',$4::timestamptz - interval '10 min'))),
    ($2,tstzmultirange(tstzrange($4::timestamptz - interval '2 hours',$4::timestamptz - interval '1 hour'))),
    ($3,tstzmultirange(tstzrange($4::timestamptz - interval '24 hours 5 min',$4::timestamptz - interval '23 hours 5 min')))
  `, [a,b,c,close]);
  await db.query(`
    INSERT INTO public.study_flight_study_credits VALUES
    ($1,tstzrange($2::timestamptz - interval '20 min',$2::timestamptz + interval '10 min'))
  `, [a,close]);
  assert.equal(await capture(), true);
  assert.equal(await capture(), false, "one snapshot per Baghdad day");
  await db.exec("SET ROLE anon");
  await assert.rejects(current(), /permission denied/);
  await db.exec("RESET ROLE; SET ROLE authenticated");
  await db.query("SELECT set_config('test.uid',$1,false)", [b]);
  assert.deepEqual(await current(), {
    day, ready: true, own: { place: 1, seconds: 3600 },
    leaders: [{ place: 2, seconds: 3300, username: "also_visible" }, { place: 2, seconds: 3300, username: "visible" }],
  });
  await assert.rejects(capture(), /permission denied/);
  await assert.rejects(db.exec("SELECT * FROM public.session_daily_rank_entries"), /permission denied/);
  await db.query("SELECT set_config('test.uid',$1,false)", [d]);
  assert.equal((await current()).own, null);
  await db.exec("RESET ROLE; UPDATE public.profiles SET show_study_hours = false WHERE username = 'visible'; DELETE FROM public.study_timer_focus;");
  await db.exec("SET ROLE authenticated");
  assert.deepEqual((await current()).leaders, [{ place: 2, seconds: 3300, username: "also_visible" }]);
  await db.exec("RESET ROLE");
  const tomorrowClose = new Date(new Date(close).getTime() + 86400000);
  assert.equal(await get("SELECT public.capture_session_daily_ranks($1) AS v", [tomorrowClose]), true);
  assert.deepEqual((await db.query("SELECT seconds, place FROM public.session_daily_rank_entries WHERE day = $1::date + 1", [day])).rows,
    [{ seconds: 600, place: 1 }], "midnight flight remainder belongs to the next day");
  console.log("Session daily ranks: cutoff, overlaps, autosave, ties, snapshots, and permissions passed");
} finally {
  await db.close();
}
