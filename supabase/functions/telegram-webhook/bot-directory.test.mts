import {test} from "node:test";
import assert from "node:assert/strict";
import {directoryActor,handleBotDirectory,DIRECTORY_NOTICE} from "./bot-directory.ts";
const message=(text:string,username:unknown="test_student")=>({message:{chat:{id:123,type:"private"},from:{id:123,is_bot:false,username},text}});
test("private start, text and callback use the actual actor; ignore channel, bot, forged and invalid IDs",()=>{
 const first=directoryActor(message("/start"));
 assert.deepEqual(first,{telegramId:123,username:"test_student",isStart:true,regularStart:true,noticeChoice:null,noticeStatus:false});
 assert.equal(directoryActor(message("/start a123"))?.isStart,true);
 assert.equal(directoryActor(message("/start a123"))?.regularStart,false);
 assert.equal(directoryActor(message("hello",undefined))?.isStart,false);
 const m=message("hello");
 for(const bad of [{message:{...m.message,chat:{id:123,type:"group"}}},{message:{...m.message,from:{id:456}}},{message:{...m.message,from:{id:123,is_bot:true}}},{message:{...m.message,chat:{id:0,type:"private"},from:{id:0}}}])assert.equal(directoryActor(bad),null);
 const cb={callback_query:{from:{id:123,username:"callback_user"},message:{chat:{id:123,type:"private"},from:{id:99,is_bot:true},text:"/notify_on"}}};
 assert.equal(directoryActor(cb)?.username,"callback_user");
 assert.equal(directoryActor(cb)?.noticeChoice,null);
});
test("no username or invalid username stored as null; never use forwarded user",()=>{
 assert.equal(directoryActor(message("/start",null))?.username,null);
 const m=message("/start","@bad") as any;m.message.forward_origin={sender_user:{id:999,username:"private_other"}};
 assert.equal(directoryActor(m)?.username,null);assert.equal(directoryActor(m)?.telegramId,123);
});
test("ordinary start and first contact record but keep normal bot routing",async()=>{
 const records:any[]=[];const sends:any[]=[];
 const deps={record:async(a:any)=>{records.push(a);return {recorded:true,new:true,notices_enabled:false}},tg:async(_:string,b:unknown)=>sends.push(b)};
 assert.equal(await handleBotDirectory(message("/start"),deps),false);
 assert.equal(records[0].noticeChoice,null);assert.equal(sends[0].text,DIRECTORY_NOTICE);
 assert.equal(await handleBotDirectory(message("كيمياء الفصل الثالث"),{...deps,record:async()=>({recorded:true,new:false})}),false);
 assert.equal(sends.length,1);
});
test("opt-in and opt-out are explicit, are not inferred from Start, and report failed writes",async()=>{
 const sends:any[]=[];const records:any[]=[];
 const deps={record:async(a:any)=>{records.push(a);return{recorded:true,notices_enabled:a.noticeChoice===true}},tg:async(_:string,b:unknown)=>sends.push(b)};
 assert.equal(await handleBotDirectory(message("/notify_on"),deps),true);assert.equal(records[0].noticeChoice,true);assert.match(sends[0].text,/مفعّلة/);
 assert.equal(await handleBotDirectory(message("/notify_off"),deps),true);assert.equal(records[1].noticeChoice,false);assert.match(sends[1].text,/متوقفة/);
 assert.equal(await handleBotDirectory(message("/notify_on"),{...deps,record:async()=>{throw Error("unavailable")}}),true);assert.match(sends[2].text,/تعذّر/);
 assert.equal(await handleBotDirectory(message("/start"),{...deps,record:async()=>{throw Error("unavailable")}}),false);
});
