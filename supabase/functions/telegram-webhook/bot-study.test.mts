import { test } from "node:test";
import assert from "node:assert/strict";
import { handleBotStudy, parseStudyCommand, renderStudyReply } from "./bot-study.ts";

test("only explicit study commands are claimed; quiz and website links stay untouched",()=>{
  assert.deepEqual(parseStudyCommand("/start study"),{action:"open"});
  assert.deepEqual(parseStudyCommand("دراسة ٥٥ دقيقة"),{action:"study",value:"55"});
  assert.deepEqual(parseStudyCommand("/studyrest ۵"),{action:"break",value:"5"});
  assert.deepEqual(parseStudyCommand("مادة: الأحياء"),{action:"subject",value:"biology"});
  assert.deepEqual(parseStudyCommand("بدون استراحة"),{action:"break",value:"0"});
  for(const text of ["/quiz", "A · سؤال 1", "/start tq_example", "/start", "/stop", "a".repeat(48),"555","hi"])
    assert.equal(parseStudyCommand(text),null);
});
test("students can set focus, rest, subject, confirm, and inspect a study interval",()=>{
  assert.match(renderStudyReply({state:"study"})!.text,/١٨٠/);
  assert.match(renderStudyReply({state:"break"})!.text,/٠ إلى ٦٠/);
  assert.match(renderStudyReply({state:"subject"})!.text,/المادة/);
  assert.match(renderStudyReply({state:"confirm",subject:"physics",studyMinutes:55,breakMinutes:5})!.text,/الفيزياء.*\nالدراسة: 55/);
  assert.match(renderStudyReply({state:"started",subject:"math",focusEndAt:"2026-12-23T08:55:00Z",breakEndAt:"2026-12-23T09:00:00Z"})!.text,/بدأ سشنك/);
  assert.match(renderStudyReply({state:"rest",elapsedSeconds:3300})!.text,/مو محسوب دراسة/);
  assert.match(renderStudyReply({state:"finished",elapsedSeconds:60})!.text,/انحفظ/);
  assert.match(renderStudyReply({state:"website_active"})!.text,/شغّالة/);
  assert.equal(renderStudyReply({state:"duplicate"}),null);
  assert.match(renderStudyReply({state:"sharing",optIn:false})!.text,/اسمك يبقى خاصاً/);
});
test("only authentic private Telegram message identity is passed to RPC and replies are private",async()=>{
  const calls:unknown[]=[];
  const messages:unknown[]=[];
  const deps={step:async(input:unknown)=>{calls.push(input);return {data:{state:"study"},error:null}},tg:async(method:string,body:unknown)=>{messages.push([method,body]);return {ok:true}}};
  const msg={update_id:44,message:{chat:{id:22,type:"private"},from:{id:22,first_name:"اسمَ\u202e",last_name:"طالب"},text:"/session"}};
  assert.equal(await handleBotStudy(msg,deps),true);
  assert.deepEqual(calls,[{_telegram_id:22,_update_id:44,_display_name:"اسمَ طالب",_action:"open",_value:null}]);
  assert.equal((messages[0] as [string,{chat_id:number}])[1].chat_id,22);
  assert.equal(await handleBotStudy({...msg,message:{...msg.message,chat:{id:-22,type:"group"}}},deps),false);
  assert.equal(await handleBotStudy({...msg,message:{...msg.message,chat:{id:23,type:"private"}}},deps),true);
  assert.equal(await handleBotStudy({...msg,message:{...msg.message,text:"/quiz"}},deps),false);
  assert.equal(calls.length,1);
});
test("duplicate delivery is not sent again; errors handled without raw SQL or name",async()=>{
  const msg={update_id:51,message:{chat:{id:22,type:"private"},from:{id:22},text:"/studystart"}};
  let sent=0;
  const tg=async(_method:string,body:unknown)=>{sent++;assert.ok(!(body as {text:string}).text.includes("secret"));return {ok:true}};
  assert.equal(await handleBotStudy(msg,{tg,step:async()=>({data:{state:"duplicate"},error:null})}),true);
  assert.equal(sent,0);
  assert.equal(await handleBotStudy(msg,{tg,step:async()=>({data:null,error:"secret SQL details"})}),true);
  assert.equal(sent,1);
});

test("main session menu button opens existing study flow; all study keyboards offer Options",()=>{assert.deepEqual(parseStudyCommand("⏱️ سشنات"),{action:"open"}); for(const state of ["study","break","subject","confirm","started","focus","rest","finished","none","sharing","website_active","link_conflict"]){const k=renderStudyReply({state})!.reply_markup as {keyboard:{text:string}[][]};assert.ok(k.keyboard.flat().some(x=>x.text==="⚙️ الخيارات"));}});