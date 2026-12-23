import test from "node:test";
import assert from "node:assert/strict";
import {dailyQuizStage, runDailyQuiz, verifiedPollVotes} from "./daily-telegram-quiz.ts";
const day="2026-12-23", channel="-1001234567890";
const options=[{key:"biology",label:"الأحياء"},{key:"physics",label:"الفيزياء"}];
const when=(time:string)=>Date.parse(day+"T"+time+":00+03:00");
const poll=(votes:number[])=>({id:"abc",is_closed:true,is_anonymous:true,type:"regular",allows_multiple_answers:false,
  total_voter_count:votes.reduce((a,b)=>a+b,0),options:options.map((x,i)=>({text:x.label,voter_count:votes[i]}))});
const pollMessage={message_id:41,chat:{id:Number(channel)},poll:{...poll([0,0]),is_closed:false}};
function mock(overrides:any={}) {
  const calls:any[]=[];
  const data=overrides.data??{};
  const deps={
    validateChannel:async()=>{calls.push("verify");return overrides.channel===undefined?channel:overrides.channel},
    rpc:async(name:string,args:any)=>{
      calls.push([name,args]);
      if(name in data)return data[name];
      if(name.endsWith("needs_work")||name.includes("record_"))return true;
      if(name.endsWith("claim_poll"))return options;
      if(name.endsWith("claim_close"))return {channel_id:channel,poll_message_id:41,poll_id:"abc",options};
      if(name.endsWith("claim_announcement"))return {channel_id:channel,kind:"round",label:"الأحياء",slug:"dhs_20261223",voters:4,tie_count:1,duration_minutes:120};
      throw Error("unexpected RPC "+name);
    },
    tg:async(method:string,body:any)=>{
      calls.push([method,body]);
      if(overrides.gateway!==undefined)return overrides.gateway;
      if(method==="sendPoll")return {ok:true,data:{result:pollMessage}};
      if(method==="stopPoll")return {ok:true,data:{result:poll([4,2])}};
      if(method==="sendMessage")return {ok:true,data:{result:{message_id:42,chat:{id:Number(channel)}}}};
      throw Error("unexpected TG "+method);
    },
  };
  return {calls,deps};
}
test("Baghdad slots are exact, no stale backfill",()=>{
  assert.equal(dailyQuizStage(when("17:59")),null);
  assert.deepEqual(dailyQuizStage(when("18:00")),{day,phase:"poll"});
  assert.equal(dailyQuizStage(when("18:05")),null);
  assert.equal(dailyQuizStage(when("20:49")),null);
  assert.equal(dailyQuizStage(when("20:50"))?.phase,"close");
  assert.equal(dailyQuizStage(when("20:59")),null);
  assert.equal(dailyQuizStage(when("21:00"))?.phase,"announce");
  assert.equal(dailyQuizStage(when("21:05")),null);
});
test("outside due window and already-settled state never touch Telegram",async()=>{
  const a=mock();assert.equal(await runDailyQuiz(when("17:59"),a.deps),"not_due");assert.deepEqual(a.calls,[]);
  const b=mock({data:{telegram_daily_quiz_needs_work:false}});
  assert.equal(await runDailyQuiz(when("18:01"),b.deps),"not_pending");assert.equal(b.calls.length,1);
});
test("channel permission failure cannot reserve or post",async()=>{
  const {calls,deps}=mock({channel:null});assert.equal(await runDailyQuiz(when("18:00"),deps),"channel_unavailable");
  assert.equal(calls.length,2);
});
test("poll reservation lost to another worker never sends",async()=>{
  const {calls,deps}=mock({data:{telegram_daily_quiz_claim_poll:null}});
  assert.equal(await runDailyQuiz(when("18:00"),deps),"poll_already_reserved_or_no_packs");
  assert.equal(calls.some(x=>x[0]==="sendPoll"),false);
});
test("native anonymous poll captures actual ID and 20:59 backup expiry",async()=>{
  const {calls,deps}=mock();assert.equal(await runDailyQuiz(when("18:00"),deps),"poll_open");
  const sent=calls.find(x=>x[0]==="sendPoll")[1];
  assert.equal(sent.chat_id,channel);assert.equal(sent.is_anonymous,true);assert.equal(sent.allows_multiple_answers,false);
  assert.deepEqual(sent.options,options.map(x=>({text:x.label})));assert.equal(sent.close_date,when("20:59")/1000);
  assert.deepEqual(calls.at(-1),["telegram_daily_quiz_record_poll",{_day:day,_channel:channel,_message_id:41,_poll_id:"abc"}]);
});
test("ambiguous poll never fabricates ID",async()=>{
  const {calls,deps}=mock({gateway:{ok:false}});
  assert.equal(await runDailyQuiz(when("18:00"),deps),"poll_unconfirmed_no_retry");
  assert.equal(calls.at(-1)[1]._message_id,null);
  const c=mock({gateway:{ok:true,data:{result:{...pollMessage,chat:{id:-100999}}}}});
  assert.equal(await runDailyQuiz(when("18:00"),c.deps),"poll_unconfirmed_no_retry");
});
test("validate exact closed poll result, reject mismatches and count inconsistencies",()=>{
  const expected={poll_id:"abc",options};
  assert.deepEqual(verifiedPollVotes(poll([3,3]),expected),[3,3]);
  assert.deepEqual(verifiedPollVotes(poll([0,0]),expected),[0,0]);
  for(const bad of [{...poll([1,2]),id:"wrong"},{...poll([1,2]),is_closed:false},{...poll([1,2]),total_voter_count:999},
    {...poll([1,2]),allows_multiple_answers:true},{...poll([1,2]),options:[...poll([1,2]).options].reverse()},
    {...poll([1,2]),is_anonymous:false},poll([-1,2]),poll([1.25,2])]){
    assert.equal(verifiedPollVotes(bad,expected),null);
  }
});
test("stopPoll uses stored sender message and records counts only",async()=>{
  const {calls,deps}=mock();assert.equal(await runDailyQuiz(when("20:50"),deps),"winner_ready");
  assert.deepEqual(calls.find(x=>x[0]==="stopPoll"),["stopPoll",{chat_id:channel,message_id:41}]);
  assert.deepEqual(calls.at(-1),["telegram_daily_quiz_record_votes",{_day:day,_channel:channel,_votes:[4,2]}]);
});
test("zero votes is explicit, timeout is unknown rather than zero",async()=>{
  const a=mock({gateway:{ok:true,data:{result:poll([0,0])}}});
  assert.equal(await runDailyQuiz(when("20:50"),a.deps),"no_votes");assert.deepEqual(a.calls.at(-1)[1]._votes,[0,0]);
  const b=mock({gateway:{ok:false}});assert.equal(await runDailyQuiz(when("20:50"),b.deps),"poll_result_unconfirmed");assert.equal(b.calls.at(-1)[1]._votes,null);
});
test("21:00 announcement links immutable dated round and states ties",async()=>{
  const {calls,deps}=mock({data:{telegram_daily_quiz_claim_announcement:{channel_id:channel,kind:"round",label:"فيزياء",slug:"dhs_20261223",voters:8,tie_count:2,duration_minutes:120}}});
  assert.equal(await runDailyQuiz(when("21:00"),deps),"announced");
  const body=calls.find(x=>x[0]==="sendMessage")[1];
  assert.match(body.text,/تعادل/);assert.match(body.text,/23:00/);assert.match(body.text,/١٥ سؤال/);
  assert.equal(body.reply_markup.inline_keyboard[0][0].url,"https://t.me/sovforcejoin_bot?start=tq_dhs_20261223");
  assert.equal(calls.at(-1)[1]._message_id,42);
});
test("no-vote announcement never includes fake round link",async()=>{
  const {deps,calls}=mock({data:{telegram_daily_quiz_claim_announcement:{channel_id:channel,kind:"no_votes"}}});
  assert.equal(await runDailyQuiz(when("21:00"),deps),"announced");
  const body=calls.find(x=>x[0]==="sendMessage")[1];assert.match(body.text,/ماكو تحدّي/);assert.equal(body.reply_markup,undefined);
});
test("unknown vote result / lost announce claim never sends",async()=>{
  const {calls,deps}=mock({data:{telegram_daily_quiz_claim_announcement:null}});
  assert.equal(await runDailyQuiz(when("21:00"),deps),"no_verified_poll_or_already_announced");
  assert.equal(calls.some(x=>x[0]==="sendMessage"),false);
});
test("failed receipt persistence is not success",async()=>{
  const {deps}=mock({data:{telegram_daily_quiz_record_poll:false}});
  await assert.rejects(runDailyQuiz(when("18:00"),deps),/receipt_not_recorded/);
});
