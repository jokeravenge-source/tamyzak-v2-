import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { handleWeeklyPlanner, PLANNER_MENU } from "../../supabase/functions/telegram-webhook/weekly-planner.ts";
import { BANK_MENU } from "../../supabase/functions/telegram-webhook/bank-menu.ts";
const { PGlite } = await import(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const value = async (sql, params=[]) => (await db.query(sql, params)).rows[0]?.v;
const migration = await readFile(new URL("../../drizzle/migrations/0187_telegram_weekly_planner.sql", import.meta.url),"utf8");
const mirror = await readFile(new URL("../../supabase/migrations/20261230190000_telegram_weekly_planner.sql", import.meta.url),"utf8");
assert.equal(migration, mirror);
const fn = "public.telegram_weekly_planner(bigint,text,date,bigint,integer,bigint,text)";
const step = (id,action,week=null,rev=null,day=null,task=null,text=null) => value("select public.telegram_weekly_planner($1,$2,$3,$4,$5,$6,$7) as v",[id,action,week,rev,day,task,text]);
try {
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec(migration); await db.exec(migration);
  for (const role of ["anon","authenticated"]) {
    for (const priv of ["SELECT","INSERT","UPDATE","DELETE"])
      assert.equal(await value("select has_table_privilege($1,'public.telegram_weekly_plans',$2) as v",[role,priv]),false);
    assert.equal(await value("select has_function_privilege($1,$2,'EXECUTE') as v",[role,fn]),false);
  }
  assert.equal(await value("select has_function_privilege('service_role',$1,'EXECUTE') as v",[fn]),true);
  assert.equal(await value("select relrowsecurity and relforcerowsecurity as v from pg_class where oid='public.telegram_weekly_plans'::regclass"),true);
  await db.exec("set role authenticated");
  await assert.rejects(()=>step(11,"open"),/permission denied/);
  await db.exec("reset role; set role service_role");
  console.log("PASS mirrored idempotent migration, forced RLS and service-only table/RPC");
  assert.equal((await step(0,"open")).status,"invalid");
  let a=await step(11,"open");
  const week=a.week_start;
  const known=await value("select (((now() at time zone 'Asia/Baghdad')::date - extract(dow from (now() at time zone 'Asia/Baghdad')::date)::int)::text) as v");
  assert.equal(week,known);
  assert.equal(new Date(week+"T00:00:00Z").getUTCDay(),0);
  assert.deepEqual(a.draft,[]);assert.deepEqual(a.saved,[]);assert.equal(a.revision,0);assert.equal(a.has_saved,false);
  // Baghdad Saturday 23:59 and Sunday 00:00 straddle the exact local boundary.
  for(const [at,expected] of [["2026-12-26T20:59:59Z","2026-12-20"],["2026-12-26T21:00:00Z","2026-12-27"]]) {
    assert.equal(await value("select ((($1::timestamptz at time zone 'Asia/Baghdad')::date - extract(dow from ($1::timestamptz at time zone 'Asia/Baghdad')::date)::int)::text) as v",[at]),expected);
  }
  console.log("PASS current Sunday start, Baghdad midnight boundary");
  a=await step(11,"add",week,0,0,null,"فيزياء");
  assert.equal(a.status,"ok");assert.equal(a.revision,1);assert.equal(a.draft[0].id,1);assert.deepEqual(a.saved,[]);
  const old=await step(11,"add",week,0,0,null,"duplicate");
  assert.equal(old.status,"stale");assert.equal(old.draft.length,1);
  a=await step(11,"add",week,1,4,null,"أحياء");assert.equal(a.revision,2);
  a=await step(11,"edit",week,2,4,2,"أحياء فصل ثالث");assert.equal(a.draft[1].text,"أحياء فصل ثالث");
  a=await step(11,"save",week,3);assert.equal(a.has_saved,true);assert.deepEqual(a.saved,a.draft);assert.equal(a.revision,4);
  const b=await step(22,"open");assert.equal(b.revision,0);assert.deepEqual(b.draft,[]);assert.deepEqual(b.saved,[]);
  assert.equal((await step(22,"edit",week,0,4,2,"forged")).status,"not_found");
  assert.equal((await step(11,"open")).saved[1].text,"أحياء فصل ثالث");
  console.log("PASS draft/save, exact private account, duplicate revision rejection");
  a=await step(11,"edit",week,4,4,2,"مراجعة جديدة");assert.equal(a.saved[1].text,"أحياء فصل ثالث");assert.equal(a.draft[1].text,"مراجعة جديدة");
  a=await step(11,"toggle",week,5,4,2);assert.equal(a.saved[1].done,true);assert.equal(a.draft[1].done,true);assert.equal(a.draft[1].text,"مراجعة جديدة");
  a=await step(11,"delete",week,6,4,2);assert.equal(a.saved.length,2);assert.equal(a.draft.length,1);
  a=await step(11,"save",week,7);assert.deepEqual(a.saved,a.draft);assert.equal(a.saved.length,1);
  assert.equal((await step(11,"toggle",week,8,0,2)).status,"not_found");
  assert.equal((await step(11,"toggle",week,8,1,1)).status,"not_found");
  console.log("PASS saved completion mirrors only exact draft task, unrelated unsaved edits retained");
  const past=await value("select ($1::date-7)::text as v",[week]);
  assert.equal((await step(11,"add",past,8,1,null,"old week")).status,"stale");
  for(const args of [[7,"bad day"],[1,"/options"],[1,"a".repeat(48)],[1,"x".repeat(151)],[1,"line\nbreak"]]) {
    assert.equal((await step(11,"add",week,8,args[0],null,args[1])).status,"invalid");
  }
  for(let i=0;i<11;i++){a=await step(11,"add",week,8+i,0,null,"مهمة "+i);assert.equal(a.status,"ok");}
  assert.equal(a.draft.filter(t=>t.day===0).length,12);
  assert.equal((await step(11,"add",week,a.revision,0,null,"overflow")).status,"limit");
  console.log("PASS prior week, invalid inputs, and bounded per-day tasks cannot mutate state");

  // Exercise the actual handler against this PostgreSQL instance, with synthetic
  // Telegram transport only. No network or real user messages are sent.
  const sent=[];
  const tg=async(method,body)=>{sent.push({method,body});return {ok:true};};
  const deps={tg,menu:BANK_MENU,step:async args=>({
    data: await step(args._telegram_id,args._action,args._week,args._revision,args._day,args._task_id,args._text),
    error:null,
  })};
  const identity=33, privateChat={id:identity,type:"private"}, student={id:identity,is_bot:false};
  const bot={id:999,username:"sovforcejoin_bot",is_bot:true};
  const readLast=()=>sent.filter(c=>c.method==="sendMessage").at(-1).body;
  const tap=async label=>{
    const button=readLast().reply_markup.inline_keyboard.flat().find(b=>b.text.includes(label));
    assert.ok(button,"Expected real button "+label);
    await handleWeeklyPlanner({callback_query:{id:"test",from:student,data:button.callback_data,message:{chat:privateChat,from:bot}}},deps);
  };
  const reply=async text=>handleWeeklyPlanner({message:{chat:privateChat,from:student,text,reply_to_message:{chat:privateChat,from:bot,text:readLast().text}}},deps);
  await handleWeeklyPlanner({message:{chat:privateChat,from:student,text:PLANNER_MENU}},deps);
  await tap("الأحد");await tap("أضف مهمة");assert.equal(readLast().reply_markup.force_reply,true);
  await reply("مراجعة الفيزياء");
  await tap("باقي الأيام");await tap("الثلاثاء");await tap("أضف مهمة");await reply("حل أسئلة الأحياء");
  assert.equal((await step(identity,"open")).saved.length,0);
  await tap("إنهاء وحفظ");assert.match(readLast().text,/تم حفظ جدولك/);
  await tap("الثلاثاء");assert.match(readLast().text,/حل أسئلة الأحياء/);await tap("حل أسئلة الأحياء");
  assert.match(readLast().text,/انحفظ تحديث الإنجاز/);
  const record=await step(identity,"open");
  assert.equal(record.saved.length,2);
  assert.equal(record.saved.find(t=>t.day===2).done,true);
  assert.ok(sent.filter(x=>x.method==="sendMessage").every(x=>x.body.chat_id===identity));
  console.log("PASS end-to-end menu → day → ForceReply → save → day view → completion, real SQL and synthetic transport");
} finally { await db.close(); }
