import test from "node:test";
import assert from "node:assert/strict";
import { handleSupport, SUPPORT_MENU, SUPPORT_PROMPT } from "./support-menu.ts";

const now=1700000000000;
const chat={id:123,type:"private"};
const from={id:123,username:"student_test",is_bot:false};
const original={chat,from:{id:999,username:"sovforcejoin_bot",is_bot:true},text:SUPPORT_PROMPT,date:now/1000-5};
const message=(text:unknown, extra={})=>({message:{chat,from,text,...extra}});
const reply=(text:unknown,extra={})=>message(text,{reply_to_message:original,...extra});
function harness(owner=456, ok=true){
  const calls:{method:string;body:any}[]=[];
  const d={tg:async(method:string,body:any)=>{calls.push({method,body});return {ok:body.chat_id===owner?ok:true}}, owner:async()=>owner, menu:{keyboard:[[{text:SUPPORT_MENU},{text:"ملخصات"}]]}, now:()=>now};
  return {calls,d};
}
test("explicit support button opens disclosed force-reply without forwarding",async()=>{
  const {calls,d}=harness();
  assert.equal(await handleSupport(message(SUPPORT_MENU),d),true);
  assert.equal(calls.length,1);assert.equal(calls[0].body.chat_id,123);
  assert.equal(calls[0].body.reply_markup.force_reply,true);
  assert.match(calls[0].body.text,/معرّف/);
});
test("valid private reply reaches verified owner with actual username, id, escaped text, and success receipt",async()=>{
  const {calls,d}=harness();
  assert.equal(await handleSupport(reply("ما أگدر أفتح <الملف> & أحتاج مساعدة"),d),true);
  assert.equal(calls.length,2);assert.equal(calls[0].body.chat_id,456);
  assert.match(calls[0].body.text,/@student_test/);assert.match(calls[0].body.text,/123/);
  assert.match(calls[0].body.text,/&lt;الملف&gt; &amp;/);assert.equal(calls[0].body.protect_content,true);
  assert.match(calls[1].body.text,/وصلت مشكلتك/);
});
test("no username still reports ID and Telegram profile link",async()=>{
  const {calls,d}=harness();await handleSupport(reply("مشكلة بالامتحان",{from:{id:123,is_bot:false}}),d);
  assert.match(calls[0].body.text,/ما عنده يوزرنيم/);assert.match(calls[0].body.text,/tg:\/\/user\?id=123/);
});
test("failure or missing owner does not claim delivery",async()=>{
  for(const [owner,ok] of [[456,false],[0,true]] as const){
    const {calls,d}=harness(owner,ok);await handleSupport(reply("ما يشتغل"),d);
    assert.match(calls.at(-1)!.body.text,/تعذّر/);assert.equal(calls.some(c=>/وصلت مشكلتك/.test(c.body.text)),false);
  }
});
test("no forwarding for ordinary text, foreign bot, group, forged chat, command, menu or forwarded message",async()=>{
  const {calls,d}=harness();
  for(const u of [message("مشكلة"),reply("مشكلة",{reply_to_message:{...original,from:{...original.from,username:"other_bot"}}}),reply("مشكلة",{chat:{id:123,type:"group"}}),reply("مشكلة",{chat:{id:321,type:"private"}}),reply("/options"),reply("ملخصات"),reply("مشكلة",{forward_origin:{}})]){
    assert.equal(await handleSupport(u,d),false);
  }assert.equal(calls.length,0);
});
test("old prompt, secrets, cancellation, and long/non-text messages never forward",async()=>{
  for(const u of [reply("مشكلة",{reply_to_message:{...original,date:now/1000-1801}}),reply("a".repeat(48)),reply("/cancel"),reply("ش".repeat(2001)),reply(undefined)]){
    const {calls,d}=harness();assert.equal(await handleSupport(u,d),true);
    assert.equal(calls.length,1);assert.equal(calls[0].body.chat_id,123);
  }
});
