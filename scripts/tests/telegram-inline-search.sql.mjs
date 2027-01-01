import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db=new PGlite();
const base=await readFile(new URL("../../drizzle/migrations/0180_telegram_bot_users.sql",import.meta.url),"utf8");
const migration=await readFile(new URL("../../drizzle/migrations/0191_telegram_inline_search.sql",import.meta.url),"utf8");
const mirror=await readFile(new URL("../../supabase/migrations/20270101174000_telegram_inline_search.sql",import.meta.url),"utf8");
assert.equal(migration,mirror);
const value=async(sql,params=[]) => (await db.query(sql,params)).rows[0]?.v;
const id=n=>"aaaaaaaa-aaaa-4aaa-8aaa-"+String(n).padStart(12,"0");
try{
 await db.exec(`
 create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth;
 create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''test.uid'',true),'''')::uuid';
 create function auth.jwt() returns jsonb language sql stable as 'select jsonb_build_object(''email'',current_setting(''test.email'',true))';
 create type public.app_role as enum ('admin','student');
 create function public.has_role(_user_id uuid,_role public.app_role) returns boolean language sql stable as 'select _role = ''admin'' and _user_id in (''00000000-0000-4000-8000-000000000001''::uuid,''00000000-0000-4000-8000-000000000002''::uuid)';
 create table public.telegram_verifications(user_id uuid,telegram_user_id bigint,telegram_username text,connected_at timestamptz,updated_at timestamptz);
 create table public.telegram_study_preferences(telegram_id bigint,updated_at timestamptz);
 create table public.telegram_quiz_rounds(id uuid,test_only boolean);
 create table public.telegram_quiz_attempts(telegram_id bigint,round_id uuid,started_at timestamptz);
 insert into public.telegram_study_preferences values (300,'2026-01-01');
 create table public.summaries(id uuid primary key, approved boolean);
 create table public.malazam(id uuid primary key,is_published boolean,library_section text);
 create table public.question_bank_pdfs(id uuid primary key,is_published boolean);
 grant select on public.summaries,public.malazam,public.question_bank_pdfs to service_role;
 `);
 await db.query("insert into summaries values ($1,true),($2,false)",[id(1),id(2)]);
 await db.query("insert into malazam values ($1,true,'malazam'),($2,false,'malazam'),($3,true,'curriculum')",[id(3),id(4),id(5)]);
 await db.query("insert into question_bank_pdfs values ($1,true),($2,false)",[id(6),id(7)]);
 await db.exec(base);await db.exec(migration);await db.exec(migration);
 for(const role of ["anon","authenticated"]){
   for(const priv of ["SELECT","INSERT","UPDATE","DELETE"])
     assert.equal(await value("select has_table_privilege($1,'public.telegram_inline_acquisitions',$2) as v",[role,priv]),false);
   assert.equal(await value("select has_function_privilege($1,'public.telegram_bot_record_inline_start(bigint,text,text,uuid)','EXECUTE') as v",[role]),false);
 }
 assert.equal(await value("select has_function_privilege('anon','public.telegram_bot_inline_stats()','EXECUTE') as v"),false);
 const start=(n,kind,item)=>value("select public.telegram_bot_record_inline_start($1,'test_user',$2,$3) as v",[n,kind,item]);
 const direct=n=>value("select public.telegram_bot_record_user($1,'test_user',true,null) as v",[n]);
 await db.exec("set role service_role");
 assert.equal((await direct(100)).new,true);
 assert.equal((await start(100,'s',id(1))).new,false);  // returning user
 assert.equal((await start(300,'s',id(1))).new,false);  // historical user
 assert.equal((await start(101,'s',id(1))).new,true);
 assert.equal((await start(101,'b',id(3))).new,false); // duplicate / repeat
 assert.equal((await start(102,'s',id(2))).new,true);  // unpublished, no count
 assert.equal((await start(102,'s',id(1))).new,false); // no retroactive credit
 assert.equal((await start(103,'b',id(3))).new,true);
 assert.equal((await start(104,'b',id(4))).new,true);
 assert.equal((await start(105,'b',id(5))).new,true);
 assert.equal((await start(106,'e',id(6))).new,true);
 assert.equal((await start(107,'e',id(7))).new,true);
 assert.equal((await start(108,'x',id(1))).new,true);
 assert.equal((await start(0,'s',id(1))).recorded,false);
 assert.equal(Number(await value("select count(*) as v from telegram_inline_acquisitions")),3);
 assert.equal(Number(await value("select count(*) as v from telegram_bot_users where notices_enabled")),0);
 await db.exec("reset role");
 await db.exec("update telegram_inline_acquisitions set opened_at=now()-interval '1 day' where telegram_id=101");
 await db.exec("set role authenticated");
 await db.exec("select set_config('test.uid','00000000-0000-4000-8000-000000000002',false); select set_config('test.email','moderator@example.org',false);");
 await assert.rejects(()=>value("select public.telegram_bot_inline_stats() as v"),/forbidden/);
 await db.exec("select set_config('test.uid','00000000-0000-4000-8000-000000000003',false); select set_config('test.email','majs11@gmail.com',false);");
 await assert.rejects(()=>value("select public.telegram_bot_inline_stats() as v"),/forbidden/);
 await db.exec("select set_config('test.uid','00000000-0000-4000-8000-000000000001',false); select set_config('test.email','majs11@gmail.com',false);");
 assert.deepEqual(await value("select public.telegram_bot_inline_stats() as v"),{total:3,today:2,summaries:1,booklets:1,exams:1});
 console.log("PASS: repeated migration; private role grants; new first starts only; no retroactive credit; draft/hidden files rejected; no consent side effect; owner-only aggregates; Baghdad day boundary");
}finally{await db.close();}
