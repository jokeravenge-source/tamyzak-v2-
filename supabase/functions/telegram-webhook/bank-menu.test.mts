import {test} from "node:test";
import assert from "node:assert/strict";
import {BANKS,SUMMARIES,SESSIONS,CHALLENGES,OPTIONS,COURSE_MENU,MCQ_MENU,ARCHIVE_MENU,MINISTERIAL_ARCHIVES,BANK_MENU,bookletReply,handleBank,SUMMARY_PROMPT,summaryReply,summaryLink,SUMMARY_LIMIT} from "./bank-menu.ts";
import { PLANNER_MENU } from "./weekly-planner.ts";
import { SUPPORT_MENU } from "./support-menu.ts";
const make=(text:string, type="private", fromId=123, chatId=123)=>({message:{text,chat:{id:chatId,type},from:{id:fromId,is_bot:false}}});
const rows=Array.from({length:61},(_,i)=>({id:"f1234567-1234-4567-8123-"+(i+1).toString(16).padStart(12,"0"),name:"ملزمة "+(i+1)}));
test("main menu includes the new weekly planner without losing existing services",()=>{assert.deepEqual(BANK_MENU.keyboard.map(row=>row.map(x=>x.text)),[[BANKS,SUMMARIES],[COURSE_MENU,MCQ_MENU],[ARCHIVE_MENU],[SESSIONS,CHALLENGES],[PLANNER_MENU,SUPPORT_MENU]]);});
test("subject options before fetching; summaries ask for natural-language query",async()=>{const calls:any[]=[];let count=0;const deps={tg:async(_:string,b:unknown)=>calls.push(b),list:async()=>{count++;return rows}};
assert.equal(await handleBank(make(BANKS),deps),true);
assert.equal(count,0);assert.equal(calls[0].reply_markup.keyboard.flat().filter((b:any)=>b.text.startsWith("ملازم:")).length,9);
assert.equal(await handleBank(make(SUMMARIES),deps),true);assert.equal(calls[1].reply_markup.force_reply,true);assert.equal(calls[1].text,SUMMARY_PROMPT);assert.equal(count,0);});
test("cap 50 and individual canonical links",async()=>{let subject:string|undefined;const calls:any[]=[];await handleBank(make("ملازم: الفيزياء"),{tg:async(_,b)=>calls.push(b),list:async(s)=>{subject=s;return rows}});assert.equal(subject,"physics");const message=calls[0].text;assert.equal((message.match(/<a href=/g)||[]).length,50);assert.ok(message.includes(rows[0].id));assert.ok(message.includes(rows[49].id));assert.ok(!message.includes(rows[50].id));assert.ok(message.replace(/<[^>]+>/g,"").length<4096);});
test("do not handle other bot functions or groups",async()=>{const deps={tg:async()=>{throw Error("unexpected")},list:async()=>{throw Error("unexpected")}};for(const t of ["/study","/quiz abc","a".repeat(48),"مادة: الفيزياء","/studyfinish"])assert.equal(await handleBank(make(t),deps),false);assert.equal(await handleBank(make(BANKS,"group"),deps),false);assert.equal(await handleBank(make(BANKS,"private",123,124),deps),false);});
test("empty and fail closed, no bad ids",async()=>{assert.equal(bookletReply("physics",[{id:"bad",name:"bad"}]).reply_markup.inline_keyboard.length,1);const calls:any[]=[];await handleBank(make("ملازم: الفيزياء"),{tg:async(_,b)=>calls.push(b),list:async()=>{throw Error("unavailable")}});assert.match(calls[0].text,/تعذّر/);});
test('options is the visible menu command; Arabic and old aliases still work',async()=>{for (const alias of ['/options','الخيارات','خيارات','/start options','/banks']) {const r:any[]=[];assert.equal(await handleBank(make(alias),{tg:async(_,body)=>r.push(body),list:async()=>[]}),true);assert.match(r[0].text,/خيارات تميّزك/);assert.deepEqual(r[0].reply_markup.keyboard[0].map((x:any)=>x.text),[BANKS,SUMMARIES]);}});

test("challenge browsing only links currently open published rounds; never starts or submits an attempt",async()=>{const now=Date.now();const calls:any[]=[];const deps={tg:async(_:string,b:unknown)=>calls.push(b),list:async()=>[],rounds:async()=>[{slug:"live_round",title:"التحدي الحالي",opens_at:new Date(now-60000).toISOString(),closes_at:new Date(now+60000).toISOString()},{slug:"future_round",title:"التحدي القادم",opens_at:new Date(now+120000).toISOString(),closes_at:new Date(now+300000).toISOString()},{slug:"closed_round",title:"قديم",opens_at:new Date(now-300000).toISOString(),closes_at:new Date(now-120000).toISOString()}]};assert.equal(await handleBank(make(CHALLENGES),deps),true);const result=JSON.stringify(calls[0]);assert.match(result,/tq_live_round/);assert.doesNotMatch(result,/tq_future_round|tq_closed_round/);assert.equal(calls.length,1);});
test("quiet menu when no challenge, and one tap back to home",async()=>{const calls:any[]=[];const deps={tg:async(_:string,b:unknown)=>calls.push(b),list:async()=>[],rounds:async()=>[]};await handleBank(make(CHALLENGES),deps);assert.match(calls[0].text,/ماكو تحدي مفتوح/);await handleBank(make(OPTIONS),deps);assert.equal(calls[1].reply_markup.keyboard.flat().length,9);});
import {parseSummaryDeepLink} from "../../../src/lib/summaryDeepLink.ts";
import {parseSummarySearch,summaryNameScore} from "../_shared/summary-search.ts";
import {readFileSync} from "node:fs";
const approved = [
  { id: rows[0].id, subject:"chemistry", name:"أفكار الفصل الثالث", approved:true },
  { id: rows[1].id, subject:"physics", name:"قوانين فصل ٣ فيزياء", approved:true },
  { id: rows[2].id, subject:"chemistry", name:"ملخص الفصل الرابع", approved:true },
  { id: rows[3].id, subject:"chemistry", name:"قوانين CH3 <متميزين>", approved:true },
  { id: rows[4].id, subject:"chemistry", name:"الفصل الثالث سري", approved:false },
];
test("plain query with subject and chapter finds both Arabic and English chapter labels, not other subjects",async()=>{
 const messages:any[]=[]; let filter:any;
 assert.equal(await handleBank(make("ملخص كيمياء الفصل الثالث"),{tg:async(_,b)=>messages.push(b),list:async()=>[],listSummaries:async(f)=>{filter=f;return approved}}),true);
 assert.equal(filter.subject,"chemistry");assert.equal(filter.query,"ملخص كيمياء الفصل الثالث");
 const m=messages[0];assert.match(m.text,/أفكار الفصل الثالث/);assert.match(m.text,/قوانين CH3 &lt;متميزين&gt;/);
 assert.doesNotMatch(m.text,/الرابع|سري|فيزياء/);assert.equal((m.text.match(/<a href=/g)||[]).length,2);
 const link=m.text.match(/<a href="([^"]+)"/)[1].replace(/&amp;/g,"&");
 const url=new URL(link);assert.equal(url.origin,"https://tamyazak.site");assert.equal(url.pathname,"/summaries");
 const deeplink=parseSummaryDeepLink(url.search,["physics","chemistry"] as const);assert.equal(deeplink.filter,"chemistry");assert.ok([rows[0].id,rows[3].id].includes(deeplink.selectedId!));
});
test("an arbitrary name in reply to the bot's search prompt needs no slash or prefix",async()=>{
 const messages:any[]=[];let f:any;const input=make("زبدة الزبدة") as any;
 input.message.reply_to_message={text:SUMMARY_PROMPT,from:{is_bot:true}};
 assert.equal(await handleBank(input,{tg:async(_,b)=>messages.push(b),list:async()=>[],listSummaries:async(filter)=>{f=filter;return [{id:rows[6].id,subject:"biology",name:"زبدة الزبدة أحياء",approved:true}]}}),true);
 assert.equal(f.query,"زبدة الزبدة");assert.match(messages[0].text,/زبدة الزبدة أحياء/);
});
test("summary name search normalizes chapter numerals, article, diacritics and unit ordinals",()=>{
 assert.equal(parseSummarySearch("مُلَخّص الكيمياء فصل ٣").subject,"chemistry");
 assert.ok(summaryNameScore(approved[0],"الكيمياء chapter 3")>=0);
 assert.ok(summaryNameScore(approved[0],"كيمياء الفصل ۳")>=0);
 assert.equal(summaryNameScore(approved[0],"كيمياء فصل 4"),-1);
 assert.ok(summaryNameScore({name:"English Unit 3",subject:"english"},"انكليزي الوحدة الثالثة")>=0);
});
test("summary catalogue never shows private, malformed or duplicate rows and caps output",()=>{
 const records=rows.map(r=>({...r,subject:"physics",approved:true}));
 const reply=summaryReply({subject:"physics"},[...records,records[0],{id:rows[0].id,name:"PENDING",subject:"physics",approved:false},{id:"junk",name:"BAD",subject:"physics",approved:true}]);
 assert.equal((reply.text.match(/<a href=/g)||[]).length,SUMMARY_LIMIT);
 assert.doesNotMatch(reply.text,/PENDING|BAD/);assert.ok(reply.text.length<4096);
 assert.ok(reply.reply_markup.inline_keyboard[0][0].url.includes("subject=physics"));
});
test("no search query reaches other commands, codes, forwarded text or groups",async()=>{
 const deps={tg:async()=>{throw Error("unexpected")},list:async()=>[],listSummaries:async()=>{throw Error("unexpected")}};
 for(const input of [make("/start"),make("a".repeat(48)),make("مادة: الفيزياء"),make("ملخص كيمياء الفصل الثالث","group"),{message:{...make("ملخص الفيزياء").message,forward_origin:{type:"channel"}}}]) assert.equal(await handleBank(input,deps),false);
});
test("empty and unavailable summary results provide safe filtered website links",async()=>{
 const calls:any[]=[];
 const deps={tg:async(_:string,b:unknown)=>calls.push(b),list:async()=>[],listSummaries:async()=>[]};
 await handleBank(make("ملخص كيمياء الفصل الثالث"),deps);assert.match(calls[0].text,/ماكو ملخصات مطابقة/);
 await handleBank(make("ملخصات: الفيزياء"),{...deps,listSummaries:async()=>{throw Error("unavailable")}});
 assert.match(calls[1].text,/تعذّر/);assert.ok(calls[1].reply_markup.inline_keyboard[0][0].url.includes("subject=physics"));
});
test("summary deep links validate scope and don't invent inaccessible file identifiers",()=>{
 const valid=parseSummaryDeepLink(new URL(summaryLink({subject:"chemistry",query:"فصل ٣"},rows[0].id)).search,["chemistry","physics"] as const);
 assert.deepEqual(valid,{filter:"chemistry",selectedId:rows[0].id,query:""});
 const invalid=parseSummaryDeepLink("?subject=bad&summary=not-an-id&q=%3Ctag%3E",["chemistry"] as const);
 assert.equal(invalid.filter,"all");assert.equal(invalid.selectedId,null);assert.equal(invalid.query,"<tag>");
});
test("webhook queries approved summary metadata and leaves existing membership check first",()=>{
 const webhook=readFileSync(new URL("./index.ts",import.meta.url),"utf8");
 assert.match(webhook,/from\("summaries"\)\s*\.select\("id,name,subject,approved"\)\.eq\("approved", true\)/);
 assert.ok(webhook.indexOf("await handleForcedJoin")<webhook.indexOf("await handleBank"));
});

test("archive menu separates Arabic seven files and distinguished two files", async () => {
 const calls:any[]=[]; let fetched=0; const deps={tg:async(_:string,b:unknown)=>calls.push(b),list:async()=>[],archiveDownload:async()=>{fetched++;return "https://storage.example/signed";}};
 assert.equal(await handleBank(make(ARCHIVE_MENU),deps),true);
 assert.match(calls[0].text,/الأرشيف قيد الاكتمال/);assert.equal(calls[0].reply_markup.keyboard.flat().length,3);
 await handleBank(make("كنترول: منهج عربي"),deps);
 await handleBank(make("كنترول: منهج المتميزين"),deps);
 assert.equal(calls[1].reply_markup.keyboard.flat().filter((x:any)=>x.text.startsWith("كنترول عربي:")).length,7);
 assert.equal(calls[2].reply_markup.keyboard.flat().filter((x:any)=>x.text.startsWith("كنترول متميزين:")).length,2);
 assert.equal(fetched,0);assert.equal(MINISTERIAL_ARCHIVES.length,9);
 assert.equal(MINISTERIAL_ARCHIVES.reduce((sum,item)=>sum+item.pages,0),2634);
});
test("archive download signs only exact selected record in private chat, no summary fallthrough",async()=>{
 const calls:any[]=[];let chosen:any; const deps={tg:async(_:string,b:unknown)=>calls.push(b),list:async()=>[],listSummaries:async()=>{throw Error("unexpected")},archiveDownload:async(item:any)=>{chosen=item;return "https://storage.example/a?token=xyz";}};
 await handleBank(make("كنترول متميزين: الفيزياء"),deps);
 assert.equal(chosen.track,"distinguished");assert.equal(chosen.subject,"physics");assert.match(calls[0].text,/61 صفحة/);
 assert.equal(calls[0].reply_markup.inline_keyboard[0][0].url,"https://storage.example/a?token=xyz");
 assert.equal(await handleBank(make(ARCHIVE_MENU,"group"),deps),false);
 assert.equal(await handleBank(make(ARCHIVE_MENU,"private",123,124),deps),false);
 assert.equal(await handleBank({message:{...make("كنترول عربي: الأحياء").message,forward_origin:{type:"channel"}}},deps),false);
});
test("archive failures are safe and a new tap can request another link",async()=>{
 const calls:any[]=[]; const deps={tg:async(_:string,b:unknown)=>calls.push(b),list:async()=>[],archiveDownload:async()=>null};
 await handleBank(make("كنترول عربي: الأحياء"),deps);assert.match(calls[0].text,/تعذّر/);assert.equal(calls[0].reply_markup,undefined);
 const webhook=readFileSync(new URL("./index.ts",import.meta.url),"utf8");
 assert.match(webhook,/\.eq\("id", item.id\)\.eq\("subject", item.subject\)/);assert.match(webhook,/\.eq\("topic", ARCHIVE_TOPIC\)/);assert.match(webhook,/\.eq\("is_published", false\)/);assert.match(webhook,/createSignedUrl\(row.file_path, 7200\)/);
});
