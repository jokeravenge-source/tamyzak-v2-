import assert from "node:assert/strict";
import {test} from "node:test";
import {handleForcedJoin,REQUIRED_CHANNELS} from "./force-join.ts";
const input=(text:string,chat={id:22,type:"private"},from={id:22,is_bot:false})=>({message:{text,chat,from}});
const member={ok:true,data:{result:{status:"member"}}};
const left={ok:true,data:{result:{status:"left"}}};
const unavailable={ok:false,data:null};
function mock(states:unknown[]=[member,member]){
 const requests:any[]=[];const replies:any[]=[];
 const tg=async(method:string,body:unknown)=>{if(method==="getChatMember"){requests.push(body);return states[requests.length-1] as any;}replies.push([method,body]);return {ok:true,data:{}};};
 return {requests,replies,tg};
}
test("both exact channels checked; nonmember denied before menu",async()=>{const d=mock([member,left]);assert.equal(await handleForcedJoin(input("/options"),d.tg),true);assert.deepEqual(d.requests.map(x=>x.chat_id),["@Tamayuzak","@a6th_dhs"]);assert.ok(d.requests.every(x=>x.user_id===22));const reply=d.replies[0][1];assert.match(reply.text,/https:\/\/t.me\/Tamayuzak/);assert.match(reply.text,/https:\/\/t.me\/a6th_dhs/);assert.match(reply.text,/✅ تميّزك/);assert.match(reply.text,/🔔 6th DHS/);assert.equal(reply.reply_markup.keyboard[0][0].text,"✅ تحقّق من الاشتراك");});
test("both members pass protected actions, explicit verify returns full home menu",async()=>{for(const cmd of ["/options","/courses","📚 ملازم","ملازم: الفيزياء","📝 ملخصات","⏱️ سشنات","🏆 تحديات","/start study","/start tq_live","✅ ابدأ الدراسة"]){const d=mock();assert.equal(await handleForcedJoin(input(cmd),d.tg),false);assert.equal(d.requests.length,2);assert.equal(d.replies.length,0);}const v=mock();assert.equal(await handleForcedJoin(input("✅ تحقّق من الاشتراك"),v.tg),true);assert.match(v.replies[0][1].text,/تم التحقق/);assert.equal(v.replies[0][1].reply_markup.keyboard.flat().length,9);});
test("both must be members: verification unavailable fails closed without false nonmember claim",async()=>{const d=mock([member,unavailable]);assert.equal(await handleForcedJoin(input("/verify"),d.tg),true);assert.match(d.replies[0][1].text,/تعذّر التأكد/);assert.match(d.replies[0][1].text,/⏳ 6th DHS/);});
test("active study status/finish, privacy and existing quiz answers do not depend on membership",async()=>{for(const cmd of ["/studystatus","⏹ إنهاء السشن","/studyfinish","🔏 خصوصية التقرير","/studyshare no","/stop","/offers","a".repeat(48),"A | Q1 | Round 15356"]){const d=mock([left,left]);assert.equal(await handleForcedJoin(input(cmd),d.tg),false,cmd);assert.equal(d.requests.length,0,cmd);}});
test("private identity required and callback entry is gated without committing answer",async()=>{for(const msg of [input("/options",{id:22,type:"group"}),input("/options",{id:23,type:"private"}),input("/options",{id:22,type:"private"},{id:22,is_bot:true})]){const d=mock();assert.equal(await handleForcedJoin(msg,d.tg),false);assert.equal(d.requests.length,0);}const d=mock([left,left]);const cb={callback_query:{id:"cb1",from:{id:22},message:{chat:{id:22,type:"private"}},data:"tq:s:live_round"}};assert.equal(await handleForcedJoin(cb,d.tg),true);assert.equal(d.replies[0][0],"answerCallbackQuery");const a=mock([left,left]);assert.equal(await handleForcedJoin({...cb,callback_query:{...cb.callback_query,data:"tq:a:12345678-1234-4567-8123-123456789abc:1:0"}},a.tg),false);assert.equal(a.requests.length,0);});
test("admin routing and unrelated callback checks remain scoped",async()=>{for(const cmd of ["/quizclose bio_en_ch3_01 confirm","/quizbuttons"]){const d=mock();assert.equal(await handleForcedJoin(input(cmd),d.tg),false);assert.equal(d.requests.length,0);}});

test("course exam callbacks must pass membership check",async()=>{const d=mock([member,left]);const cb={callback_query:{id:"ce",from:{id:22},message:{chat:{id:22,type:"private"}},data:"ce:a:p:11111111-1111-4111-8111-111111111111"}};assert.equal(await handleForcedJoin(cb,d.tg),true);assert.equal(d.requests.length,2);assert.equal(d.replies[0][0],"answerCallbackQuery");const v=mock();assert.equal(await handleForcedJoin(cb,v.tg),false);assert.equal(v.requests.length,2);});

test("weekly planner callbacks retain the membership gate without touching other callbacks",async()=>{
  const cb={callback_query:{id:"wp",from:{id:22,is_bot:false},message:{chat:{id:22,type:"private"}},data:"wp:home"}};
  const missing=mock([member,left]);
  assert.equal(await handleForcedJoin(cb,missing.tg),true);
  assert.equal(missing.requests.length,2);
  assert.equal(missing.replies[0][0],"answerCallbackQuery");
  const verified=mock();
  assert.equal(await handleForcedJoin(cb,verified.tg),false);
  assert.equal(verified.requests.length,2);
  const unrelated=mock();
  assert.equal(await handleForcedJoin({...cb,callback_query:{...cb.callback_query,data:"other:home"}},unrelated.tg),false);
  assert.equal(unrelated.requests.length,0);
});
