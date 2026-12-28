import assert from "node:assert/strict";
import test from "node:test";
import {themeSelection,withBotTheme,BOT_ANIMATION_TIMEOUT_MS,type ThemeKey} from "./bot-theme.ts";
const keys=["home","sessions","challenges","booklets","summaries","courses","mcq","archives","support"] as const;
const assets=Object.fromEntries(keys.map(key=>[key,btoa("fake")])) as Record<ThemeKey,string>;
const msg=(text:string,id=321)=>({message:{chat:{type:"private",id},from:{id,is_bot:false},text}});
const buttons=["/options","⏱️ سشنات","🏆 تحديات","📚 ملازم","📝 ملخصات","📝 امتحانات الدورات","❓ MCQ","📑 النماذج الوزارية وحلول الكنترول","💬 الدعم الفني"];
test("all nine explicit section entrances map to their own artwork",()=>{
 for(let i=0;i<buttons.length;i++)assert.equal(themeSelection(msg(buttons[i]))?.key,keys[i]);
});
test("messages, group prompts, forwarded messages and question taps don't animate",()=>{
 assert.equal(themeSelection(msg("مشكلة بالحساب")),null);
 assert.equal(themeSelection({callback_query:{data:"mp:answer"}}),null);
 assert.equal(themeSelection({message:{...msg("/options").message,chat:{type:"group",id:321}}}),null);
 assert.equal(themeSelection({message:{...msg("/options").message,forward_origin:{}}}),null);
});
test("one animation before original exact ForceReply; no additional animation for a second body",async()=>{
 const calls:{method:string;body:unknown}[]=[];
 const raw=async(method:string,body:unknown)=>{calls.push({method,body});return {ok:true,data:null};};
 const route=withBotTheme(raw,msg("💬 الدعم الفني",555),assets);
 const body={chat_id:555,text:"exact support prompt",reply_markup:{force_reply:true}};
 await route("sendMessage",body);await route("sendMessage",body);
 assert.deepEqual(calls.map(c=>c.method),["sendAnimation","sendMessage","sendMessage"]);
 assert.equal(calls[1].body,body);assert.equal(calls[2].body,body);
 const f=calls[0].body as FormData;assert.equal(f.get("chat_id"),"555");
 assert.equal((f.get("animation") as File).type,"video/mp4");
});
test("failure never suppresses the original service, gate and other recipient never get art",async()=>{
 const calls:string[]=[];
 const raw=async(method:string,body:unknown)=>{calls.push(method);if(method==="sendAnimation")throw Error("failed");return {ok:true,data:null};};
 await withBotTheme(raw,msg("/options",777),assets)("sendMessage",{chat_id:777,text:"options"});
 assert.deepEqual(calls,["sendAnimation","sendMessage"]);calls.length=0;
 await withBotTheme(raw,msg("/options",778),assets)("sendMessage",{chat_id:778,text:"🔒 الاشتراك مطلوب"});
 await withBotTheme(raw,msg("/options",778),assets)("sendMessage",{chat_id:7,text:"not the student"});
 assert.deepEqual(calls,["sendMessage","sendMessage"]);
});
test("successful file ID is cached and used for next student, repeated tap is throttled",async()=>{
 const calls:{method:string;body:unknown}[]=[];
 const raw=async(method:string,body:unknown)=>{calls.push({method,body});return {ok:true,data:{result:{animation:{file_id:"file-mcq"}}}};};
 const body={chat_id:987,text:"MCQ"};
 await withBotTheme(raw,msg("❓ MCQ",987),assets,()=>1000)("sendMessage",body);
 await withBotTheme(raw,msg("❓ MCQ",987),assets,()=>2000)("sendMessage",body);
 await withBotTheme(raw,msg("❓ MCQ",988),assets,()=>2000)("sendMessage",{...body,chat_id:988});
 assert.deepEqual(calls.map(c=>c.method),["sendAnimation","sendMessage","sendMessage","sendAnimation","sendMessage"]);
 assert.deepEqual(calls[3].body,{chat_id:988,animation:"file-mcq",disable_notification:true});
});

test("a stalled media request is cancelled before the unchanged actionable prompt",async()=>{
 const {callTelegramGateway}=await import("../_shared/telegram-gateway.ts");
 const originalFetch=globalThis.fetch;
 const denoDescriptor=Object.getOwnPropertyDescriptor(globalThis,"Deno");
 const calls:string[]=[];
 let aborted=false;
 let deadlineTime=0;
 let deliveredBody:unknown;
 Object.defineProperty(globalThis,"Deno",{configurable:true,value:{env:{get:()=>"synthetic-test-key"}}});
 globalThis.fetch=async(url,init)=>{
  const method=String(url).split("/").at(-1)!;
  calls.push(method);
  if(method==="sendAnimation"){
   await new Promise<void>((resolve,reject)=>{
    const guard=setTimeout(()=>reject(Error("mock timeout failed to abort")),BOT_ANIMATION_TIMEOUT_MS+1500);
    init?.signal?.addEventListener("abort",()=>{clearTimeout(guard);aborted=true;reject(Error("aborted"));},{once:true});
   });
  }
  deadlineTime=Date.now();
  deliveredBody=typeof init?.body==="string"?JSON.parse(init.body):null;
  return Response.json({ok:true,result:{}});
 };
 try{
  const raw=(method:string,body:unknown)=>callTelegramGateway(method,body,method==="sendAnimation"?BOT_ANIMATION_TIMEOUT_MS:undefined);
  const expected={chat_id:888,text:"original prompt",reply_markup:{force_reply:true}};
  const start=Date.now();
  const result=await withBotTheme(raw,msg("💬 الدعم الفني",888),assets)("sendMessage",expected);
  assert.equal(result.ok,true);assert.equal(aborted,true);
  assert.deepEqual(calls,["sendAnimation","sendMessage"]);assert.deepEqual(deliveredBody,expected);
  assert.ok(deadlineTime-start>=BOT_ANIMATION_TIMEOUT_MS-50);
  assert.ok(deadlineTime-start<BOT_ANIMATION_TIMEOUT_MS+1000,"menu delayed beyond cosmetic budget");
 }finally{
  globalThis.fetch=originalFetch;
  if(denoDescriptor)Object.defineProperty(globalThis,"Deno",denoDescriptor);
  else Reflect.deleteProperty(globalThis,"Deno");
 }
});
