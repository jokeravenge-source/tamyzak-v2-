// Section-only motion: never modify the content or reply markup of the original
// bot response (especially the support and summaries ForceReply prompts).
export type ThemeKey = "home"|"sessions"|"challenges"|"booklets"|"summaries"|"courses"|"mcq"|"archives"|"support";
// Cosmetic media must never hold the actionable menu for the normal 8s gateway budget.
export const BOT_ANIMATION_TIMEOUT_MS = 1_500;
type Result = {ok:boolean; data?:Record<string,unknown>|null};
type Gateway<R extends Result> = (method:string, body:unknown)=>Promise<R>;
type Assets = Readonly<Record<ThemeKey,string>>;
const inputs:Record<ThemeKey,readonly string[]> = {
 home:["⚙️ الخيارات","الخيارات","خيارات","options","/options","/start","/start options","/banks","/start banks","رجوع للبنوك"],
 sessions:["⏱️ سشنات","📚 سشن دراسة","سشنات","/session","/study","/start study","/start session"],
 challenges:["🏆 تحديات","تحديات","/challenges","/start challenges"],
 booklets:["📚 ملازم","ملازم","/malazam","/start malazam"],
 summaries:["📝 ملخصات","ملخصات","🔎 بحث بالاسم","بحث بالاسم","/summaries","/summary","/start summaries"],
 courses:["📝 امتحانات الدورات","امتحانات الدورات","امتحانات","دورات","/courses","/exams","/start courses"],
 mcq:["❓ mcq","mcq","/mcq","/start mcq"],
 archives:["📑 النماذج الوزارية وحلول الكنترول","النماذج الوزارية وحلول الكنترول","/archives","/start archives"],
 support:["💬 الدعم الفني","الدعم الفني","/support","/start support","/support@sovforcejoin_bot"],
};
type Message={chat?:{id?:unknown;type?:unknown};from?:{id?:unknown;is_bot?:unknown};text?:unknown;forward_origin?:unknown;forward_from?:unknown;forward_from_chat?:unknown;forward_date?:unknown;is_automatic_forward?:unknown};
export function themeSelection(update:unknown):{key:ThemeKey;id:number}|null {
 if(!update||typeof update!=="object")return null;
 const u=update as {message?:Message;callback_query?:{data?:unknown;from?:Message["from"];message?:Message}};
 const m=u.message; if(!m||u.callback_query||m.from?.is_bot!==false||m.chat?.type!=="private"||
   typeof m.from.id!=="number"||!Number.isSafeInteger(m.from.id)||m.from.id<=0||m.chat.id!==m.from.id||
   m.forward_origin||m.forward_from||m.forward_from_chat||m.forward_date||m.is_automatic_forward||
   typeof m.text!=="string")return null;
 const t=m.text.trim().toLowerCase();
 const key=(Object.keys(inputs) as ThemeKey[]).find(k=>inputs[k].includes(t));
 return key?{key,id:m.from.id}:null;
}
// Telegram returns a reusable bot-specific file ID. Warm workers can reuse it
// without uploading the tiny original MP4 again; cold workers fall back safely.
const fileIds=new Map<ThemeKey,string>();
const recent=new Map<number,{key:ThemeKey;time:number}>();
function suppress(id:number,key:ThemeKey,now:number){
 const previous=recent.get(id);
 if(previous?.key===key&&now-previous.time<12000)return true;
 if(recent.size>=2048)recent.delete(recent.keys().next().value!);
 recent.set(id,{key,time:now});return false;
}
function mediaId(r:Result):string|null {
 const msg=r.data?.result as {animation?:{file_id?:unknown}}|undefined;
 return typeof msg?.animation?.file_id==="string"&&msg.animation.file_id.length>0?msg.animation.file_id:null;
}
export function withBotTheme<R extends Result>(raw:Gateway<R>,update:unknown,assets:Assets,now:()=>number=Date.now):Gateway<R>{
 const sel=themeSelection(update);let played=false;
 return async(method,body)=>{
  if(sel&&!played&&method==="sendMessage"&&body&&typeof body==="object"){
   const b=body as {chat_id?:unknown;text?:unknown};
   if(b.chat_id===sel.id&&typeof b.text==="string"){
    played=true;
    // An access-denied/error reply must not masquerade as an open section.
    if(!/^(?:🔒|🔗|تعذّر|خطأ|❌)/u.test(b.text.trim())&&!suppress(sel.id,sel.key,now())){
     try{
      const cached=fileIds.get(sel.key);
      let result:R;
      if(cached){
       result=await raw("sendAnimation",{chat_id:sel.id,animation:cached,disable_notification:true});
       if(!result.ok)fileIds.delete(sel.key);
      }
      const encoded=assets[sel.key];
      if(!cached&&encoded&&encoded.length<=100000){
       const data=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
       const form=new FormData();
       form.set("chat_id",String(sel.id));
       form.set("animation",new Blob([data],{type:"video/mp4"}),"tamayzak-"+sel.key+".mp4");
       form.set("disable_notification","true");
       result=await raw("sendAnimation",form);
       const id=result.ok?mediaId(result):null;if(id)fileIds.set(sel.key,id);
      }
     }catch{/* A cosmetic failure must never block the original service. */}
    }
   }
  }
  return await raw(method,body);
 };
}
