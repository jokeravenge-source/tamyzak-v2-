import assert from "node:assert/strict";
import { test } from "node:test";
import { handleWeeklyQuiz, quizAttemptIdentity, formatQuizSnapshot } from "./weekly-quiz.ts";

const PLAYER=405;
const ATTEMPT="30000000-0000-4000-9000-000000000005";
const SLUG="bio_en_ch3_01";
const chat={type:"private",id:PLAYER};
const actor={id:PLAYER,first_name:"إبراهيم\n",last_name:"صفاء\u202e",username:"real_account"};
const start={message:{chat,from:actor,text:"/start tq_"+SLUG}};
const question={state:"question",attempt:ATTEMPT,slug:SLUG,title:"Biology",position:0,total:15,
  limit_seconds:900,stem:"Question",options:["One","Two","Three","Four"]};
const completed={state:"completed",title:"Biology",slug:SLUG,score:15,total:15,elapsed_ms:12345,alias:"Player 4fe7aaaabbcc"};
const lookup={aliasFor:async()=>completed.alias,byPrefix:async()=>[ATTEMPT]};

function mock(result:unknown, failCapture=false, membership="member") {
  const writes:unknown[][]=[], messages:{method:string;body:any}[]=[], steps:unknown[]=[];
  const deps={
    inlineCallbacks:false,attemptLookup:lookup,
    tg:async(method:string,body:unknown)=>{messages.push({method,body});return {ok:true,data:{result:{status:membership}}};},
    step:async(args:unknown)=>{steps.push(args);return {data:result,error:null};},
    captureIdentity:async(...args:[string,number,string|null,string|null])=>{writes.push(args);if(failCapture)throw Error("storage");},
  };
  return {deps,writes,messages,steps};
}
test("trusted actor display name and username are sanitized; forged actors and group messages rejected",()=>{
  assert.deepEqual(quizAttemptIdentity(start,PLAYER),{displayName:"إبراهيم صفاء",username:"real_account"});
  assert.equal(quizAttemptIdentity({message:{...start.message,from:{...actor,id:999}}},PLAYER),null);
  assert.equal(quizAttemptIdentity({message:{...start.message,chat:{...chat,type:"group"}}},PLAYER),null);
  assert.equal(quizAttemptIdentity({message:{...start.message,from:{...actor,is_bot:true}}},PLAYER),null);
  assert.deepEqual(quizAttemptIdentity({message:{...start.message,from:{id:PLAYER,first_name:"x".repeat(220),username:"@bad"}}},PLAYER),
   {displayName:"x".repeat(160),username:null});
  assert.deepEqual(quizAttemptIdentity({message:{...start.message,from:{id:PLAYER}}},PLAYER),{displayName:null,username:null});
});
test("callback identity uses callback actor not message sender",()=>{
  const callback={callback_query:{id:"cb",from:actor,message:{chat,from:{id:999,first_name:"Bot",is_bot:true}},data:"tq:s:"+SLUG}};
  assert.deepEqual(quizAttemptIdentity(callback,PLAYER),{displayName:"إبراهيم صفاء",username:"real_account"});
});
test("confirmed actual start captures identity; question and keyboard keep original quiz contract",async()=>{
  const m=mock(question);
  assert.equal(await handleWeeklyQuiz(start,m.deps),true);
  assert.deepEqual(m.writes,[[ATTEMPT,PLAYER,"إبراهيم صفاء","real_account"]]);
  assert.equal(m.steps.length,1);
  const send=m.messages.find(x=>x.method==="sendMessage")!;
  assert.deepEqual(send.body.reply_markup,formatQuizSnapshot(question,false,"4fe7").reply_markup);
  assert.match(send.body.text,/الترتيب العام يبقى باسم مستعار/);
  assert.doesNotMatch(send.body.text,/إبراهيم|real_account/);
});
test("failed private identity persistence never breaks existing quiz flow",async()=>{
  const m=mock(question,true);
  assert.equal(await handleWeeklyQuiz(start,m.deps),true);
  assert.equal(m.writes.length,1);
  assert.equal(m.messages.filter(x=>x.method==="sendMessage").length,1);
  assert.match(m.messages.find(x=>x.method==="sendMessage")!.body.text,/Question/);
});
test("invalid, not joined, board, and expired attempts never capture identity",async()=>{
  for(const state of ["unavailable","expired","not_closed","stale"]){
    const m=mock({state});
    await handleWeeklyQuiz(start,m.deps);
    assert.deepEqual(m.writes,[]);
  }
  const rejected=mock(question,false,"left");
  await handleWeeklyQuiz(start,rejected.deps);
  assert.equal(rejected.steps.length,0);
  assert.equal(rejected.writes.length,0);
  const board=mock({state:"board",title:"Biology",total:15,rank:1,winners:[{place:1,alias:completed.alias,correct_count:15,elapsed_ms:12345}]});
  await handleWeeklyQuiz({message:{chat,from:actor,text:"/quizboard "+SLUG}},board.deps);
  assert.deepEqual(board.writes,[]);
  assert.match(board.messages.find(x=>x.method==="sendMessage")!.body.text,/Player 4fe7aaaabbcc/);
  assert.doesNotMatch(board.messages.find(x=>x.method==="sendMessage")!.body.text,/إبراهيم|real_account/);
});
test("completion refreshes identity using validated attempt code, without changing score/alias",async()=>{
  const m=mock(completed);
  const keyboard=(formatQuizSnapshot(question,false,"4fe7").reply_markup as any).keyboard;
  const answer={message:{chat,from:{...actor,first_name:"New name",last_name:"",username:"new_account"},text:keyboard[0][0].text}};
  assert.equal(await handleWeeklyQuiz(answer,m.deps),true);
  assert.deepEqual(m.writes,[[ATTEMPT,PLAYER,"New name","new_account"]]);
  assert.equal((m.steps[0] as any)._attempt,ATTEMPT);
  const message=m.messages.find(x=>x.method==="sendMessage")!.body;
  assert.match(message.text,/15 \/ 15/);
  assert.match(message.text,/Player 4fe7aaaabbcc/);
  assert.doesNotMatch(message.text,/new_account|New name/);
});
test("unclaimed update and unknown callback never writes identity",async()=>{
  const m=mock(question);
  assert.equal(await handleWeeklyQuiz({message:{chat,from:actor,text:"/options"}},m.deps),false);
  assert.equal(m.writes.length,0);
});
