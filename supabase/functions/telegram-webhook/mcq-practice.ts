/** No new database schema or shared contest state. Personal practice only.
 * The current Telegram message carries an encrypted, account-bound quiz cursor.
 * A catalogue change invalidates the cursor rather than shifting a correct answer.
 */
import { BANK_MENU, MCQ_MENU } from "./bank-menu.ts";
type Result={ok:boolean;error?:string|null};
type Gateway=(method:string,body:unknown)=>Promise<Result>;
export type BankRow={id:string;subject:string;language:string;chapter:number;chapter_title:string|null;question:string;choices:unknown;answer_index:number};
type Question=BankRow & {choices:string[]};
type Filter={subject?:string;language?:string;chapter?:number};
type Deps={tg:Gateway;load:(filter:Filter)=>Promise<BankRow[]>;secret:string};
type Button={text:string;callback_data:string};
const subjects=["arabic","english","physics","chemistry","biology","math","islamic","french"] as const;
const labels:Record<string,string>={arabic:"العربي",english:"الإنكليزي",physics:"الفيزياء",chemistry:"الكيمياء",biology:"الأحياء",math:"الرياضيات",islamic:"الإسلامية",french:"الفرنسي"};
const languageLabel=(s:string)=>s==="en"?"English curriculum":"المنهج العربي";
const letter=["A","B","C","D"];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const answer=/^mp:a:([A-Za-z0-9_-]{58})$/;
const enc=new TextEncoder();
const clean=(s:string)=>s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();
const b=(text:string,callback_data:string):Button=>({text,callback_data});
const home=b("↩️ المواد","mp:home");
const pairs=(buttons:Button[])=>Array.from({length:Math.ceil(buttons.length/2)},(_,i)=>buttons.slice(i*2,i*2+2));
export const isMcqCallback=(d:unknown):boolean=>typeof d==="string"&&d.startsWith("mp:");
export const isMcqAnswer=(d:unknown):boolean=>typeof d==="string"&&answer.test(d);
type Action={id:number;command:string;callback?:string;messageId?:number;messageText?:string};
export function mcqAction(raw:unknown):Action|null{
 if(!raw||typeof raw!=="object")return null;
 const u=raw as {message?:{chat?:{id?:number;type?:string};from?:{id?:number;is_bot?:boolean};text?:string;forward_origin?:unknown;forward_from?:unknown;forward_from_chat?:unknown;forward_date?:unknown;is_automatic_forward?:unknown};callback_query?:{id?:string;data?:string;from?:{id?:number;is_bot?:boolean};message?:{chat?:{id?:number;type?:string};message_id?:number;text?:string}}};
 const c=u.callback_query,m=c?c.message:u.message,actor=c?c.from:u.message?.from,id=actor?.id;
 if(m?.chat?.type!=="private"||typeof id!=="number"||!Number.isSafeInteger(id)||id<=0||id!==m.chat.id||actor?.is_bot)return null;
 if(c)return typeof c.id==="string"&&isMcqCallback(c.data)&&Number.isSafeInteger(c.message?.message_id)&&c.message!.message_id!>0?{id,command:c.data!,callback:c.id,messageId:c.message!.message_id,messageText:c.message?.text}:null;
 if(u.message?.forward_origin||u.message?.forward_from||u.message?.forward_from_chat||u.message?.forward_date||u.message?.is_automatic_forward)return null;
 const text=u.message?.text?.trim().toLowerCase();
 return text===MCQ_MENU.toLowerCase()||text==="mcq"||text==="/mcq"||text==="/start mcq"?{id,command:"mp:home"}:null;
}
export function groups(rows:BankRow[],filter:Filter={}){
 const m=new Map<string,{subject:string;language:string;chapter:number;title:string;questions:Question[]}>();
 const seen=new Set<string>();
 for(const r of [...rows].sort((a,b)=>a.id.localeCompare(b.id))){
  if(!UUID.test(r.id)||!Object.hasOwn(labels,r.subject)||!["ar","en"].includes(r.language)||!Number.isInteger(r.chapter)||r.chapter<0||r.chapter>255||typeof r.question!=="string"||!clean(r.question)||r.question.length>1500||!Array.isArray(r.choices)||r.choices.length!==4||
   !r.choices.every(c=>typeof c==="string"&&clean(c)&&c.length<=500)||new Set(r.choices.map(c=>clean(c).toLowerCase())).size!==4||!Number.isInteger(r.answer_index)||r.answer_index<0||r.answer_index>3)continue;
  if(filter.subject&&filter.subject!==r.subject||filter.language&&filter.language!==r.language||filter.chapter!==undefined&&filter.chapter!==r.chapter)continue;
  const key=[r.subject,r.language,r.chapter].join(":");const stem=key+":"+clean(r.question).toLowerCase();
  if(seen.has(stem))continue;
  seen.add(stem);
  let g=m.get(key);
  if(!g){g={subject:r.subject,language:r.language,chapter:r.chapter,title:clean(r.chapter_title??""),questions:[]};m.set(key,g);}
  g.questions.push({...r,choices:r.choices.map(c=>c.trim()),question:r.question.trim()});
 }
 return [...m.values()].filter(g=>g.questions.length>=15).sort((a,b)=>a.chapter-b.chapter||a.language.localeCompare(b.language));
}
type Group=ReturnType<typeof groups>[number];
type Cursor={s:number;l:number;chapter:number;seed:Uint8Array;fingerprint:Uint8Array;position:number;score:number;choice:number};
const concat=(...xs:Uint8Array[])=>{let p=0;const x=new Uint8Array(xs.reduce((n,b)=>n+b.length,0));for(const a of xs){x.set(a,p);p+=a.length;}return x;};
const hex=(v:Uint8Array)=>Array.from(v,x=>x.toString(16).padStart(2,"0")).join("");
const hash=async(s:string)=>new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(s)));
const base64=(x:Uint8Array)=>btoa(String.fromCharCode(...x)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const equal=(a:Uint8Array,b:Uint8Array)=>a.length===b.length&&a.reduce((n,x,i)=>n|(x^b[i]),0)===0;
const key=async(secret:string)=>crypto.subtle.importKey("raw",await hash("tamayzak-mcq-private-v1:"+secret),{name:"AES-GCM"},false,["encrypt","decrypt"]);
const aad=(id:number,msg:number)=>enc.encode("tamayzak-mcq-v1:"+id+":"+msg);
export async function encodeCursor(c:Cursor,secret:string,id:number,msg:number){
 const p=concat(new Uint8Array([c.s,c.l,c.chapter]),c.seed,c.fingerprint,new Uint8Array([c.position,c.score,c.choice]));
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad(id,msg)},await key(secret),p));
 return "mp:a:"+base64(concat(iv,encrypted));
}
export async function decodeCursor(token:string,secret:string,id:number,msg:number):Promise<Cursor|null>{
 const match=answer.exec(token);if(!match)return null;
 let v:Uint8Array,p:Uint8Array;
 try{
  v=Uint8Array.from(atob(match[1].replace(/-/g,"+").replace(/_/g,"/")+"=="),c=>c.charCodeAt(0));
  if(v.length!==43||base64(v)!==match[1])return null;
  p=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:v.slice(0,12),additionalData:aad(id,msg)},await key(secret),v.slice(12)));
 }catch{return null;}
 if(p.length!==15)return null;
 const c={s:p[0],l:p[1],chapter:p[2],seed:p.slice(3,7),fingerprint:p.slice(7,12),position:p[12],score:p[13],choice:p[14]};
 return c.s<subjects.length&&c.l<=1&&c.position<15&&c.score<=c.position&&c.choice<4?c:null;
}
export async function fingerprint(g:Group){return (await hash(JSON.stringify(g.questions.map(q=>[q.id,q.question,q.choices,q.answer_index])))).slice(0,5);}
export async function pick(g:Group,seed:Uint8Array){
 const seedText=hex(seed);
 const ranked=await Promise.all(g.questions.map(async q=>({q,h:hex(await hash(seedText+":q:"+q.id))})));
 ranked.sort((a,b)=>a.h.localeCompare(b.h)||a.q.id.localeCompare(b.q.id));
 return await Promise.all(ranked.slice(0,15).map(async ({q})=>{
  const opts=await Promise.all(q.choices.map(async (text,i)=>({text,i,h:hex(await hash(seedText+":opt:"+q.id+":"+i))})));
  opts.sort((a,b)=>a.h.localeCompare(b.h)||a.i-b.i);
  return {question:q.question,choices:opts.map(o=>o.text),correct:opts.findIndex(o=>o.i===q.answer_index)};
 }));
}
async function questionView(g:Group,c:Cursor,secret:string,id:number,msg:number,pack:Awaited<ReturnType<typeof pick>>){
 const q=pack[c.position];if(!q)throw Error("invalid practice question");
 const buttons=await Promise.all(letter.map(async (text,choice)=>b(text,await encodeCursor({...c,choice},secret,id,msg))));
 return {text:"📝 MCQ | سؤال "+(c.position+1)+" / 15\n\n"+q.question+"\n\n"+q.choices.map((text,i)=>letter[i]+") "+text).join("\n\n")+"\n\nالنتيجة بنهاية الـ١٥ سؤال.",rows:[...pairs(buttons),[b("إنهاء التدريب","mp:home")]]};
}
export async function handleMcqPractice(raw:unknown,d:Deps):Promise<boolean>{
 const a=mcqAction(raw);if(!a)return false;
 const send=(text:string,buttons?:Button[][])=>d.tg("sendMessage",{chat_id:a.id,text,disable_web_page_preview:true,reply_markup:buttons?{inline_keyboard:buttons}:BANK_MENU});
 const view=async(text:string,buttons:Button[][])=>{
  if(a.callback&&a.messageId){
   const result=await d.tg("editMessageText",{chat_id:a.id,message_id:a.messageId,text,reply_markup:{inline_keyboard:buttons}});
   if(!result.ok&&!result.error?.includes("message is not modified"))await send("تعذّر تحديث الاختبار. جرّب نفس الزر مرة ثانية.");
   return;
  }
  await send(text,buttons);
 };
 const ack=a.callback?d.tg("answerCallbackQuery",{callback_query_id:a.callback}):null;
 try{
  if(isMcqAnswer(a.command)&&a.messageId){
   const c=await decodeCursor(a.command,d.secret,a.id,a.messageId);
   if(!c||!a.messageText?.startsWith("📝 MCQ | سؤال "+(c.position+1)+" / 15\n")){
    // Stale, tampered or forwarded keyboard: never advance a different question.
    return true;
   }
   const g=groups(await d.load({subject:subjects[c.s],language:c.l===1?"en":"ar",chapter:c.chapter}),
     {subject:subjects[c.s],language:c.l===1?"en":"ar",chapter:c.chapter})[0];
   if(!g||!equal(c.fingerprint,await fingerprint(g))){await view("تحدّث بنك الأسئلة أثناء اختبارك. ابدأ اختبار جديد حتى يبقى التصحيح دقيق.",[[home]]);return true;}
   const pack=await pick(g,c.seed);
   const score=c.score+(pack[c.position].correct===c.choice?1:0);
   if(c.position===14){
    await view("🏁 اكتمل اختبارك!\n\n✅ الصحيح: "+score+" / 15\n❌ الخطأ: "+(15-score)+"\n📊 النسبة: "+Math.round(score*100/15)+"%\n\nهذا تدريب خاص إلك، ما يدخل بترتيب المسابقات.",[[b("اختبار جديد","mp:home")]]);return true;
   }
   const v=await questionView(g,{...c,position:c.position+1,score},d.secret,a.id,a.messageId,pack);await view(v.text,v.rows);return true;
  }
  const parts=a.command.split(":");
  if(a.command==="mp:home"){
   const cat=groups(await d.load({}));
   const list=subjects.filter(s=>cat.some(g=>g.subject===s));
   await view("📝 بنك MCQ | تميّزك\nاختار المادة لاختبار من ١٥ سؤال. النتيجة بنهاية الاختبار.",pairs(list.map(s=>b(labels[s],"mp:s:"+s))));return true;
  }
  if(parts[1]==="s"&&parts.length===3&&Object.hasOwn(labels,parts[2])){
   const s=parts[2];const cat=groups(await d.load({subject:s}),{subject:s});
   const langs=["ar","en"].filter(l=>cat.some(x=>x.language===l));
   await view(labels[s]+" | اختار المنهج:",[...pairs(langs.map(l=>b(languageLabel(l),"mp:l:"+s+":"+l))),[home]]);return true;
  }
  if(parts[1]==="l"&&parts.length===4&&Object.hasOwn(labels,parts[2])&&["ar","en"].includes(parts[3])){
   const [s,l]=parts.slice(2);
   const cat=groups(await d.load({subject:s,language:l}),{subject:s,language:l});
   await view(labels[s]+" · "+languageLabel(l)+"\nاختار فصل واحد:",[...cat.map(x=>[b(("الفصل "+x.chapter+" · "+x.title).slice(0,64),"mp:start:"+s+":"+l+":"+x.chapter)]),[home]]);return true;
  }
  if(parts[1]==="start"&&parts.length===5&&a.messageId&&Object.hasOwn(labels,parts[2])&&["ar","en"].includes(parts[3])&&/^\d{1,3}$/.test(parts[4])){
   const [s,l]=parts.slice(2,4),chapter=Number(parts[4]);
   const g=groups(await d.load({subject:s,language:l,chapter}),{subject:s,language:l,chapter})[0];
   if(!g){await view("هذا الفصل ما بيه ١٥ سؤال صالح حالياً. اختار غيره.",[[home]]);return true;}
   const seed=crypto.getRandomValues(new Uint8Array(4));
   const cursor:Cursor={s:subjects.indexOf(s as typeof subjects[number]),l:l==="en"?1:0,chapter,seed,fingerprint:await fingerprint(g),position:0,score:0,choice:0};
   const v=await questionView(g,cursor,d.secret,a.id,a.messageId,await pick(g,seed));await view(v.text,v.rows);return true;
  }
  await view("هذا الخيار مو متاح حالياً. ارجع للمواد.",[[home]]);
 }catch{await send("تعذّر تحميل تدريب MCQ حالياً. جرّب نفس الزر مرة ثانية أو أرسل /mcq.");}
 finally{await ack;}
 return true;
}
