import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const migration = (name) => readFile(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [student, admin, otherAdmin] = [1, 2, 3].map(id);
const [older, reviewed, first, second] = [11, 12, 13, 14].map(id);
const claim = async () => (await db.query("SELECT * FROM public.claim_username_request_telegram()")).rows;
const state = async (requestId) => (await db.query("SELECT state FROM public.username_request_telegram_deliveries WHERE request_id=$1", [requestId])).rows[0]?.state;

try {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE TYPE public.app_role AS ENUM ('admin');
    CREATE TABLE public.test_admins (user_id uuid PRIMARY KEY);
    CREATE FUNCTION public.has_role(uuid, public.app_role) RETURNS boolean
      LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT EXISTS (SELECT 1 FROM public.test_admins WHERE user_id=$1) $$;
    CREATE TABLE public.profiles (user_id uuid PRIMARY KEY, display_name text);
    CREATE PUBLICATION supabase_realtime;
  `);
  await db.exec(await migration("20260524104732_20b55290-9b77-45cb-8109-a053dd91ac30"));
  await db.exec(await migration("20260605144401_af56f3bc-17db-4f88-9882-c8557981034b"));
  await db.query(`INSERT INTO public.username_requests (id, user_id, current_name, requested_name, status, created_at)
    VALUES ($1,$2,'Old name','Pending before migration','pending',now()-interval '1 day'),
      ($3,$2,'Old name','Already reviewed','approved',now()-interval '1 hour')`, [older, student, reviewed]);

  const sql = await migration("20261207143723_username_request_telegram");
  assert.equal(sql, await readFile(new URL("../../drizzle/migrations/0123_username_request_telegram.sql", import.meta.url), "utf8"));
  await db.exec(sql);
  assert.equal(await state(older), "pending");
  assert.equal(await state(reviewed), undefined);
  await db.query("INSERT INTO public.test_admins VALUES ($1),($2)", [admin, otherAdmin]);
  await db.query(`INSERT INTO public.telegram_verifications (user_id,token,telegram_user_id,telegram_username,verified)
    VALUES ($1,'student',111,'ias404',true),($2,'admin',222,'other_username',true)`, [student, admin]);

  await db.exec("SET ROLE service_role");
  assert.deepEqual(await claim(), []);
  await db.exec("RESET ROLE");
  await db.query("UPDATE public.telegram_verifications SET telegram_username='@IAS404', verified=false WHERE user_id=$1", [admin]);
  await db.exec("SET ROLE service_role");
  assert.deepEqual(await claim(), []);
  await db.exec("RESET ROLE");
  await db.query("UPDATE public.telegram_verifications SET verified=true WHERE user_id=$1", [admin]);

  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [student]);
  await db.exec("SET ROLE authenticated");
  await db.query(`INSERT INTO public.username_requests(id,user_id,current_name,requested_name)
    VALUES ($1,$2,'Old name','First new name'),($3,$2,'Old name','Second new name')`, [first, student, second]);
  await assert.rejects(() => claim(), /permission denied/);
  await assert.rejects(() => state(first), /permission denied/);
  await db.exec("RESET ROLE");
  await db.exec("SET ROLE service_role");
  const [backfill] = await claim();
  assert.equal(backfill.request_id, older);
  assert.equal(Number(backfill.telegram_id), 222);
  assert.equal(backfill.requested_name, "Pending before migration");
  assert.deepEqual(await claim(), []);
  await db.query("UPDATE public.username_request_telegram_deliveries SET state='sent',telegram_message_id=42 WHERE request_id=$1", [older]);

  const [fresh] = await claim();
  assert.equal(fresh.request_id, first);
  assert.equal(fresh.requested_name, "First new name");
  await db.query("UPDATE public.username_request_telegram_deliveries SET claimed_at=now()-interval '3 minutes' WHERE request_id=$1", [first]);
  const [remaining] = await claim();
  assert.equal(remaining.request_id, second);
  assert.equal(await state(first), "unknown");
  await db.query("UPDATE public.username_request_telegram_deliveries SET state='pending',next_attempt_at=now()+interval '2 minutes' WHERE request_id=$1", [second]);
  assert.deepEqual(await claim(), []);
  await db.exec("RESET ROLE");
  await db.query("UPDATE public.username_request_telegram_deliveries SET next_attempt_at=now() WHERE request_id=$1", [second]);
  await db.query(`INSERT INTO public.telegram_verifications (user_id,token,telegram_user_id,telegram_username,verified)
    VALUES ($1,'other_admin',333,'ias404',true)`, [otherAdmin]);
  await db.exec("SET ROLE service_role");
  assert.deepEqual(await claim(), []);
  assert.equal(await state(second), "pending");

  console.log("Username request Telegram queue passed: pending backfill, normal submit, private admin binding, serialized claims, retry, and uncertain delivery protection.");
} finally { await db.close(); }
