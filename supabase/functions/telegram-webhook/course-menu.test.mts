import {test} from "node:test";
import assert from "node:assert/strict";
import {handleCourseMenu} from "./course-menu.ts";
import {courseCatalog,availableEntries,type Entry,type Plan} from "./course-exam-catalog.ts";
import {COURSE_MENU,BANK_MENU} from "./bank-menu.ts";
const id="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222";
const msg=(text:string)=>({message:{chat:{type:"private",id:42},from:{id:42},text}});
const cb=(data:string,chat=42,type="private")=>({callback_query:{id:"t",data,from:{id:42},message:{chat:{id:chat,type}}}});
const item:Entry={id,source:"p",subject:"physics",chapter:"phys-3",curriculum:"ar",title:"AC · عربي",createdAt:"2026-12-20",status:"available"};
function harness(entries:Entry[]=[item],linked=true){
 const events:any[]=[];let completions=0,files=0;let records=entries;
 const d={tg:async(method:string,body:any)=>{events.push({method,body});return {ok:true}},
  load:async()=>({linked,plan:{exam_mode:"free",free_curriculum:"ar"} as Plan,entries:records}),
  chooseFree:async()=>true,complete:async(_:number,source:string,exam:string)=>{completions++;records=records.map(e=>e.id===exam&&e.source===source?{...e,status:"completed"}:e);return true},
  file:async()=>{files++;return "https://example.invalid/signed-test.pdf"}};
 return {d,events,counts:()=>({completions,files})};
}
test("courses added to existing menu; unlinked users only see site link",async()=>{
 assert.ok(BANK_MENU.keyboard.flat().some(b=>b.text===COURSE_MENU));
 const h=harness([],false);assert.equal(await handleCourseMenu(msg(COURSE_MENU),h.d),true);assert.match(h.events[0].body.text,/اربط حساب/);assert.deepEqual(h.counts(),{completions:0,files:0});
});
test("all seven subjects appear; groups, wrong chats and unrelated callbacks ignored",async()=>{
 const h=harness();assert.equal(await handleCourseMenu(msg("/courses"),h.d),true);
 assert.equal(h.events[0].body.reply_markup.inline_keyboard.flat().filter((x:any)=>x.callback_data?.startsWith("ce:s:")).length,7);
 assert.equal(await handleCourseMenu(cb("ce:q:p:"+id,8),h.d),false);
 assert.equal(await handleCourseMenu(cb("ce:q:p:"+id,42,"group"),h.d),false);
 assert.equal(await handleCourseMenu(cb("tq:a:xyz"),h.d),false);
});
test("direct answer bypass rejected; actual paper sent; confirmation only then saves and opens answers",async()=>{
 const h=harness();
 await handleCourseMenu(cb("ce:a:p:"+id),h.d);assert.equal(h.counts().files,0);
 await handleCourseMenu(cb("ce:q:p:"+id),h.d);assert.equal(h.counts().files,1);assert.ok(h.events.some(e=>e.method==="sendDocument"));
 await handleCourseMenu(cb("ce:finish:p:"+id),h.d);assert.equal(h.counts().completions,0);
 await handleCourseMenu(cb("ce:done:p:"+id),h.d);assert.equal(h.counts().completions,1);
 await handleCourseMenu(cb("ce:a:p:"+id),h.d);assert.equal(h.counts().files,2);
 await handleCourseMenu(cb("ce:done:p:"+id),h.d);assert.equal(h.counts().completions,1);
});
test("locked exam, wrong source and stale/other id cannot be completed or downloaded",async()=>{
 const h=harness([{...item,status:"waiting",dueAt:Date.now()+3600000}]);
 for (const c of ["ce:q:p:"+id,"ce:a:p:"+id,"ce:done:p:"+id,"ce:q:g:"+id,"ce:q:p:"+other])await handleCourseMenu(cb(c),h.d);
 assert.deepEqual(h.counts(),{completions:0,files:0});
});
test("legacy chapters and actual language labels; unpublished and excluded subjects hidden",()=>{
 const packs=[{id,subject:"physics",chapter_key:"phys-3",title:"AC · English",created_at:"2026-12-24",is_published:true},{id:other,subject:"physics",chapter_key:"phys-3",title:"AC عربي",created_at:"2026-12-24",is_published:false}];
 const exams=[{id:other,course_id:"biology",chapter:"Genetics",title:"Second exam",created_at:"2026-12-24"},{id,course_id:"laser",chapter:"General",title:"old",created_at:"2026-12-24"}];
 const cat=courseCatalog(packs,exams);assert.equal(cat.length,2);assert.equal(cat[0].curriculum,"en");assert.equal(cat[1].chapter,"bio-5");
 assert.equal(availableEntries(cat,[],{exam_mode:"free",free_curriculum:"ar"}).length,0);
 assert.equal(availableEntries(cat,[],{exam_mode:"free",free_curriculum:"en"}).length,2);
});
test("schedule enforces queue and 48-hour cooldown across sources",()=>{
 const x={...item};const y={...item,id:other,source:"g" as const,createdAt:"2026-12-21"};
 const plan:Plan={exam_mode:"scheduled",custom_exams:[{subject:"physics",chapter:"phys-3",curriculum:"ar",date:"2026-12-20",time:"09:00"}]};
 const now=Date.parse("2026-12-25T00:00:00Z");
 assert.deepEqual(availableEntries([x,y],[],plan,now).map(i=>i.status),["available","locked"]);
 assert.deepEqual(availableEntries([x,y],[{id,source:"p",subject:"physics",completedAt:"2026-12-24T00:00:00Z"}],plan,now).map(i=>i.status),["completed","waiting"]);
});
test("payment-free file fallback only after authorization",async()=>{
 const h=harness();h.d.tg=async(method,body)=>{h.events.push({method,body});return {ok:method!=="sendDocument"}};
 await handleCourseMenu(cb("ce:q:p:"+id),h.d);
 assert.ok(h.events.some(e=>e.method==="sendMessage"&&e.body.reply_markup.inline_keyboard.flat().some((b:any)=>b.url?.includes("signed-test.pdf"))));
});
test("curriculum mode change requires explicit confirmation and callback data fits Telegram limit",async()=>{
 const h=harness();let changed=0;h.d.chooseFree=async()=>{changed++;return true};
 await handleCourseMenu(cb("ce:free:ar"),h.d);assert.equal(changed,0);
 await handleCourseMenu(cb("ce:set:ar"),h.d);assert.equal(changed,1);
 await handleCourseMenu(cb("ce:l:physics:phys-3:0"),h.d);
 await handleCourseMenu(cb("ce:item:p:"+id),h.d);
 for(const e of h.events)for(const b of e.body?.reply_markup?.inline_keyboard?.flat()??[])if(b.callback_data)assert.ok(Buffer.byteLength(b.callback_data)<=64);
});
