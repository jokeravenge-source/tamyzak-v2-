import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db=new PGlite();
const value=async(sql,params=[]) => (await db.query(sql,params)).rows[0]?.v;
const query=async(sql,params=[]) => (await db.query(sql,params)).rows;
const migration=await readFile(new URL("../../drizzle/migrations/0180_telegram_bot_users.sql",import.meta.url),"utf8");
const mirror=await readFile(new URL("../../supabase/migrations/20261226115800_telegram_bot_users.sql",import.meta.url),"utf8");
assert.equal(migration,mirror);
try {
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
 insert into public.telegram_verifications values
 ('00000000-0000-4000-8000-000000000010',123,'old_name','2026-01-01','2026-01-01'),
 ('00000000-0000-4000-8000-000000000011',123,'latest_name','2026-02-01','2026-02-01'),
 ('00000000-0000-4000-8000-000000000012',124,null,'2026-02-01','2026-02-01'),
 ('00000000-0000-4000-8000-000000000013',125,'unlinked',null,'2026-02-01');
 insert into public.telegram_study_preferences values (123,'2026-03-01'),(126,'2026-03-01');
 insert into public.telegram_quiz_rounds values ('00000000-0000-4000-8000-000000000020',false),('00000000-0000-4000-8000-000000000021',true);
 insert into public.telegram_quiz_attempts values (126,'00000000-0000-4000-8000-000000000020','2026-04-01'),(127,'00000000-0000-4000-8000-000000000020','2026-04-01'),(128,'00000000-0000-4000-8000-000000000021','2026-04-01');
 `);
 await db.exec(migration);await db.exec(migration);
 console.log("PASS migration idempotent and mirrored");
 const rows=await query("select telegram_id,username,first_start_at,notices_enabled from public.telegram_bot_users order by telegram_id");
 assert.deepEqual(rows.map(r=>Number(r.telegram_id)),[123,124,126,127]);assert.equal(rows[0].username,"latest_name");
 assert.ok(rows.every(r=>r.first_start_at===null && !r.notices_enabled));
 console.log("PASS backfill deduplicates direct users; no inferred starts/consent, test/private unrelated excluded");
 for(const role of ["anon","authenticated"]){
   for(const priv of ["SELECT","INSERT","UPDATE","DELETE"])assert.equal(await value("select has_table_privilege($1,'public.telegram_bot_users',$2) as v",[role,priv]),false);
   assert.equal(await value("select has_function_privilege($1,'public.telegram_bot_record_user(bigint,text,boolean,boolean)','EXECUTE') as v",[role]),false);
 }
 assert.equal(await value("select has_function_privilege('anon','public.telegram_bot_directory_page(integer,boolean)','EXECUTE') as v"),false);
 console.log("PASS direct table and recording restricted to service role");
 const record=(id,name,start,choice)=>value("select public.telegram_bot_record_user($1,$2,$3,$4) as v",[id,name,start,choice]);
 assert.equal((await record(0,"bad",true,null)).recorded,false);
 assert.equal((await record(129,"fresh",true,null)).new,true);
 assert.equal((await record(129,"changed",true,true)).notices_enabled,true);
 assert.equal((await record(129,null,true,null)).notices_enabled,true);
 let result=(await query("select * from public.telegram_bot_users where telegram_id=129"))[0];assert.equal(result.username,null);assert.ok(result.first_start_at&&result.last_start_at);
 assert.equal((await record(129,"fresh",false,false)).notices_enabled,false);
 assert.equal((await record(129,"fresh",true,null)).notices_enabled,false);
 assert.equal((await record(130,"@bad",false,null)).recorded,true);
 assert.equal((await query("select username from public.telegram_bot_users where telegram_id=130"))[0].username,null);
 console.log("PASS new Start, username changes, explicit opt-in/out and no automatic re-enable");
 await record(129,"fresh",false,true);
 await db.exec("set role authenticated");
 await db.exec("select set_config('test.uid','00000000-0000-4000-8000-000000000002',false); select set_config('test.email','moderator@example.org',false);");
 await assert.rejects(()=>value("select public.telegram_bot_directory_page(0,false) as v"),/forbidden/);
 await db.exec("select set_config('test.uid','00000000-0000-4000-8000-000000000003',false); select set_config('test.email','majs11@gmail.com',false);");
 await assert.rejects(()=>value("select public.telegram_bot_directory_page(0,false) as v"),/forbidden/);
 await db.exec("select set_config('test.uid','00000000-0000-4000-8000-000000000001',false); select set_config('test.email','majs11@gmail.com',false);");
 const page=await value("select public.telegram_bot_directory_page(0,true) as v");
 assert.equal(page.total,6);assert.equal(page.subscribed,1);assert.equal(page.rows.length,1);assert.equal(page.rows[0].telegram_id,"129");
 assert.equal((await value("select public.telegram_bot_directory_page(50,true) as v")).rows.length,0);
 console.log("PASS owner-only paginated read; moderator and non-admin rejected");
} finally { await db.close(); }
