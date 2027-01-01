import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { handleInlineQuery, handleInlineStart, makeInlinePayload, parseInlineSearch, parseInlineStart, rankInlineRows, type InlineItem } from "../../supabase/functions/telegram-webhook/inline-search";
import { inlineCatalog } from "../../supabase/functions/telegram-webhook/inline-catalog";

beforeAll(()=>vi.stubGlobal("crypto",webcrypto));afterAll(()=>vi.unstubAllGlobals());
const secret="isolated-test-secret", sender=11, receiver=22;
const id=(n:number)=>"aaaaaaaa-aaaa-4aaa-8aaa-"+String(n).padStart(12,"0");
const items:InlineItem[]=[
 {kind:"s",id:id(1),title:"True Mafia | الفيزياء الفصل الثالث",subject:"physics",public:true},
 {kind:"s",id:id(2),title:"الكيمياء الفصل الثالث",subject:"chemistry",public:true},
 {kind:"b",id:id(3),title:"ملزمة الفيزياء - الأستاذ فلان",subject:"physics",public:true,searchable:"الفصل الثالث"},
 {kind:"e",id:id(4),title:"Physics practice",subject:"physics",public:true,searchable:"Chapter 3"},
 {kind:"s",id:id(5),title:"غير منشور",subject:"physics",public:false},
 {kind:"b",id:"invalid",title:"invalid",subject:"physics",public:true},
];
const query=(text:string,actor=sender)=>({inline_query:{id:"98",query:text,from:{id:actor,is_bot:false},offset:""}});
const start=(payload:string,actor=receiver)=>({message:{chat:{id:actor,type:"private"},from:{id:actor,is_bot:false},text:"/start "+payload}});
describe("Telegram inline item search and entry",()=>{
 it("routes Arabic type + subject, English aliases and chapter names deterministically",()=>{
   expect(rankInlineRows(parseInlineSearch("ملخص فيزياء")!,items).map(x=>x.id)).toEqual([id(1)]);
   expect(rankInlineRows(parseInlineSearch("booklet physics chapter 3")!,items).map(x=>x.id)).toEqual([id(3)]);
   expect(rankInlineRows(parseInlineSearch("امتحان فيزياء الفصل الثالث")!,items).map(x=>x.id)).toEqual([id(4)]);
   expect(rankInlineRows(parseInlineSearch("True Mafia")!,items).map(x=>x.id)).toEqual([id(1)]);
   expect(parseInlineSearch("")).toBeNull();
   expect(parseInlineSearch("%_")).toBeNull();
   expect(parseInlineSearch("س".repeat(101))).toBeNull();
 });
 it("deduplicates typed IDs, ignores malformed and nonpublic rows, caps results",()=>{
   const rows=[...items,...items,...Array.from({length:30},(_,i)=>({...items[0],id:id(i+30)}))];
   const result=rankInlineRows(parseInlineSearch("ملخص فيزياء")!,rows);
   expect(result).toHaveLength(20);
   expect(new Set(result.map(x=>x.id)).size).toBe(20);
   expect(result.every(r=>r.public&&r.subject==="physics"&&r.kind==="s")).toBe(true);
 });
 it("answers actual inline query with no file URLs, no query/user/private metadata, and a signed item link",async()=>{
   const calls:{method:string;body:any}[]=[];
   const tg=async(method:string,body:any)=>{calls.push({method,body});return {ok:true};};
   expect(await handleInlineQuery(query("ملخص فيزياء"),{tg,secret,list:async()=>items})).toBe(true);
   const [{method,body}]=calls;
   expect(method).toBe("answerInlineQuery");expect(body.is_personal).toBe(true);
   expect(body.results).toHaveLength(1);
   expect(body.results[0].title).toContain("True Mafia");
   expect(body.results[0].input_message_content.message_text).toContain("بوت تميزك");
   const url=new URL(body.results[0].reply_markup.inline_keyboard[0][0].url);
   expect(url.pathname).toBe("/sovforcejoin_bot");
   const payload=url.searchParams.get("start")!;
   expect(payload).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
   expect(JSON.stringify(body)).not.toMatch(/storage|signedUrl|file_path|answer_path|telegram_id|username/);
   expect((await parseInlineStart(start(payload),secret))?.ref).toEqual({kind:"s",id:id(1)});
   expect((await parseInlineStart(start(payload),secret))?.referral).toBe(true);
   expect((await parseInlineStart(start(payload,sender),secret))?.referral).toBe(false);
   const bad=payload.slice(0,-1)+(payload.endsWith("A")?"B":"A");
   expect((await parseInlineStart(start(bad),secret))?.ref).toBeNull();
   expect((await parseInlineStart(start(payload),"bad-key"))?.ref).toBeNull();
   expect(await parseInlineStart({message:{...start(payload).message,chat:{id:-123,type:"group"}}},secret)).toBeNull();
   expect(await parseInlineStart({message:{...start(payload).message,forward_origin:{type:"user"}}},secret)).toBeNull();
 });
 it("ignores non-inline updates and answers empty/failing queries without leaking errors",async()=>{
   const tg=vi.fn(async(_method:string,_body:unknown)=>({ok:true}));
   const list=vi.fn(async()=>{throw Error("secret database error");});
   expect(await handleInlineQuery(start("options"),{tg,secret,list})).toBe(false);
   expect(await handleInlineQuery(query(""),{tg,secret,list})).toBe(true);
   expect(list).not.toHaveBeenCalled();
   expect(await handleInlineQuery(query("فيزياء"),{tg,secret,list})).toBe(true);
   expect(tg.mock.calls).toHaveLength(2);
   expect(tg.mock.calls[1][1]).toMatchObject({results:[],is_personal:true});
 });
 it("revalidates exact item on private start, preserves PDF routes and exam access callback",async()=>{
   const messages:any[]=[];
   const tg=async(method:string,body:any)=>{messages.push({method,body});return {ok:true};};
   for(const row of [items[0],items[2],items[3]]){
     const p=await makeInlinePayload(row,sender,secret);
     const a=await parseInlineStart(start(p),secret);
     const get=vi.fn(async()=>row);
     expect(await handleInlineStart(a,{tg,get})).toBe(true);
     expect(get).toHaveBeenCalledWith({kind:row.kind,id:row.id});
   }
   expect(messages[0].body.reply_markup.inline_keyboard[0][0].url).toBe("https://tamyazak.site/summaries?lang=ar&subject=physics&summary="+id(1));
   expect(messages[1].body.reply_markup.inline_keyboard[0][0].url).toContain("/malazam/file/"+id(3)+"/");
   expect(messages[2].body.reply_markup.inline_keyboard[0][0].callback_data).toBe("ce:item:p:"+id(4));
   const p=await makeInlinePayload(items[0],sender,secret);
   const a=await parseInlineStart(start(p),secret);
   await handleInlineStart(a,{tg,get:async()=>({...items[0],public:false})});
   expect(messages[3].body.text).toContain("غير متاح");
   expect(messages[3].body.reply_markup.inline_keyboard[0][0].url).not.toContain(id(1));
 });
 it("catalogue restricts DB fields and publication, filters exam catalogue with existing rules",async()=>{
   const records:Record<string,any[]>={
     summaries:[{id:id(1),name:"Summary",subject:"physics",approved:true,created_at:"2026-12-01"},{id:id(2),name:"Draft",subject:"physics",approved:false}],
     malazam:[{id:id(3),name:"Booklet",subject:"physics",is_published:true,library_section:"malazam",topic:"Chapter 3"},{id:id(5),name:"Private",subject:"physics",is_published:false,library_section:"malazam"}],
     question_bank_pdfs:[{id:id(4),title:"Exam",subject:"physics",chapter_key:"phys-3",is_published:true,created_at:"2026-12-01"},{id:id(6),title:"Bad",subject:"physics",chapter_key:"not-a-chapter",is_published:true,created_at:"2026-12-01"}]
   };
   const projections:string[]=[];
   const fake={from:(table:string)=>{
     let selected=records[table];
     const builder={
       select:(columns:string)=>{projections.push(columns);return builder},
       eq:(k:string,v:unknown)=>{selected=selected.filter(r=>r[k]===v);return builder},
       order:()=>builder,
       range:async(a:number,b:number)=>({data:selected.slice(a,b+1),error:null})
     };return builder;
   }};
   const cat=inlineCatalog(fake as never);
   expect((await cat.list(parseInlineSearch("فيزياء")!)).map(x=>x.id)).toEqual([id(1),id(3),id(4)]);
   expect(await cat.get({kind:"b",id:id(5)})).toBeNull();
   expect(projections.join(" ")).not.toMatch(/file_path|user_id|answer_path|created_by/);
 });
 it("webhook gates private opens and retains all previous update types",()=>{
   const entry=readFileSync("supabase/functions/telegram-webhook/index.ts","utf8");
   const setup=readFileSync("supabase/functions/telegram-setup-webhook/index.ts","utf8");
   expect(entry.indexOf("await handleInlineQuery(update")).toBeLessThan(entry.indexOf("await handleBotDirectory(update"));
   expect(entry.indexOf("await handleForcedJoin(update")).toBeLessThan(entry.indexOf("await handleInlineStart(inlineStart"));
   expect(setup).toContain('allowed_updates: ["message", "edited_message", "callback_query", "inline_query"]');
 });
});
