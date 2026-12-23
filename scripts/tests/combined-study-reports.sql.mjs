// Local, synthetic PostgreSQL test. No connection to Lovable production.
// PGLITE_MODULE may point to a locally-installed @electric-sql/pglite module.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();

const sql = await readFile(process.env.COMBINED_REPORT_MIGRATION || new URL(
  "../../supabase/migrations/20261223081500_combined_study_reports.sql", import.meta.url), "utf8");
const cutoff = "2026-12-23 04:00:00+03";
const privateReport = async (end = cutoff) =>
  (await db.query("SELECT public.get_combined_study_report_private($1::timestamptz) AS value",[end])).rows[0].value;
const summary = async (end = cutoff) =>
  (await db.query("SELECT public.get_combined_study_report_summary($1::timestamptz) AS value",[end])).rows[0].value;
try {
  // Minimum actual schema used by the report queries. The timer writer's
  // invariants/locking are tested separately; fixtures exercise boundary logic.
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.study_sessions(id uuid PRIMARY KEY, user_id uuid NOT NULL, subject text,
      duration_seconds integer, created_at timestamptz);
    CREATE TABLE public.study_timer_focus(session_id uuid PRIMARY KEY, periods tstzmultirange NOT NULL);
    CREATE TABLE public.study_timer_leases(user_id uuid PRIMARY KEY, timer_id uuid NOT NULL,
      started_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
      last_checkpoint_at timestamptz, focus_periods tstzmultirange);
    CREATE TABLE public.active_sessions(user_id uuid PRIMARY KEY, subject text, started_at timestamptz NOT NULL);
    CREATE TABLE public.study_flight_study_credits(session_id uuid PRIMARY KEY, user_id uuid NOT NULL, period tstzrange NOT NULL);
    CREATE TABLE public.profiles(user_id uuid PRIMARY KEY, display_name text, show_study_hours boolean);
    CREATE TABLE public.telegram_study_sessions(id uuid PRIMARY KEY, telegram_id bigint NOT NULL,
      telegram_display_name text NOT NULL, website_user_id uuid, subject text, started_at timestamptz NOT NULL,
      planned_focus_end_at timestamptz NOT NULL, ended_at timestamptz, planned_break_end_at timestamptz NOT NULL);
    INSERT INTO public.profiles VALUES
      ('00000000-0000-4000-8000-000000000001','WEB A PRIVATE',true),
      ('00000000-0000-4000-8000-000000000002','WEB B PRIVATE',false),
      ('00000000-0000-4000-8000-000000000003','LEGACY PRIVATE',false);
    INSERT INTO public.study_sessions VALUES
      ('00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000001','physics',3600,'2026-12-23 05:00+03'),
      ('00000000-0000-4000-8000-000000000102','00000000-0000-4000-8000-000000000003','biology',7200,'2026-12-23 03:00+03');
    INSERT INTO public.study_timer_focus VALUES
      ('00000000-0000-4000-8000-000000000101',
       '{["2026-12-22 23:50+03","2026-12-23 00:20+03"),["2026-12-23 00:30+03","2026-12-23 01:00+03")}'::tstzmultirange),
      ('00000000-0000-4000-8000-000000000102','{}'::tstzmultirange);
    INSERT INTO public.study_timer_leases VALUES
      ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000201',
       '2026-12-23 01:10+03','2026-12-23 04:10+03','2026-12-23 01:40+03',
       '{["2026-12-23 01:10+03","2026-12-23 01:50+03"),["2026-12-23 02:00+03","2026-12-23 02:20+03")}'::tstzmultirange),
      ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000202',
       '2026-12-23 03:00+03','2026-12-23 03:30+03',null,
       '{["2026-12-23 03:00+03","2026-12-23 03:35+03")}'::tstzmultirange);
    INSERT INTO public.active_sessions VALUES
      ('00000000-0000-4000-8000-000000000001','math','2026-12-23 01:10+03'),
      ('00000000-0000-4000-8000-000000000002','biology','2026-12-23 03:00+03');
    INSERT INTO public.study_flight_study_credits VALUES
      ('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000001',
       '["2026-12-23 00:40+03","2026-12-23 01:20+03")'::tstzrange);
    INSERT INTO public.telegram_study_sessions VALUES
      ('00000000-0000-4000-8000-000000000401',900001,'OLD TG A','00000000-0000-4000-8000-000000000001','physics',
       '2026-12-23 00:50+03','2026-12-23 01:30+03',NULL,'2026-12-23 01:40+03'),
      ('00000000-0000-4000-8000-000000000402',900001,'SAME TG NAME','00000000-0000-4000-8000-000000000001','chemistry',
       '2026-12-23 01:50+03','2026-12-23 02:30+03','2026-12-23 02:10+03','2026-12-23 02:40+03'),
      ('00000000-0000-4000-8000-000000000403',900002,'SAME TG NAME',NULL,'english',
       '2026-12-23 03:30+03','2026-12-23 04:30+03',NULL,'2026-12-23 04:40+03'),
      ('00000000-0000-4000-8000-000000000404',900003,'SAME TG NAME',NULL,'biology',
       '2026-12-23 03:45+03','2026-12-23 04:15+03',NULL,'2026-12-23 04:25+03'),
      ('00000000-0000-4000-8000-000000000405',900003,'SAME TG NAME',NULL,'biology',
       '2026-12-23 03:00+03','2026-12-23 03:10+03',NULL,'2026-12-23 03:15+03'),
      ('00000000-0000-4000-8000-000000000406',900003,'SAME TG NAME',NULL,'biology',
       '2026-12-23 03:05+03','2026-12-23 03:20+03',NULL,'2026-12-23 03:25+03'),
      ('00000000-0000-4000-8000-000000000407',900004,'ZERO PRIVATE',NULL,'arabic',
       '2026-12-23 03:00+03','2026-12-23 03:30+03','2026-12-23 03:00+03','2026-12-23 03:40+03');
  `);
  await db.exec(sql);
  for (const role of ["anon", "authenticated", "service_role"]) {
    await db.exec("RESET ROLE; SET ROLE " + role);
    await assert.rejects(() => db.query("SELECT * FROM public._combined_study_report_rows($1)",[cutoff]), /permission denied/);
    if (role !== "service_role") {
      await assert.rejects(() => privateReport(), /permission denied/);
      await assert.rejects(() => summary(), /permission denied/);
    }
  }
  const p = await privateReport();
  const q = await summary();
  assert.equal(p.participants, 4);
  assert.equal(p.seconds, (110 + 30 + 30 + 35) * 60);
  assert.equal(q.participants, 4);
  assert.equal(q.seconds, p.seconds);
  assert.deepEqual(Object.keys(q).sort(), ["as_of","participants","seconds","window_end","window_start"]);
  assert.equal(p.window_start, "2026-12-22T21:00:00+00:00");
  assert.equal(p.window_end, "2026-12-23T01:00:00+00:00");
  const a = p.rows[0];
  assert.deepEqual(a, {
    student_number: 1, place: 1, display_name: "SAME TG NAME", seconds: 6600,
    website_seconds: 5400, telegram_seconds: 3600, overlap_seconds: 2400,
    subjects: ["chemistry","flight","math","physics"]
  });
  assert.equal(p.rows.filter(r=>r.display_name==="SAME TG NAME").length, 3);
  assert.equal(p.rows[1].seconds, 35 * 60);
  assert.deepEqual(p.rows.slice(2).map(r=>r.place), [3,3]);
  assert.equal(p.rows.find(r=>r.display_name==="WEB B PRIVATE").seconds, 1800);
  assert.ok(p.rows.every(r=>r.seconds<=14400 && !("identity_key" in r) && !("telegram_id" in r)));
  assert.ok(!JSON.stringify(q).includes("PRIVATE") && !JSON.stringify(q).includes("SAME TG NAME"));
  assert.ok(!JSON.stringify(p).includes("900001") && !JSON.stringify(p).includes("00000000-0000"));
  assert.equal((await summary("2026-12-23 00:00+03")).seconds, 600, "the previous window contains only the ten minutes before midnight");
  const next = await summary("2026-12-23 08:00+03");
  assert.equal(next.seconds, (30+15)*60, "crossing cutoff counts the trailing spans only, not rest");
  await assert.rejects(() => privateReport("2026-12-23 04:01+03"), /invalid_report_cutoff/);
  await assert.rejects(() => summary("2026-12-23 05:00+03"), /invalid_report_cutoff/);
  await assert.rejects(() => summary("2100-01-01 04:00+03"), /invalid_report_cutoff/);
  await assert.rejects(() => summary(null), /invalid_report_cutoff/);
  await assert.rejects(() => summary("infinity"), /invalid_report_cutoff/);
  const empty = await privateReport("2026-12-22 16:00+03");
  assert.equal(empty.participants, 0);
  assert.equal(empty.seconds, 0);
  assert.deepEqual(empty.rows, []);
  console.log("Combined study report passed: exact half-open windows, source overlap union, checkpoint cap, explicit stops, break exclusion, same-name separation, linked identity, privacy grants, no raw IDs, no-data and invalid cutoff.");
} finally { await db.close(); }
