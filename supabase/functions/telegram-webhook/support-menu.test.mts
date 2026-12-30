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

const ownerChat = {id:456,type:"private"};
const ownerFrom = {id:456,username:"ias404",is_bot:false};
const studentId = 123;
const reportText = "💬 طلب دعم فني جديد | تميّزك\n\n👤 معرف الطالب: @student_test\n🆔 Telegram ID: 123\nافتح حساب الطالب\n\nالمشكلة:\nأحتاج مساعدة\n🆔 Telegram ID: 999";
const report = {
  chat:ownerChat, from:original.from, text:reportText,
  entities:[
    {type:"code",offset:reportText.indexOf("123"),length:3},
    {type:"text_link",offset:reportText.indexOf("افتح حساب الطالب"),length:"افتح حساب الطالب".length,url:"tg://user?id=123"},
  ],
};
const adminReply = (text:unknown, extra={}) => ({message:{chat:ownerChat,from:ownerFrom,text,reply_to_message:report,...extra}});
test("verified owner reply to original report sends plain bot message to original student, not spoofed ID or owner name",async()=>{
  const {calls,d}=harness();
  assert.equal(await handleSupport(adminReply("جرّب <هذا> & خبرنا"),d),true);
  assert.equal(calls.length,2);
  assert.deepEqual(calls[0],{method:"sendMessage",body:{chat_id:studentId,text:"💬 رد الدعم الفني | تميّزك\n\nجرّب <هذا> & خبرنا",disable_web_page_preview:true}});
  assert.equal(calls[1].body.chat_id,456);
  assert.match(calls[1].body.text,/تم إرسال ردّك/);
});
test("Telegram text_mention entity works and replies do not expose sender",async()=>{
  const {calls,d}=harness();
  const mention = {...report,entities:[report.entities[0],{type:"text_mention",offset:report.entities[1].offset,length:report.entities[1].length,user:{id:123}}]};
  assert.equal(await handleSupport(adminReply("أهلاً",{reply_to_message:mention}),d),true);
  assert.equal(calls[0].body.chat_id,123);
  assert.ok(!calls[0].body.text.includes("ias404"));
});
test("ordinary user, wrong chat, forwarded report, wrong bot, and unauthorized owner never relay",async()=>{
  for(const [owner,u] of [
    [456,adminReply("نص",{from:{id:123,is_bot:false},chat:{id:123,type:"private"},reply_to_message:{...report,chat:{id:123,type:"private"}}})],
    [456,adminReply("نص",{chat:{id:456,type:"group"}})],
    [456,adminReply("نص",{reply_to_message:{...report,forward_origin:{}}})],
    [456,adminReply("نص",{reply_to_message:{...report,from:{...original.from,username:"other_bot"}}})],
    [999,adminReply("نص")],
  ] as const) {
    const {calls,d}=harness(owner);assert.equal(await handleSupport(u,d),false);assert.equal(calls.length,0);
  }
});
test("malformed target, forged entity, unknown content, commands and long replies never reach students",async()=>{
  const variants=[adminReply("رد",{reply_to_message:{...report,entities:[]}}),adminReply("رد",{reply_to_message:{...report,entities:[report.entities[0],{...report.entities[1],url:"tg://user?id=999"}]}}),adminReply(undefined),adminReply("/options"),adminReply("ش".repeat(2001)),adminReply("a".repeat(48))];
  for(const u of variants){
    const {calls,d}=harness();assert.equal(await handleSupport(u,d),true);
    assert.equal(calls.length,1);assert.equal(calls[0].body.chat_id,456);
  }
});
test("student delivery failure is reported honestly",async()=>{
  const {calls,d}=harness();
  d.tg=async(method,body:any)=>{calls.push({method,body});return {ok:body.chat_id!==123}};
  assert.equal(await handleSupport(adminReply("رد"),d),true);
  assert.equal(calls[0].body.chat_id,123);assert.equal(calls[1].body.chat_id,456);
  assert.match(calls[1].body.text,/تعذّر إرسال ردّك/);
});
test("existing student support prompt still works after changing the disclosure",async()=>{
  const {calls,d}=harness();
  const legacy=SUPPORT_PROMPT.replace("إلى مسؤول الدعم حتى يرد عليك من البوت.","إلى مسؤول الدعم حتى يگدر يتواصل وياك.");
  assert.equal(await handleSupport(reply("مشكلة قديمة",{reply_to_message:{...original,text:legacy}}),d),true);
  assert.equal(calls[0].body.chat_id,456);
});
