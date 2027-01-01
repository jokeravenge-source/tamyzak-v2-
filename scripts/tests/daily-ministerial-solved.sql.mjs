import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const a = "00000000-0000-0000-0000-000000000001";
const b = "00000000-0000-0000-0000-000000000002";
try {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${a}'), ('${b}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    create table public.topic_practice_attempts(user_id uuid, subject text, chapter text, source text, question_key text, created_at timestamptz);
    insert into public.topic_practice_attempts values
      ('${a}','physics','1','ministerial_bank','abc',date_trunc('day',now() at time zone 'Asia/Baghdad') at time zone 'Asia/Baghdad'),
      ('${a}','physics','1','ministerial_bank','abc',now()),
      ('${a}','physics','1','ministerial_bank','aa', (date_trunc('day',now() at time zone 'Asia/Baghdad') at time zone 'Asia/Baghdad') - interval '1 millisecond'),
      ('${a}','physics','1','ministerial_bank','bb', (date_trunc('day',now() at time zone 'Asia/Baghdad') at time zone 'Asia/Baghdad') + interval '1 day'),
      ('${a}','physics','1','mcq_bank','c',now()),
      ('${b}','chemistry','1','ministerial_bank','abc',now());
  `);
  await db.exec(await readFile(new URL("../../supabase/migrations/20270101104000_daily_ministerial_solved.sql", import.meta.url),"utf8"));
  await db.exec("SET ROLE anon");
  await assert.rejects(() => db.query("SELECT public.daily_ministerial_solved_count()"), /permission denied/);
  await db.exec("RESET ROLE; SET ROLE authenticated");
  const count = async () => (await db.query("SELECT public.daily_ministerial_solved_count() count")).rows[0].count;
  await assert.rejects(count, /Authentication required/);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[a]);
  assert.equal(await count(), 1, "duplicates, prior day, next midnight, MCQ and other accounts excluded");
  await db.query("SELECT public.record_ministerial_solved('physics','1','abc')");
  assert.equal(await count(), 1, "deduplicates legacy and newly recorded same question");
  await db.query("SELECT public.record_ministerial_solved('physics','1','def')");
  await db.query("SELECT public.record_ministerial_solved('physics','1','def')");
  assert.equal(await count(), 2, "repeat solve once per day");
  await db.query("SELECT public.record_ministerial_solved('biology','1','def')");
  assert.equal(await count(), 3, "distinct subject with identical hash");
  await assert.rejects(() => db.query("SELECT public.record_ministerial_solved('physics','1','bad key')"), /Invalid ministerial question/);
  await assert.rejects(() => db.query("SELECT * FROM public.ministerial_daily_solved"), /permission denied/);
  await assert.rejects(() => db.query("INSERT INTO public.ministerial_daily_solved(user_id,study_day,subject,chapter,question_key) VALUES ($1, current_date,'physics','1','ee')",[b]), /permission denied/);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[b]);
  assert.equal(await count(), 1, "account isolation");
  await db.query("SELECT public.record_ministerial_solved('biology','1','ee')");
  assert.equal(await count(), 2);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[a]);
  assert.equal(await count(), 3);
  console.log("Daily ministerial solves: Baghdad boundaries, per-question dedup, legacy union, account isolation, anonymous denied, no direct table access.");
} finally { await db.close(); }
