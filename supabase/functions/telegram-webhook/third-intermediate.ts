// Separate, bot-only third-intermediate catalogue. No student private metadata is retained.
export const THIRD_MENU = "📚 الثالث المتوسط";
export const THIRD_SUBJECTS = {
 arabic:"العربية",english:"الإنكليزي",math:"الرياضيات",physics:"الفيزياء",
 chemistry:"الكيمياء",biology:"الأحياء",social:"الاجتماعيات",islamic:"الإسلامية",french:"الفرنسي"
} as const;
export type ThirdSubject = keyof typeof THIRD_SUBJECTS;
export const isThirdSubject=(x:string):x is ThirdSubject=>Object.prototype.hasOwnProperty.call(THIRD_SUBJECTS,x);
const uid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const opaque=/^[A-Za-z0-9_-]{4,1024}$/;
export const isThirdCallback=(value:unknown)=>typeof value==="string"&&value.startsWith("third:");
type FileRow={id:string;subject:ThirdSubject;title:string;telegram_file_id:string;source_url?:string|null};
type PageRow=Pick<FileRow,"id"|"title">;
type Actor={id?:unknown;is_bot?:unknown};
type Message={chat?:{id?:unknown;type?:unknown};from?:Actor;text?:unknown;document?:{file_id?:unknown;file_unique_id?:unknown;file_name?:unknown;mime_type?:unknown;file_size?:unknown};forward_origin?:{type?:unknown;chat?:{username?:unknown};message_id?:unknown};forward_from?:unknown;forward_from_chat?:{username?:unknown};forward_from_message_id?:unknown;forward_date?:unknown;is_automatic_forward?:unknown};
type Result={ok:boolean};
type Deps={
 tg:(method:string,body:unknown)=>Promise<Result>;
 owner:()=>Promise<number|null>;
 open:(subject:ThirdSubject)=>Promise<void>;
 close:()=>Promise<void>;
 add:(file:{file_id:string;unique_id:string;title:string;size:number|null;source_url:string|null})=>Promise<string>;
 publish:()=>Promise<number>;
 counts:()=>Promise<{subject:string;pending:number;published:number}[]>;
 page:(subject:ThirdSubject,offset:number,limit:number)=>Promise<PageRow[]>;
 get:(id:string)=>Promise<FileRow|null>;
};
const trimTitle=(s:string)=>s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").trim().slice(0,180).replace(/[\uD800-\uDBFF]$/g,"");
const cb=(text:string,callback_data:string)=>({text,callback_data});
const home=()=>({inline_keyboard:[...Object.entries(THIRD_SUBJECTS).map(([key,label])=>[cb(label,"third:s:"+key+":0")])]});
const forwarded=(m:Message)=>!!(m.forward_origin||m.forward_from||m.forward_from_chat||m.forward_date||m.is_automatic_forward);
function source(m:Message){
 const username=m.forward_origin?.type==="channel"?m.forward_origin.chat?.username:m.forward_from_chat?.username;
 const number=m.forward_origin?.type==="channel"?m.forward_origin.message_id:m.forward_from_message_id;
 // Retain the known public study source only; never expose a private/chat sender.
 return typeof username==="string"&&username.toLowerCase()==="a3rddhs"&&typeof number==="number"&&Number.isSafeInteger(number)&&number>0?"https://t.me/A3rdDHS/"+number:null;
}
export async function handleThird(update:unknown,d:Deps,adminOnly=false):Promise<boolean>{
 if(!update||typeof update!=="object")return false;
 const u=update as {message?:Message;callback_query?:{id?:unknown;data?:unknown;from?:Actor;message?:Message}};
 const q=u.callback_query,m=q?.message??u.message,a=q?.from??m?.from,id=a?.id;
 if(!m||a?.is_bot!==false||typeof id!=="number"||!Number.isSafeInteger(id)||id<=0||m.chat?.type!=="private"||m.chat.id!==id)return false;
 const send=async(text:string,reply_markup?:unknown)=>d.tg("sendMessage",{chat_id:id,text,disable_web_page_preview:true,...(reply_markup?{reply_markup}:{})});
 if(q){
  if(adminOnly)return false;
  if(!isThirdCallback(q.data)||typeof q.data!=="string"||typeof q.id!=="string")return false;
  await d.tg("answerCallbackQuery",{callback_query_id:q.id});
  if(q.data==="third:home"){await send("📚 الثالث المتوسط\nاختار المادة:",home());return true}
  const p=/^third:s:([a-z]+):(\d{1,3})$/.exec(q.data);
  if(p&&isThirdSubject(p[1])){
   const offset=Number(p[2]); if(offset%8||offset>992)return true;
   const rows=await d.page(p[1],offset,9);
   const visible=rows.slice(0,8);
   if(!visible.length){await send("ماكو ملفات متاحة حالياً لهالمادة.",home());return true}
   const keys=visible.map(row=>[cb(trimTitle(row.title).slice(0,58),"third:f:"+row.id)]);
   const nav=[];if(offset>0)nav.push(cb("السابق","third:s:"+p[1]+":"+(offset-8)));
   if(rows.length>8&&offset<992)nav.push(cb("التالي","third:s:"+p[1]+":"+(offset+8)));
   if(nav.length)keys.push(nav);
   keys.push([cb("رجوع للمواد","third:home")]);
   await send("📚 "+THIRD_SUBJECTS[p[1]]+" | الثالث المتوسط\nاضغط الملف حتى تستلمه PDF.",{inline_keyboard:keys});return true
  }
  const f=/^third:f:(.+)$/.exec(q.data);
  if(f&&uid.test(f[1])){
   const row=await d.get(f[1]);
   if(!row){await send("الملف غير متاح حالياً.");return true}
   const caption=trimTitle(row.title)+(row.source_url?"\nالمصدر: "+row.source_url:"");
   try{if((await d.tg("sendDocument",{chat_id:id,document:row.telegram_file_id,caption})).ok)return true;}catch{/* not retried automatically */}
   await send("تعذر إرسال الملف مباشرةً."+(row.source_url?"\nالرابط الأصلي: "+row.source_url:" اكتب للدعم الفني."));return true
  }
  return true
 }
 if(typeof m.text==="string"&&!forwarded(m)){
  const t=m.text.trim();
  if(!adminOnly&&[THIRD_MENU,"الثالث المتوسط","ثالث متوسط","/third","/start third"].includes(t)){await send("📚 الثالث المتوسط\nاختار المادة:",home());return true}
  const imp=/^\/thirdimport ([a-z]+)$/.exec(t);
  if(adminOnly&&(imp||["/thirdstop","/thirdpublish","/thirdstatus"].includes(t))){
   if(await d.owner()!==id)return true;
   if(imp){
    if(!isThirdSubject(imp[1])){await send("المواد: "+Object.keys(THIRD_SUBJECTS).join("، "));return true}
    await d.open(imp[1]);await send("✅ وضع استيراد "+THIRD_SUBJECTS[imp[1]]+" لمدة ساعتين. حوّل ملفات PDF التعليمية فقط. ستبقى مسودات حتى /thirdpublish. للإيقاف /thirdstop.");return true
   }
   if(t==="/thirdstop"){await d.close();await send("تم إيقاف الاستيراد، والمسودات محفوظة.");return true}
   if(t==="/thirdpublish"){const count=await d.publish();await send("✅ نُشر "+count+" ملف من مسودات الثالث المتوسط، وانتهى الاستيراد.");return true}
   const rows=await d.counts();
   await send("📋 ملفات الثالث المتوسط\n"+rows.map(r=>THIRD_SUBJECTS[r.subject as ThirdSubject]+": "+r.pending+" مسودة | "+r.published+" منشور").join("\n"));return true
  }
 }
 if(!adminOnly)return false;
 const doc=m.document;
 if(!doc||(!forwarded(m)))return false;
 if(await d.owner()!==id)return false;
 if(typeof doc.file_id!=="string"||!opaque.test(doc.file_id)||typeof doc.file_unique_id!=="string"||!opaque.test(doc.file_unique_id)||typeof doc.file_name!=="string"||!/\.pdf$/i.test(doc.file_name)||doc.mime_type!=="application/pdf")return false;
 const title=trimTitle(doc.file_name);
 if(!title)return false;
 const status=await d.add({file_id:doc.file_id,unique_id:doc.file_unique_id,title,size:typeof doc.file_size==="number"&&Number.isSafeInteger(doc.file_size)&&doc.file_size>0?doc.file_size:null,source_url:source(m)});
 if(status==="closed")return false;
 await send(status==="added"?"✅ حُفظت مسودة: "+title:"↩️ موجود مسبقاً: "+title);return true
}
