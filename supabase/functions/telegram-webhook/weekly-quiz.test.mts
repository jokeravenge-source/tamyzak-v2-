import assert from "node:assert/strict";
import { test } from "node:test";
import { formatQuizSnapshot, handleWeeklyQuiz, quizAction, quizMembership, quizTester, validQuizBind, quizBindRequest, chooseAttemptCode, ownerCloseAction } from "./weekly-quiz.ts";

const UID = 123;
const sampleId = "30000000-0000-4000-9000-000000000001";
const slug = "bio_en_ch3_01";
const user = { id: UID };
const chat = { type: "private", id: UID };
const question = {state:"question",attempt:sampleId,slug,title:"Biology | Chapter 3 (English)",
  position:0,total:15,limit_seconds:900,stem:"Choose one.", options:["One","Two","Three","Option ".repeat(40)]};
const request = {message:{chat,from:user,text:"/start tq_" + slug}};
const lookup = { aliasFor:async()=> "Player 4fe7aaaabbcc", byPrefix:async()=>[sampleId] };

test("quiz commands stay distinct from normal linkage and only operate in own private chat", () => {
  assert.equal(quizAction({message:{chat,from:user,text:"/start"}}), null);
  assert.equal(quizAction({message:{chat,from:user,text:"a".repeat(48)}}), null);
  assert.equal(quizAction({message:{chat:{type:"group",id:UID},from:user,text:"/quiz"}}), null);
  assert.equal(quizAction({message:{chat,from:{id:456},text:"/quiz"}}), null);
  assert.equal(quizAction(request)?.slug, slug);
  assert.equal(quizAction({message:{chat,from:user,text:"/quizboard "+slug}})?.mode,"board");
  assert.equal(quizAction({callback_query:{id:"x",from:user,data:"other",message:{chat}}}), null);
});
test("membership distinguishes rejection from a failing API", () => {
  assert.equal(quizMembership({ok:true,data:{result:{status:"member"}}}),"member");
  assert.equal(quizMembership({ok:true,data:{result:{status:"restricted",is_member:true}}}),"member");
  assert.equal(quizMembership({ok:true,data:{result:{status:"left"}}}),"not_member");
  assert.equal(quizMembership({ok:false,data:{result:{status:"member"}}}),"unavailable");
});
test("join CTA never starts an attempt until membership is confirmed", async () => {
  const calls: {method:string;body:any}[]=[];
  let started=false;
  await handleWeeklyQuiz(request,{
    tg:async(method,body)=>{calls.push({method,body});return {ok:true,data:{result:{status:"left"}}};},
    step:async()=>{started=true;return {data:question,error:null};},
  });
  assert.equal(started,false);
  assert.equal(calls[0].body.chat_id,"@Tamayuzak");
  assert.equal(calls[1].body.reply_markup.keyboard[0][0].text,"تحقّق وابدأ · "+slug);
  assert.match(calls[1].body.text,/https:\/\/t\.me\/Tamayuzak/);
  assert.match(calls[1].body.text,/\/quiz bio_en_ch3_01/);
});
test("renders full bank choices, avoids revealing answers, and keeps Telegram callbacks under 64 bytes", async () => {
  const f=formatQuizSnapshot({...question,correct:3});
  assert.match(f.text,/D\. Option Option/);
  assert.equal(f.text.includes("correct"),false);
  assert.ok(f.text.length<4096);
  const markup=f.reply_markup as {inline_keyboard: {text:string;callback_data:string}[][]};
  assert.equal(markup.inline_keyboard[0].length,4);
  for (const key of markup.inline_keyboard[0]) assert.ok(Buffer.byteLength(key.callback_data,"utf8")<=64);
  assert.deepEqual(quizAction({callback_query:{id:"x",from:user,data:markup.inline_keyboard[0][2].callback_data,
    message:{chat,message_id:50}}}),{chat:UID,player:UID,mode:"answer",attempt:sampleId,position:0,choice:2,
      callback:"x",originalMessage:50});
});
test("verified participant starts with server-owned player ID", async () => {
  const methods:string[]=[];
  const handled=await handleWeeklyQuiz(request,{
    tg:async(method)=>{methods.push(method);return {ok:true,data:{result:{status:"member"}}};},
    attemptLookup:lookup,
    step:async(args)=>{assert.equal(args._player,UID);assert.equal(args._slug,slug);return {data:question,error:null};},
  });
  assert.equal(handled,true);
  assert.deepEqual(methods,["getChatMember","sendMessage"]);
});
test("answer acknowledges callback, sends only choice and position to locked RPC, and updates existing message", async () => {
  const methods:string[]=[];
  await handleWeeklyQuiz({callback_query:{id:"y",from:user,data:"tq:a:"+sampleId+":0:3",message:{chat,message_id:70}}},{
    tg:async(method,body)=>{methods.push(method);if(method==="editMessageText")assert.equal((body as any).message_id,70);
      return {ok:true,data:null};},
    step:async(args)=>{assert.deepEqual(args,{_player:UID,_mode:"answer",_slug:null,_attempt:sampleId,_position:0,_choice:3,_allow_test:false});return {data:{...question,position:1},error:null};},
  });
  assert.deepEqual(methods,["answerCallbackQuery","editMessageText"]);
});
test("renders server rank, elapsed and public alias only", () => {
  const f=formatQuizSnapshot({state:"board",title:question.title,total:15,rank:12,winners:[
    {place:1,alias:"Player a12345678901",correct_count:15,elapsed_ms:31234},{place:1,alias:"Player b12345678901",correct_count:15,elapsed_ms:31234},
  ]});
  assert.match(f.text,/1\. Player a12345678901 · 15 \/ 15 · 0:31\.234/);
  assert.match(f.text,/1\. Player b12345678901/);
  assert.match(f.text,/مركزك: 12/);
});

test("private pilot privilege derives only from the signed update's permanent numeric ID", async () => {
  assert.equal(quizTester(UID, "123"), true);
  assert.equal(quizTester(UID, "124"), false);
  assert.equal(quizTester(UID, "ias404"), false);
  assert.equal(quizTester(UID, undefined), false);
  assert.equal(quizTester(UID, "0123"), false);
  for (const [settings,allowed] of [["123",true],["456",false],[undefined,false]] as const) {
    await handleWeeklyQuiz({message:{chat,from:user,text:"/start tq_bio_en_ch3_01_test"}},{
      testerTelegramId:settings,
      tg:async()=>({ok:true,data:{result:{status:"member"}}}),
      step:async(args)=>{assert.equal(args._allow_test,allowed);assert.equal(args._slug,"bio_en_ch3_01_test");return {data:{state:"unavailable"},error:null};},
    });
  }
});

test("owner handshake requires both private signed sender username and exact opaque capability", async () => {
  const sample = "fictional_quiz_test_secret_000000000";
  const req={message:{chat,from:{id:UID,username:"ias404"},text:"/start tqbind_"+sample}};
  assert.equal(validQuizBind(quizBindRequest(req),"ias404",sample),true);
  assert.equal(validQuizBind(quizBindRequest(req),"alternate",sample),false);
  assert.equal(validQuizBind(quizBindRequest(req),"ias404",sample.slice(0,-1)+"1"),false);
  assert.equal(quizBindRequest({message:{...req.message,chat:{id:UID,type:"supergroup"}}}),null);
  assert.equal(quizBindRequest({message:{...req.message,chat:{id:UID+1,type:"private"}}}),null);
  let calls=0;
  for (const [configuredId,expectedCalls] of [[undefined,1],["456",0]] as const) {
    calls=0;
    await handleWeeklyQuiz(req,{
      testerTelegramId:configuredId,testerBindCode:sample,testerBindUsername:"ias404",
      tg:async(method,body)=>{assert.equal(method,"sendMessage");assert.equal((body as any).chat_id,UID);return {ok:true,data:null};},
      bindTester:async(id)=>{assert.equal(id,UID);calls++;return {data:true,error:null};},
      step:async()=>{throw Error("Binding must not create a contest attempt");},
    });
    assert.equal(calls,expectedCalls);
  }
});

test("native answer keyboard taps arrive as ordinary messages and pin attempt, position and choice", async () => {
  const f = formatQuizSnapshot({...question,position:14},false,"4fe7");
  const keys = (f.reply_markup as {keyboard:{text:string}[][]}).keyboard;
  assert.equal(keys.length,2);
  assert.equal(keys.flat().length,4);
  assert.equal(keys[1][0].text,"C | Q15 | Round 20455");
  assert.equal(JSON.stringify(keys).includes(sampleId),false);
  const tap = {message:{chat,from:user,text:keys[1][0].text}};
  assert.deepEqual(quizAction(tap),{chat:UID,player:UID,mode:"answer",attemptCode:"4fe7",position:14,choice:2});
  assert.equal(quizAction({message:{...tap.message,text:"C"}}),null);
  assert.equal(quizAction({message:{...tap.message,chat:{type:"channel",id:UID}}}),null);
  assert.equal(quizAction({message:{...tap.message,text:keys[1][0].text.replace(/.$/,"_")}}),null);
  const methods:string[]=[];
  await handleWeeklyQuiz(tap,{
    attemptLookup:lookup,
    tg:async(method,body)=>{methods.push(method);assert.deepEqual((body as any).reply_markup,{remove_keyboard:true});
      return {ok:true,data:null};},
    step:async(args)=>{assert.equal(args._attempt,sampleId);assert.equal(args._position,14);assert.equal(args._choice,2);
      return {data:{state:"completed",title:question.title,slug,total:15,score:13,elapsed_ms:52010,alias:"Player anon"},error:null};},
  });
  assert.deepEqual(methods,["sendMessage"]);
});
test("verify key carries original private-test slug; text resume and optional inline mode still work", async () => {
  const privateSlug="bio_en_ch3_01_test";
  const verify={message:{chat,from:user,text:"تحقّق وابدأ · "+privateSlug}};
  assert.equal(quizAction(verify)?.slug,privateSlug);
  assert.equal(quizAction({message:{chat,from:user,text:"/quiz "+privateSlug}})?.slug,privateSlug);
  const calls:{method:string;body:any}[]=[];
  await handleWeeklyQuiz(verify,{
    inlineCallbacks:true,
    tg:async (method,body)=>{calls.push({method,body});return {ok:true,data:{result:{status:"left"}}};},
    step:async()=>{throw Error("No attempt before membership");},
  });
  assert.equal(calls[1].body.reply_markup.inline_keyboard[0][0].url,"https://t.me/Tamayuzak");
  assert.equal(calls[1].body.reply_markup.inline_keyboard[1][0].callback_data,"tq:s:"+privateSlug);
});

test("short collision extends deterministically while a formerly valid ambiguous label never reaches scoring", async () => {
  const previous = "40000000-0000-4000-9000-000000000002";
  const implementation = {
    aliasFor: async (player:number,id:string) => {assert.equal(player,UID);assert.equal(id,sampleId);return "Player 4fe7aaaabbcc";},
    byPrefix: async (player:number,code:string)=>{assert.equal(player,UID);return code==="4fe7"?[previous,sampleId]:[sampleId];},
  };
  assert.equal(await chooseAttemptCode(implementation,UID,sampleId),"4fe7a");
  assert.equal(await chooseAttemptCode({...implementation,byPrefix:async()=>[previous,sampleId]},UID,sampleId),undefined);
  const ambiguous={message:{chat,from:user,text:"A · سؤال 1 · 4fe7"}};
  let handled=false;
  await handleWeeklyQuiz(ambiguous,{
    attemptLookup:implementation,
    tg:async(method,body)=>{assert.equal(method,"sendMessage");assert.match((body as any).text,/قديم/);handled=true;return {ok:true,data:null};},
    step:async()=>{throw Error("Ambiguous stale button cannot score");},
  });
  assert.equal(handled,true);
});
test("old private-test button version remains accepted and resumes with a short label", async () => {
  const oldVersion=Buffer.from(sampleId.replace(/-/g,""),"hex").toString("base64url");
  const legacy={message:{chat,from:user,text:"A1·"+oldVersion}};
  const seen:string[]=[];
  await handleWeeklyQuiz(legacy,{
    attemptLookup:lookup,
    tg:async(_method,body)=>{seen.push((body as any).reply_markup.keyboard[0][0].text);return {ok:true,data:null};},
    step:async(args)=>{assert.equal(args._attempt,sampleId);assert.equal(args._position,0);return {data:{...question,position:1},error:null};},
  });
  assert.deepEqual(seen,["A | Q2 | Round 20455"]);
});
test("private owner command requires concrete confirmation and immutable account authorization",async()=>{
  const call=(line:string,from=user)=>({message:{chat,from,text:line}});
  assert.equal(ownerCloseAction(call("/quizclose "+slug))?.confirmed,false);
  assert.equal(ownerCloseAction(call("/quizclose "+slug+" confirm"))?.confirmed,true);
  assert.equal(ownerCloseAction({message:{chat:{type:"group",id:UID},from:user,text:"/quizclose "+slug+" confirm"}}),null);
  const messages:string[]=[];let closes=0;
  const deps={
    tg:async(_method:string,body:unknown)=>{messages.push((body as any).text);return {ok:true,data:null};},
    step:async()=>{throw Error("Quiz close is not a player step");},
    verifiedOwner:async(player:number)=>player===UID,
    closePublicRound:async(name:string)=>{assert.equal(name,slug);closes++;return closes===1;},
  };
  await handleWeeklyQuiz(call("/quizclose "+slug+" confirm"),{...deps,testerTelegramId:"456"});
  assert.equal(closes,0);
  await handleWeeklyQuiz(call("/quizclose "+slug),deps);
  assert.match(messages.at(-1)??"",/confirm/);
  assert.equal(closes,0);
  await handleWeeklyQuiz(call("/quizclose "+slug+" confirm"),deps);
  assert.match(messages.at(-1)??"",/سُدّت/);
  assert.equal(closes,1);
  await handleWeeklyQuiz(call("/quizclose "+slug+" confirm"),deps);
  assert.match(messages.at(-1)??"",/ما تغيّر/);
});

 test("decimal round labels preserve leading zeros, distinguish collisions, and reject invalid values", () => {
  for (const code of ["000a","4fe7","4fe7a","abcdef123456"]) {
    const f=formatQuizSnapshot({...question,position:0},false,code);
    const text=(f.reply_markup as {keyboard:{text:string}[][]}).keyboard[0][0].text;
    assert.match(text,/^A \| Q1 \| Round [0-9]+$/);
    assert.equal(quizAction({message:{chat,from:user,text}})?.attemptCode,code);
  }
  assert.equal(quizAction({message:{chat,from:user,text:"A | Q1 | Round 99999"}}),null);
  assert.equal(quizAction({message:{chat,from:user,text:"A · سؤال 1 · 4fe7"}})?.attemptCode,"4fe7");
});

test("owner can test a hidden callback ID without changing quizzes; other accounts cannot",async()=>{
  const calls:{method:string;body:any}[]=[];
  const deps={verifiedOwner:async (player:number)=>player===UID,tg:async (method:string, body:any)=>{calls.push({method,body});return {ok:true,data:null};},
    step:async()=>{throw Error("Probe cannot score")}};
  assert.equal(await handleWeeklyQuiz({message:{chat,from:user,text:"/quizbuttons"}},deps),true);
  assert.deepEqual(calls[0].body.reply_markup.inline_keyboard[0][0],{text:"اختبر الزر A",callback_data:"tq:probe"});
  calls.length=0;
  assert.equal(await handleWeeklyQuiz({callback_query:{id:"probe",from:user,message:{chat},data:"tq:probe"}},deps),true);
  assert.equal(calls[0].method,"answerCallbackQuery");
  assert.match(calls[1].body.text,/وصل ضغط الزر/);
  calls.length=0;
  assert.equal(await handleWeeklyQuiz({message:{chat:{id:UID+1,type:"private"},from:{id:UID+1},text:"/quizbuttons"}},deps),true);
  assert.equal(calls.length,0);
});
