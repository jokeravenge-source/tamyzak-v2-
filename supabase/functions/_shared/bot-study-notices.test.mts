import { test } from "node:test";
import assert from "node:assert/strict";
import { deliverBotStudyNotices, studyNoticeText } from "./bot-study-notices.ts";
test("study transitions do not count break time and reject invalid records",()=>{
  assert.match(studyNoticeText({telegram_id:12,kind:"rest",subject:"math",study_minutes:55,break_minutes:5})!,/٥|5 دقيقة ما تنحسب دراسة/);
  assert.match(studyNoticeText({telegram_id:12,kind:"done",subject:"math",study_minutes:55,break_minutes:0})!,/55 دقيقة دراسة/);
  assert.equal(studyNoticeText({telegram_id:12,kind:"rest",subject:"math",study_minutes:55,break_minutes:0}),null);
  assert.equal(studyNoticeText({telegram_id:12,kind:"done",subject:"math",study_minutes:999,break_minutes:0}),null);
});
test("idle notice queue skips gateway lookup and unverified gateway does not claim",async()=>{
  let verifies=0, sent=0, calls:string[]=[];
  const admin={rpc:async(name:string)=>{calls.push(name);return {data:false,error:null}}};
  const deps={verify:async()=>{verifies++;return {ok:false}},send:async()=>{sent++;return {ok:false,data:null,status:0,error:null}}};
  assert.deepEqual(await deliverBotStudyNotices(admin,deps),{sent:0,state:"idle"});
  assert.equal(verifies,0);assert.equal(sent,0);
  const active={rpc:async(name:string)=>{calls.push(name);return {data:true,error:null}}};
  assert.deepEqual(await deliverBotStudyNotices(active,deps),{sent:0,state:"bot_unavailable"});
  assert.equal(verifies,1);assert.ok(!calls.includes("claim_telegram_study_notices"));
});
test("claim sends private validated notifications and does not retry unknown sends",async()=>{
  let calls:string[]=[];let to:number[]=[];
  const admin={rpc:async(name:string)=>{calls.push(name);return {error:null,data:name==="telegram_study_notices_due"?true:[
    {telegram_id:"15",kind:"done",subject:"math",study_minutes:55,break_minutes:0},
    {telegram_id:"16",kind:"rest",subject:"math",study_minutes:55,break_minutes:5},
    {telegram_id:"-5",kind:"done",subject:"math",study_minutes:55,break_minutes:0}
  ]}}};
  const result=await deliverBotStudyNotices(admin,{
    verify:async()=>({ok:true}),send:async(method:string,body:unknown)=>{
      assert.equal(method,"sendMessage");const id=(body as {chat_id:number}).chat_id;to.push(id);
      return id===15?{ok:true,data:{result:{message_id:8}},status:200,error:null}:{ok:false,data:null,status:0,error:"timeout"};
    }});
  assert.deepEqual(calls,["telegram_study_notices_due","claim_telegram_study_notices"]);
  assert.deepEqual(to,[15,16]);assert.deepEqual(result,{sent:1,state:"processed"});
});
