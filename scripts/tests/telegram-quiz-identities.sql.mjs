import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { PGlite }=await import(process.env.PGLITE_MODULE||"@electric-sql/pglite");
const db=new PGlite();
const value=async(sql,params=[]) => (await db.query(sql,params)).rows[0]?.v;
const get=async(path)=>readFile(new URL(path,import.meta.url),"utf8");
const step=(id,mode,slug=null,attempt=null,position=null,choice=null,allowTest=false)=>value("select public.telegram_quiz_step($1,$2,$3,$4,$5,$6,$7) as v",[id,mode,slug,attempt,position,choice,allowTest]);
const capture=(attempt,player,name,user)=>value("select public.telegram_quiz_capture_identity($1,$2,$3,$4) as v",[attempt,player,name,user]);
try{
  await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;");
  await db.exec(await get("../../drizzle/migrations/0163_telegram_weekly_quiz.sql"));
  const migration=await get("../../drizzle/migrations/0178_telegram_quiz_attempt_identities.sql");
  const supabase=await get("../../supabase/migrations/20261225153300_telegram_quiz_attempt_identities.sql");
  assert.equal(supabase,migration);
  await db.exec(migration);
  await db.exec(migration);
  for(const role of ["anon","authenticated"]){
    for(const privilege of ["SELECT","INSERT","UPDATE","DELETE"]){
      assert.equal(await value("select has_table_privilege($1,'public.telegram_quiz_attempt_identities',$2) as v",[role,privilege]),false);
    }
    assert.equal(await value("select has_function_privilege($1,'public.telegram_quiz_capture_identity(uuid,bigint,text,text)','EXECUTE') as v",[role]),false);
  }
  assert.equal(await value("select relrowsecurity and relforcerowsecurity as v from pg_class where oid='public.telegram_quiz_attempt_identities'::regclass"),true);
  assert.equal(await value("select prosecdef as v from pg_proc where oid='public.telegram_quiz_capture_identity(uuid,bigint,text,text)'::regprocedure"),false);
  assert.equal(await value("select has_function_privilege('service_role','public.telegram_quiz_capture_identity(uuid,bigint,text,text)','EXECUTE') as v"),true);
  const questions=JSON.stringify([{source:"test",stem:"Q?",options:["a","b","c","d"],correct:0,shuffle_options:false}]);
  await db.query("insert into public.telegram_quiz_rounds(slug,title,questions,question_count,attempt_seconds,test_only,status,opens_at,closes_at) values ('public_test','Public',$1,1,900,false,'published',now()-interval '1 minute',now()+interval '1 hour'),('owner_test','Owner',$1,1,900,true,'published',now()-interval '1 minute',now()+interval '1 hour')",[questions]);
  await db.exec("SET ROLE service_role");
  const question=await step(101,"start","public_test");
  const second=await step(102,"start","public_test");
  const owner=await step(103,"start","owner_test",null,null,null,true);
  assert.equal(question.state,"question");
  assert.equal(second.state,"question");
  assert.equal(owner.state,"question");
  assert.equal(await capture(question.attempt,102,"Wrong owner","wrong"),false);
  assert.equal(await capture("00000000-0000-0000-0000-000000000009",101,"No attempt","fake"),false);
  assert.equal(await capture(owner.attempt,103,"Private owner","owner"),false);
  assert.equal(await capture(question.attempt,101,"First\nLast","real_account"),true);
  assert.equal(await capture(second.attempt,102,null,null),true);
  assert.equal(await value("select count(*)::int as v from public.telegram_quiz_attempt_identities"),2);
  assert.equal(await value("select display_name as v from public.telegram_quiz_attempt_identities where attempt_id=$1",[question.attempt]),"First Last");
  assert.equal(await value("select username as v from public.telegram_quiz_attempt_identities where attempt_id=$1",[question.attempt]),"real_account");
  const alias=await value("select alias as v from public.telegram_quiz_attempts where id=$1",[question.attempt]);
  const correct=question.options.indexOf("a");
  const result=await step(101,"answer",null,question.attempt,0,correct);
  assert.equal(result.state,"completed");
  assert.equal(result.score,1);
  assert.equal(result.alias,alias);
  await capture(question.attempt,101,"New name","@not-valid");
  assert.equal(await value("select display_name as v from public.telegram_quiz_attempt_identities where attempt_id=$1",[question.attempt]),"New name");
  assert.equal(await value("select username is null as v from public.telegram_quiz_attempt_identities where attempt_id=$1",[question.attempt]),true);
  await capture(question.attempt,101,null,null);
  assert.equal(await value("select display_name as v from public.telegram_quiz_attempt_identities where attempt_id=$1",[question.attempt]),"New name");
  assert.equal(await value("select alias as v from public.telegram_quiz_attempts where id=$1",[question.attempt]),alias);
  await db.exec("update public.telegram_quiz_rounds set status='closed' where slug='public_test'");
  const board=await step(101,"board","public_test");
  assert.equal(board.state,"board");
  assert.equal(board.winners[0].alias,alias);
  assert.deepEqual(Object.keys(board.winners[0]).sort(),["alias","correct_count","elapsed_ms","place"]);
  assert.equal(JSON.stringify(board).includes("New name"),false);
  // Privileged reporting can join every attempt even when identity metadata is missing.
  const report=(await db.query("select a.telegram_id,a.finished_at is not null as completed,i.display_name,i.username from public.telegram_quiz_attempts a join public.telegram_quiz_rounds r on r.id=a.round_id left join public.telegram_quiz_attempt_identities i on i.attempt_id=a.id where not r.test_only order by a.telegram_id")).rows;
  assert.equal(report.length,2);
  assert.equal(report[0].display_name,"New name");
  assert.equal(report[0].completed,true);
  assert.equal(Number(report[1].telegram_id),102);
  assert.equal(report[1].display_name,null);
  assert.equal(report[1].completed,false);
  await db.exec("RESET ROLE; SET ROLE authenticated");
  await assert.rejects(db.query("select * from public.telegram_quiz_attempt_identities"),/permission denied/);
  await assert.rejects(capture(question.attempt,101,"Hacked","hacked"),/permission denied/);
  console.log("Private quiz identities: migration idempotency, grants, actual quiz start/complete, ownership, test-only exclusion, ID fallback, public alias isolation all passed");
}finally{await db.close();}
