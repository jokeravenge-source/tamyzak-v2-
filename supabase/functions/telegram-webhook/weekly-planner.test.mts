import assert from "node:assert/strict";
import { test } from "node:test";
import { BANK_MENU, SESSIONS } from "./bank-menu.ts";
import { handleWeeklyPlanner, PLANNER_MENU, type PlannerRpc } from "./weekly-planner.ts";

const week="2026-12-27";
const actor=(id=123)=>({id,is_bot:false});
const chat=(id=123,type="private")=>({id,type});
const bot={id:999,is_bot:true,username:"sovforcejoin_bot"};
const msg=(text:unknown,extra={},id=123)=>({message:{chat:chat(id),from:actor(id),text,...extra}});
const callback=(data:string,id=123,extra={})=>({callback_query:{id:"cb",from:actor(id),data,message:{chat:chat(id),from:bot},...extra}});
const state={week_start:week,revision:0,draft:[],saved:[],has_saved:false,status:"ok"};
const fake=()=>{
  const calls:{method:string;body:any}[]=[];
  const rpc:PlannerRpc[]=[];
  let data:unknown=state;
  const d={menu:BANK_MENU,tg:async(method:string,body:any)=>{calls.push({method,body});return {ok:true};},step:async(args:PlannerRpc)=>{rpc.push(args);return {data,error:null};}};
  return {d,calls,rpc,setData:(next:unknown)=>{data=next;},last:()=>calls.filter(c=>c.method==="sendMessage").at(-1)!.body};
};
const btn=(body:any, text:string)=>body.reply_markup.inline_keyboard.flat().find((b:any)=>b.text.includes(text));
const previous=(text:string,id=123)=>({text,from:bot,chat:chat(id)});

test("home shows the private current Sunday–Saturday plan and all seven dates, never sends to anyone else",async()=>{
  const h=fake();
  assert.equal(await handleWeeklyPlanner(msg(PLANNER_MENU),h.d),true);
  assert.deepEqual(h.rpc,[{_telegram_id:123,_action:"open"}]);
  assert.match(h.last().text,/2026-12-27.*2027-01-02.*بغداد/);
  const days=h.last().reply_markup.inline_keyboard.slice(0,7).flat();
  assert.equal(days.length,7);
  assert.match(days[0].text,/الأحد/);assert.match(days.at(-1).text,/السبت/);
  assert.ok(btn(h.last(),"إنهاء وحفظ"));
  assert.ok(h.calls.filter(c=>c.method==="sendMessage").every(c=>c.body.chat_id===123));
});

test("authenticated callback opens one day, genuine ForceReply binds week/day/revision and stores natural subject text as a task",async()=>{
  const h=fake();
  await handleWeeklyPlanner(callback("wp:day:"+week+":0:2"),h.d);
  assert.match(h.last().text,/الثلاثاء 2026-12-29/);
  const add=btn(h.last(),"أضف مهمة").callback_data;
  await handleWeeklyPlanner(callback(add),h.d);
  const prompt=h.last();
  assert.equal(prompt.reply_markup.force_reply,true);
  const task="مراجعة قوانين الفيزياء";
  const before=h.rpc.length;
  await handleWeeklyPlanner(msg(task,{reply_to_message:previous(prompt.text)}),h.d);
  assert.deepEqual(h.rpc.slice(before),[{_telegram_id:123,_action:"open"},{_telegram_id:123,_action:"add",_week:week,_revision:0,_day:2,_task_id:undefined,_text:task}]);
  assert.match(h.last().text,/المسودة/);
});

test("editing, deletion, saving and completion preserve the exact identity and target ID",async()=>{
  const h=fake();
  const task={id:5,day:3,text:"كيمياء",done:false};
  h.setData({...state,revision:5,draft:[task],saved:[task],has_saved:true});
  await handleWeeklyPlanner(callback("wp:day:"+week+":5:3",456),h.d);
  await handleWeeklyPlanner(callback(btn(h.last(),"تعديل").callback_data,456),h.d);
  const prompt=h.last();
  await handleWeeklyPlanner(msg("كيمياء فصل أول",{reply_to_message:previous(prompt.text,456)},456),h.d);
  assert.equal(h.rpc.at(-1)?._action,"edit");
  assert.equal(h.rpc.at(-1)?._task_id,5);
  assert.equal(h.rpc.at(-1)?._telegram_id,456);
  await handleWeeklyPlanner(callback("wp:x:"+week+":5:3:5",456),h.d);
  assert.equal(h.rpc.at(-1)?._action,"delete");
  await handleWeeklyPlanner(callback("wp:save:"+week+":5",456),h.d);
  assert.equal(h.rpc.at(-1)?._action,"save");assert.match(h.last().text,/تم حفظ جدولك/);
  await handleWeeklyPlanner(callback("wp:show:"+week+":5:3",456),h.d);
  assert.match(h.last().text,/كيمياء/);
  await handleWeeklyPlanner(callback(btn(h.last(),"كيمياء").callback_data,456),h.d);
  assert.equal(h.rpc.at(-1)?._action,"toggle");assert.equal(h.rpc.at(-1)?._task_id,5);
  assert.ok(h.calls.filter(c=>c.method==="sendMessage").every(c=>c.body.chat_id===456));
});

test("no planner handling of foreign chat/user, forwarded text, another bot's reply, ordinary input, keyboard or commands",async()=>{
  const h=fake();
  await handleWeeklyPlanner(callback("wp:a:"+week+":0:0"),h.d);
  const prompt=h.last().text;
  const samples=[
    msg("حل الواجب"),msg(PLANNER_MENU,{chat:chat(123,"group")}),msg(PLANNER_MENU,{chat:chat(789)}),
    msg(PLANNER_MENU,{from:{...actor(),is_bot:true}}),msg(PLANNER_MENU,{forward_origin:{}}),
    callback("wp:home",123,{message:{chat:chat(456),from:bot}}),
    callback("wp:home",123,{message:{chat:chat(),from:{...bot,username:"other_bot"}}}),
    msg("واجب",{reply_to_message:{...previous(prompt),chat:chat(789)}}),
    msg("واجب",{reply_to_message:{...previous(prompt),from:{...bot,is_bot:false}}}),
    msg("واجب",{reply_to_message:{...previous(prompt),text:prompt+" extra"}}),
    msg("/options",{reply_to_message:previous(prompt)}),
    msg(SESSIONS,{reply_to_message:previous(prompt)}),
    msg("a".repeat(48),{reply_to_message:previous(prompt)}),
  ];
  const before=h.rpc.length;
  for(const u of samples)assert.equal(await handleWeeklyPlanner(u,h.d),false);
  assert.equal(h.rpc.length,before);
});

test("stale week, revision and malformed button cannot mutate, and no saved plan is fabricated",async()=>{
  const h=fake();
  h.setData({...state,revision:1});
  await handleWeeklyPlanner(callback("wp:save:2026-12-20:0"),h.d);
  assert.match(h.last().text,/أسبوع جديد/);
  await handleWeeklyPlanner(callback("wp:save:"+week+":0"),h.d);
  assert.match(h.last().text,/الزر قديم/);
  await handleWeeklyPlanner(callback("wp:t:"+week+":1:6:99999999999999999999"),h.d);
  assert.match(h.last().text,/مو صالح/);
  await handleWeeklyPlanner(callback("wp:view:"+week+":1"),h.d);
  assert.match(h.last().text,/ما عندك جدول محفوظ/);
  assert.ok(h.rpc.every(c=>c._action==="open"));
});

test("oversized and nontext replies are not saved, and unavailable storage does not imply success",async()=>{
  const h=fake();
  await handleWeeklyPlanner(callback("wp:a:"+week+":0:0"),h.d);
  const p=h.last().text;
  for(const t of ["x".repeat(151),undefined]){
    await handleWeeklyPlanner(msg(t,{reply_to_message:previous(p)}),h.d);
    assert.match(h.last().text,/١٥٠ حرف/);
  }
  assert.ok(h.rpc.every(r=>r._action==="open"));
  h.setData(null);
  await handleWeeklyPlanner(msg(PLANNER_MENU),h.d);
  assert.match(h.last().text,/تعذّر التأكد/);
  assert.doesNotMatch(h.last().text,/تم حفظ/);
});
