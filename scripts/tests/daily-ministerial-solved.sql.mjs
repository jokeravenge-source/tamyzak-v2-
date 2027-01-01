import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const a = "00000000-0000-0000-0000-000000000001";
const b = "00000000-0000-0000-0000-000000000002";
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${a}'), ('${b}');
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    create function public.update_updated_at_column() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
    create table public.topic_practice_attempts(user_id uuid, subject text, chapter text, source text, question_key text, correct boolean, created_at timestamptz);
    insert into public.topic_practice_attempts values
      ('${a}','physics','1','ministerial_bank','abc',true,date_trunc('day',now() at time zone 'Asia/Baghdad') at time zone 'Asia/Baghdad'),
      ('${a}','physics','1','ministerial_bank','abc',true,now()),
      ('${a}','physics','1','ministerial_bank','aa',false,(date_trunc('day',now() at time zone 'Asia/Baghdad') at time zone 'Asia/Baghdad') - interval '1 millisecond'),
      ('${a}','physics','1','ministerial_bank','bb',true,(date_trunc('day',now() at time zone 'Asia/Baghdad') at time zone 'Asia/Baghdad') + interval '1 day'),
      ('${a}','physics','1','mcq_bank','c',true,now()),
      ('${b}','chemistry','1','ministerial_bank','abc',false,now());
  `);
  const mistakes = await readFile(new URL("../../supabase/migrations/20260823003305_87444f8c-c422-43de-8eeb-0a5879928dfd.sql",import.meta.url),"utf8");
  await db.exec(mistakes.slice(mistakes.indexOf("create table if not exists public.my_mistakes")));
  await db.exec(await readFile(new URL("../../supabase/migrations/20270101104000_daily_ministerial_solved.sql", import.meta.url),"utf8"));
  await db.exec("SET ROLE anon");
  await assert.rejects(() => db.query("SELECT public.daily_ministerial_solved_count()"), /permission denied/);
  await db.exec("RESET ROLE; SET ROLE authenticated");
  const count = async () => (await db.query("SELECT public.daily_ministerial_solved_count() count")).rows[0].count;
  const result = (total,good,needs_review) => ({total,good,needs_review});
  const rate = (key,good,subject="physics",language="en",question="Question",model="Model") =>
    db.query("SELECT public.record_ministerial_solved($1,'1',$2,$3,$4,$5,$6,'My answer')",[subject,key,good,question,model,language]);
  await assert.rejects(count,/Authentication required/);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[a]);
  assert.deepEqual(await count(), result(1,1,0));
  await rate("abc",false);
  assert.deepEqual(await count(),result(1,0,1),"new rating overrides legacy result, but total is deduped");
  let m=(await db.query("select question,correct_answer,times_wrong,resolved from public.my_mistakes")).rows;
  assert.deepEqual(m,[{question:"Question",correct_answer:"Model",times_wrong:1,resolved:false}]);
  await rate("abc",false);
  assert.equal((await db.query("select times_wrong from public.my_mistakes")).rows[0].times_wrong,1,"duplicate rating does not duplicate mistake");
  await rate("abc",true);
  assert.deepEqual(await count(),result(1,1,0));
  assert.equal((await db.query("select resolved from public.my_mistakes")).rows[0].resolved,true);
  await rate("abc",false,"physics","ar","سؤال","جواب");
  m=(await db.query("select question,language,correct_answer,times_wrong,resolved from public.my_mistakes")).rows;
  assert.deepEqual(m,[{question:"سؤال",language:"ar",correct_answer:"جواب",times_wrong:2,resolved:false}]);
  await rate("def",true); await rate("def",true); await rate("def",true,"biology");
  assert.deepEqual(await count(),result(3,2,1));
  await assert.rejects(()=>rate("bad key",true),/Invalid ministerial question/);
  await assert.rejects(() => db.query("SELECT * FROM public.ministerial_daily_solved"), /permission denied/);
  await assert.rejects(() => db.query("INSERT INTO public.ministerial_daily_solved(user_id,study_day,subject,chapter,question_key,good) VALUES ($1, current_date,'physics','1','ee',true)",[b]), /permission denied/);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[b]);
  assert.deepEqual(await count(),result(1,0,1));
  assert.equal((await db.query("select count(*)::int count from public.my_mistakes")).rows[0].count,0);
  await rate("ee",false,"biology");
  assert.deepEqual(await count(),result(2,0,2));
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[a]);
  assert.deepEqual(await count(),result(3,2,1));
  console.log("Daily ministerial self-assessment: Baghdad boundaries, both ratings count, duplicates, good resolves exact mistake, wrong saves atomically, language consistency, privacy and legacy union.");
} finally { await db.close(); }
