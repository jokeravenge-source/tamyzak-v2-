// Public, approved catalogue discovery only. No raw file/answer URLs are
// exposed in group chats. A signed, item-specific deep link opens the normal
// access-checked private bot flow.
import { normalizeSummaryText, parseSummarySearch, summaryNameScore } from "../_shared/summary-search.ts";
import { TAMAYZAK_BOT_USERNAME } from "../_shared/telegram-gateway.ts";
const SITE = "https://tamyazak.site";
const BOT = "https://t.me/" + TAMAYZAK_BOT_USERNAME;
export const INLINE_LIMIT = 20;
export type InlineKind = "s" | "b" | "e";
const kinds: InlineKind[] = ["s", "b", "e"];
const labels = {s:"ملخص", b:"ملزمة", e:"امتحان"} as const;
const symbols = {s:"📝", b:"📚", e:"📋"} as const;
export const INLINE_SUBJECTS: Record<string,string> = {
  physics:"الفيزياء", chemistry:"الكيمياء", biology:"الأحياء", math:"الرياضيات",
  arabic:"العربية", english:"الإنكليزي", islamic:"التربية الإسلامية", french:"الفرنسية",
  revision:"المراجعة المركزة", saitoo:"سايتو", success_keys:"مفاتيح النجاح"
};
const kindWords: Record<InlineKind,string[]> = {
  s:["ملخص","ملخصات","summary","summaries"],
  b:["ملزمة","ملزمه","ملازم","booklet","booklets"],
  e:["امتحان","امتحانات","اختبار","اختبارات","exam","exams","test","tests"],
};
const wordKinds = new Map(Object.entries(kindWords).flatMap(([k,words])=>words.map(w=>[normalizeSummaryText(w),k as InlineKind] as const)));
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clean=(s:string)=>s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();
const short=(s:string,n:number)=>clean(s).slice(0,n).replace(/[\uD800-\uDBFF]$/g,"");
export type InlineItem={kind:InlineKind; id:string; title:string; subject:string; searchable?:string; public:boolean};
export type InlineSearch={kinds:InlineKind[]; subject?:string; query:string};
type Gateway=(method:string,body:unknown)=>Promise<unknown>;
type Actor={id?:unknown;is_bot?:unknown};
type Message={chat?:{id?:unknown;type?:unknown};from?:Actor;text?:unknown;forward_origin?:unknown;forward_from?:unknown;forward_from_chat?:unknown;forward_date?:unknown;is_automatic_forward?:unknown};
type Update={message?:Message;inline_query?:{id?:unknown;from?:Actor;query?:unknown;offset?:unknown}};
type ItemRef={kind:InlineKind;id:string};
export type InlineStart={telegramId:number;payload:string;ref:ItemRef|null;referral:boolean};
function validActor(a:Actor|undefined):a is Actor & {id:number} {
  return !!a && a.is_bot!==true && typeof a.id==="number" && Number.isSafeInteger(a.id) && a.id>0;
}
function hasSubject(subject:string){return Object.prototype.hasOwnProperty.call(INLINE_SUBJECTS,subject);}
function validItem(row:InlineItem):boolean {
  return row.public===true && kinds.includes(row.kind) && typeof row.id==="string" && uuid.test(row.id)
    && typeof row.title==="string" && clean(row.title).length>0 && hasSubject(row.subject);
}
export function parseInlineSearch(raw:unknown):InlineSearch|null {
  if(typeof raw!=="string" || raw.length>100 || raw.length<2 || !/\p{L}/u.test(raw))return null;
  const normalized=normalizeSummaryText(raw);
  const words=normalized.split(" ");
  const selected=[...new Set(words.map(w=>wordKinds.get(w)).filter((k):k is InlineKind=>!!k))];
  const query=words.filter(w=>!wordKinds.has(w)).join(" ");
  const parsed=parseSummarySearch(query);
  if(!selected.length && !parsed.subject && !parsed.tokens.length) return null;
  return {kinds:selected.length?selected:kinds,subject:parsed.subject,query};
}
export function rankInlineRows(filter:InlineSearch,rows:InlineItem[]):InlineItem[]{
  const seen=new Set<string>();
  return rows.filter(r=>validItem(r) && filter.kinds.includes(r.kind) && (!filter.subject||r.subject===filter.subject))
    .map(row=>({row,score:summaryNameScore({name:row.title+" "+(row.searchable??""),subject:row.subject},filter.query)}))
    .filter(x=>x.score>=0).sort((a,b)=>b.score-a.score)
    .filter(({row})=>{const key=row.kind+":"+row.id;if(seen.has(key))return false;seen.add(key);return true;})
    .slice(0,INLINE_LIMIT).map(x=>x.row);
}
function compact(id:string){return id.toLowerCase().replace(/-/g,"");}
function expand(id:string){return id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,"$1-$2-$3-$4-$5");}
function safeEqual(a:string,b:string){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
const bytes=(s:string)=>new TextEncoder().encode(s);
async function hmac(key:CryptoKey,msg:string,length:number){
  const digest=await crypto.subtle.sign("HMAC",key,bytes(msg));
  return btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"").slice(0,length);
}
async function signingKey(secret:string){return crypto.subtle.importKey("raw",bytes(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);}
async function sourceTag(key:CryptoKey,ref:ItemRef,telegramId:number){
  // Item-scoped pseudonym, not the Telegram ID. Avoid credit for the original
  // searcher's own first start; no group ID, username or query enters the token.
  return hmac(key,"inline-origin-v1:"+ref.kind+":"+compact(ref.id)+":"+telegramId,10);
}
async function payloadFor(key:CryptoKey,ref:ItemRef,telegramId:number){
  const base="is_"+ref.kind+"_"+compact(ref.id)+"_"+await sourceTag(key,ref,telegramId);
  return base+"_"+await hmac(key,"inline-payload-v1:"+base,14);
}
export async function makeInlinePayload(ref:ItemRef,telegramId:number,secret:string){
  if(!kinds.includes(ref.kind)||!uuid.test(ref.id)||!Number.isSafeInteger(telegramId)||telegramId<=0)throw Error("invalid_inline_reference");
  return payloadFor(await signingKey(secret),ref,telegramId);
}
export async function parseInlineStart(update:unknown,secret:string):Promise<InlineStart|null>{
  if(!update||typeof update!=="object")return null;
  const m=(update as Update).message;
  if(!m||!validActor(m.from)||m.chat?.type!=="private"||m.chat.id!==m.from.id||m.forward_origin||m.forward_from||m.forward_from_chat||m.forward_date||m.is_automatic_forward||typeof m.text!=="string")return null;
  const command=m.text.trim().match(/^\/start(?:@sovforcejoin_bot)?\s+(is_\S*)$/i);
  if(!command)return null;
  const payload=command[1];
  const invalid={telegramId:m.from.id,payload,ref:null,referral:false};
  const match=payload.match(/^is_([sbe])_([0-9a-f]{32})_([A-Za-z0-9_-]{10})_([A-Za-z0-9_-]{14})$/);
  if(!match||payload.length>64)return invalid;
  const ref={kind:match[1] as InlineKind,id:expand(match[2])};
  if(!uuid.test(ref.id))return invalid;
  try{
    const key=await signingKey(secret);
    const base=payload.slice(0,-15);
    if(!safeEqual(await hmac(key,"inline-payload-v1:"+base,14),match[4]))return invalid;
    return {telegramId:m.from.id,payload,ref,referral:!safeEqual(await sourceTag(key,ref,m.from.id),match[3])};
  }catch{return invalid;}
}
export async function handleInlineQuery(update:unknown,deps:{tg:Gateway;secret:string;list:(filter:InlineSearch)=>Promise<InlineItem[]>}):Promise<boolean>{
  if(!update||typeof update!=="object"||!("inline_query" in update))return false;
  const q=(update as Update).inline_query;
  if(!q||typeof q.id!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(q.id)||!validActor(q.from))return true;
  let results:unknown[]=[];
  try{
    const filter=parseInlineSearch(q.query);
    if(filter && (!q.offset || q.offset==="")){
      const rows=rankInlineRows(filter,await deps.list(filter));
      const key=await signingKey(deps.secret);
      results=await Promise.all(rows.map(async row=>{
        const payload=await payloadFor(key,row,q.from!.id as number);
        const link=BOT+"?start="+payload;
        const category=labels[row.kind]+" · "+INLINE_SUBJECTS[row.subject];
        return {
          type:"article",id:row.kind+"_"+compact(row.id),title:short(symbols[row.kind]+" "+row.title,100),
          description:category+" · بوت تميزك",
          input_message_content:{
            message_text:symbols[row.kind]+" "+short(row.title,220)+"\n"+category+"\n\nبوت تميزك — افتح الملف من الزر 👇",
            link_preview_options:{is_disabled:true}
          },
          reply_markup:{inline_keyboard:[[{text:"افتح في بوت تميزك",url:link}]]}
        };
      }));
    }
  }catch{/* Answer the query even when the catalogue is temporarily unavailable. */}
  await deps.tg("answerInlineQuery",{inline_query_id:q.id,results,cache_time:15,is_personal:true,next_offset:""});
  return true;
}
export async function handleInlineStart(start:InlineStart|null,deps:{tg:Gateway;get:(ref:ItemRef)=>Promise<InlineItem|null>}):Promise<boolean>{
  if(!start)return false;
  const send=(text:string,rows?:unknown[][])=>deps.tg("sendMessage",{chat_id:start.telegramId,text,disable_web_page_preview:true,...(rows?{reply_markup:{inline_keyboard:rows}}:{})});
  try{
    const row=start.ref?await deps.get(start.ref):null;
    if(!row||!start.ref||!validItem(row)||row.kind!==start.ref.kind||row.id.toLowerCase()!==start.ref.id.toLowerCase()){
      await send("هذا الملف غير متاح حالياً أو تغير رابطه. جرّب البحث من جديد.",[[{text:"📚 خيارات تميزك",url:BOT+"?start=options"}]]);
      return true;
    }
    const text=symbols[row.kind]+" "+short(row.title,220)+"\n"+labels[row.kind]+" · "+INLINE_SUBJECTS[row.subject];
    if(row.kind==="e"){
      // Existing course callback checks linked student, selected curriculum,
      // progression, and availability before any question or answer is signed.
      await send(text+"\nافتح الامتحان حسب منهجك وخطتك.",[[{text:"📝 افتح الامتحان",callback_data:"ce:item:p:"+row.id}]]);
    }else{
      const url=row.kind==="s"
       ? SITE+"/summaries?lang=ar&subject="+encodeURIComponent(row.subject)+"&summary="+row.id
       : "https://tamyzak.lovable.app/malazam/file/"+row.id+"/malzama/";
      await send(text+"\nاضغط حتى تفتح الملف حسب صلاحيات حسابك.",[[{text:"📄 افتح الملف",url}]]);
    }
  }catch{await send("تعذّر فتح الملف حالياً. جرّب الرابط مرة ثانية.");}
  return true;
}
