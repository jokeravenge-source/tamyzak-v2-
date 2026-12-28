import {test} from "node:test";
import assert from "node:assert/strict";
import {groups,pick,fingerprint,encodeCursor,decodeCursor,handleMcqPractice,isMcqAnswer,isMcqCallback,mcqAction,type BankRow} from "../supabase/functions/telegram-webhook/mcq-practice.ts";
const sample=(i:number,subject="biology",language="en",chapter=3):BankRow=>({id:"12345678-1234-4234-8234-"+String(i).padStart(12,"0"),subject,language,chapter,chapter_title:"Reproduction",question:"Question "+i,choices:["right "+i,"wrong1 "+i,"wrong2 "+i,"wrong3 "+i],answer_index:0});
const source=Array.from({length:20},(_,i)=>sample(i));
const secret="test-secret";
const id=4211,msg=23;
test("catalogue: exact chapter, curriculum, malformed and duplicate questions rejected",()=>{
 const invalid=[{...sample(24),choices:["same","same","a","b"]},{...sample(25),answer_index:9},{...sample(26),question:"Question 0"}];
 const all=[...source,...invalid,...Array.from({length:14},(_,i)=>sample(30+i,"physics","ar",3)),...Array.from({length:16},(_,i)=>sample(50+i,"biology","ar",4))];
 const g=groups(all);
 assert.equal(g.length,2);
 assert.equal(g.find(x=>x.language==="en")?.questions.length,20);
 assert.equal(groups(all,{subject:"biology",language:"en",chapter:4}).length,0);
});
test("deterministic shuffle, exact answer mapping, fingerprint changes",async()=>{
 const g=groups(source)[0],seed=new Uint8Array([1,2,3,4]),q=await pick(g,seed);
 assert.equal(q.length,15);assert.equal(new Set(q.map(x=>x.question)).size,15);
 assert.deepEqual(q,await pick(g,seed));
 for(const x of q)assert(x.choices[x.correct].startsWith("right "));
 const change=source.map((r,i)=>i===0?{...r,question:r.question+" updated"}:r);
 assert.notDeepEqual(await fingerprint(g),await fingerprint(groups(change)[0]));
});
test("encrypted callback <=64 bytes, account/message bound and tamper proof",async()=>{
 const c={s:4,l:1,chapter:3,seed:new Uint8Array([1,2,3,4]),fingerprint:await fingerprint(groups(source)[0]),position:9,score:7,choice:3};
 const token=await encodeCursor(c,secret,id,msg);
 assert.equal(Buffer.byteLength(token),63);assert(isMcqAnswer(token));
 assert.deepEqual(await decodeCursor(token,secret,id,msg),c);
 assert.equal(await decodeCursor(token,secret,id+1,msg),null);
 assert.equal(await decodeCursor(token,secret,id,msg+1),null);
 assert.equal(await decodeCursor(token,"wrong",id,msg),null);
 assert.equal(await decodeCursor(token.slice(0,-4)+"AAAA",secret,id,msg),null);
});
test("private routing only and no competition collision",()=>{
 const cb=(data:string,user=id)=>({callback_query:{id:"cb",data,from:{id:user},message:{message_id:msg,chat:{type:"private",id}}}});
 assert(mcqAction(cb("mp:home")));assert(!mcqAction(cb("mp:home",id+1)));
 assert(!mcqAction(cb("ce:home")));assert(!mcqAction(cb("tq:a:foo")));
 assert(!mcqAction({message:{chat:{type:"group",id},from:{id},text:"/mcq"}}));
 assert(isMcqCallback("mp:home"));
});
test("full 15-answer mock Telegram flow with exact result and no interim keys",async()=>{
 let view:any;let edits=0;let sends=0;let answers=0;
 const d={secret,load:async()=>source,tg:async(method:string,body:any)=>{
  if(method==="sendMessage"){view=body;sends++;}
  if(method==="editMessageText"){view=body;edits++;}
  if(method==="answerCallbackQuery")answers++;
  return {ok:true};
 }};
 assert(await handleMcqPractice({message:{chat:{type:"private",id},from:{id},text:"/mcq"}},d));
 assert.equal(sends,1);
 let c=0;const press=async(data:string,text=view.text)=>handleMcqPractice({callback_query:{id:String(++c),data,from:{id},message:{message_id:msg,chat:{type:"private",id},text}}},d);
 await press(view.reply_markup.inline_keyboard[0][0].callback_data); // subject
 await press(view.reply_markup.inline_keyboard[0][0].callback_data); // language
 await press(view.reply_markup.inline_keyboard[0][0].callback_data); // chapter
 let old:string|undefined;
 for(let i=0;i<15;i++){
  const text=view.text;assert(text.startsWith("📝 MCQ | سؤال "+(i+1)+" / 15"));
  const right=/^([A-D])\) right /m.exec(text)![1];
  const options=view.reply_markup.inline_keyboard.flat().filter((x:any)=>isMcqAnswer(x.callback_data));
  assert.deepEqual(options.map((x:any)=>x.text),["A","B","C","D"]);
  if(i===0)old=options[0].callback_data;
  if(i===1){const before=edits;await press(old!);assert.equal(edits,before);}
  await press(options.find((x:any)=>x.text===(i<11?right:options.find((x:any)=>x.text!==right).text)).callback_data);
 }
 assert.match(view.text,/الصحيح: 11 \/ 15/);assert.match(view.text,/الخطأ: 4/);assert.match(view.text,/73%/);
 assert.equal(sends,1);assert.equal(answers,19);
});
test("changed bank invalidates quiz, no wrong grading",async()=>{
 let view:any;let current=source;
 const d={secret,load:async()=>current,tg:async(m:string,x:any)=>{if(m!=="answerCallbackQuery")view=x;return {ok:true}}};
 const cb=async(data:string,text="")=>handleMcqPractice({callback_query:{id:"cb",data,from:{id},message:{message_id:msg,chat:{type:"private",id},text}}},d);
 await cb("mp:start:biology:en:3");
 const token=view.reply_markup.inline_keyboard[0][0].callback_data,t=view.text;
 current=source.slice(1);await cb(token,t);
 assert.match(view.text,/تحدّث بنك الأسئلة/);
});
