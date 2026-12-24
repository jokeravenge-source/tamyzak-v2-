import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const db = new PGlite();
const migration = async (file) => db.exec(await readFile(new URL("../../supabase/migrations/" + file, import.meta.url), "utf8"));
const A = "00000000-0000-4000-8000-000000000001";
const B = "00000000-0000-4000-8000-000000000002";
const C = "00000000-0000-4000-8000-000000000003";
const ids = Array.from({length:7},(_,i)=>"00000000-0000-4000-8000-00000000010"+(i+1));
const select = async (sql, params=[]) => (await db.query(sql,params)).rows;
const as = async uid => db.exec("reset role; set role authenticated; set request.jwt.claim.sub = '"+uid+"'");
const reset = async () => db.exec("reset role; reset request.jwt.claim.sub");
const complete = async id => select("select public.complete_course_pack($1)",[id]);
try {
 await db.exec(`
    create role authenticated; create role anon; create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to authenticated, anon, service_role;
    grant execute on function auth.uid() to authenticated, anon, service_role;
    create table public.course_exam_plans(user_id uuid primary key,note text,subjects text[] default '{}',start_date date default current_date,custom_exams jsonb);
    grant select,insert,update,delete on public.course_exam_plans to authenticated;
    alter table public.course_exam_plans enable row level security;
    create policy own on public.course_exam_plans for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
    create table public.question_bank_pdfs(id uuid primary key,subject text,is_published boolean);
    create table public.course_exams(id uuid primary key,course_id text);
    create table public.course_exam_completions(user_id uuid not null,exam_id uuid not null,course_id text,completed_at timestamptz default now(),primary key(user_id,exam_id));
    grant select,insert,update on public.course_exam_completions to authenticated;
    alter table public.course_exam_completions enable row level security;
    create policy own on public.course_exam_completions for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
    create table public.telegram_verifications(user_id uuid, verified boolean,telegram_user_id bigint);
    create table public.telegram_notifications_sent(id uuid primary key default gen_random_uuid(),notification_key text unique,telegram_user_id bigint);
    insert into auth.users values ('${A}'),('${B}'),('${C}');
    insert into public.question_bank_pdfs values ('${ids[0]}','physics',true),('${ids[1]}','physics',true),
      ('${ids[2]}','physics',true),('${ids[3]}','physics',false),('${ids[4]}','general',true),('${ids[5]}','math',true),('${ids[6]}','physics',true);
    insert into public.course_exams values ('${ids[0]}','physics'),('${ids[1]}','physics');
    insert into public.course_exam_plans(user_id,note,start_date,custom_exams)
      values ('${A}','preserve','2026-12-23','[{"subject":"physics","chapter":"phys-3","curriculum":"ar","date":"2026-12-23","time":"08:00"}]'),
        ('${B}','other user','2026-12-23','[{"subject":"physics","chapter":"phys-3","curriculum":"ar","date":"2026-12-23","time":"08:00"}]');
    insert into public.telegram_verifications values ('${A}',true,101),('${B}',true,102);
 `);
 await migration("20261223113000_tamayzak_course_progress.sql");
 await migration("20261224192500_course_exam_modes.sql");
 await migration("20261224192500_course_exam_modes.sql"); // replay safe
 assert.equal((await select("select exam_mode from public.course_exam_plans where user_id=$1",[A]))[0].exam_mode,"scheduled");
 await as(A);
 await complete(ids[0]);
 await assert.rejects(complete(ids[1]), /course_exam_cooldown/);
 await select("select public.set_course_exam_mode('free',null)");
 await assert.rejects(complete(ids[1]), /course_exam_cooldown/);
 await select("select public.set_course_exam_mode('free','ar')");
 await complete(ids[1]);
 await complete(ids[2]); // no 48-hour wait
 await assert.rejects(complete(ids[3]), /course_exam_not_found/);
 await assert.rejects(complete(ids[4]), /course_plan_required/);
 await select("insert into public.course_exam_completions(user_id,exam_id,course_id) values ($1,$2,'physics')",[A,ids[0]]);
 await select("insert into public.course_exam_completions(user_id,exam_id,course_id) values ($1,$2,'physics')",[A,ids[1]]);
 await assert.rejects(select("update public.course_exam_plans set user_id=$1 where user_id=$2",[C,A]), /row-level security|duplicate key/);
 assert.equal((await select("select * from public.course_exam_plans where user_id=$1",[B])).length,0);
 await reset();
 let rows=await select("select * from public.claim_custom_course_reminders('2026-12-23 08:00+03')");
 assert.deepEqual(rows.map(x=>Number(x.telegram_id)),[102]);
 await as(A);
 await select("select public.set_course_exam_mode('scheduled',null)");
 await assert.rejects(complete(ids[5]), /course_plan_required/);
 await assert.rejects(complete(ids[6]), /course_exam_cooldown/);
 assert.equal((await select("select note from public.course_exam_plans where user_id=$1",[A]))[0].note,"preserve");
 assert.equal((await select("select custom_exams from public.course_exam_plans where user_id=$1",[A]))[0].custom_exams[0].date,"2026-12-23");
 assert.equal((await select("select count(*)::int as n from public.course_pack_completions"))[0].n,3);
 await reset();
 rows=await select("select * from public.claim_custom_course_reminders('2026-12-23 08:01+03')");
 assert.deepEqual(rows.map(x=>Number(x.telegram_id)),[101]);
 await as(B);
 await complete(ids[0]);
 await assert.rejects(complete(ids[1]), /course_exam_cooldown/);
 await as(C);
 await assert.rejects(complete(ids[5]),/course_plan_required/);
 await select("select public.set_course_exam_mode('free','en')");
 await complete(ids[5]); // free mode works for first-time user without a schedule
 await assert.rejects(select("select public.set_course_exam_mode('invalid','en')"),/invalid_course_exam_mode/);
 await reset(); await db.exec("set role anon");
 await assert.rejects(select("select public.set_course_exam_mode('free','ar')"),/permission denied/);
 await reset();
 console.log("PASS: existing schedule, opt-in, free PDF/graded exams, cooldown, published-only, subject scope, no cross-account data, reminders, new students, and migration replay.");
} finally { await db.close(); }
