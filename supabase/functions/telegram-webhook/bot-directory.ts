// Only called after the authenticated webhook verifies the bot identity.
export const DIRECTORY_NOTICE = "🔔 نحفظ معرّف تيليجرام واليوزرنيم المتاح من محادثتك الخاصة لتشغيل البوت. نحسب الوصول من الروابط المشتركة ضمن إحصاءات النمو، بدون تخزين نص المحادثة أو الكروب. الإشعارات العامة اختيارية: /notify_on للتفعيل و /notify_off للإيقاف.";
type BotActor = { telegramId: number; username: string|null; isStart:boolean; noticeChoice:boolean|null; noticeStatus:boolean; regularStart:boolean };
type Actor = {id?:unknown;is_bot?:unknown;username?:unknown};
type Message = {chat?:{id?:unknown;type?:unknown};from?:Actor;text?:unknown};
type Update = {message?:Message;callback_query?:{from?:Actor;message?:Message}};
export function directoryActor(update: unknown): BotActor|null {
  if (!update || typeof update!=="object") return null;
  const u=update as Update;
  const callback=u.callback_query;
  const message=callback ? callback.message : u.message;
  const actor=callback ? callback.from : message?.from;
  const id=actor?.id;
  if(message?.chat?.type!=="private" || actor?.is_bot===true || typeof id!=="number" ||
     !Number.isSafeInteger(id)||id<=0||message.chat.id!==id) return null;
  const username=typeof actor?.username==="string" && /^[A-Za-z0-9_]{1,32}$/.test(actor.username) ? actor.username : null;
  const input=!callback && typeof message.text==="string" ? message.text.trim() : "";
  const isStart=/^\/start(?:@[A-Za-z0-9_]+)?(?:\s|$)/i.test(input);
  const regularStart=/^\/start(?:@[A-Za-z0-9_]+)?$/i.test(input);
  const noticeChoice=/^\/notify_on(?:@[A-Za-z0-9_]+)?$/i.test(input)?true:
    /^\/notify_off(?:@[A-Za-z0-9_]+)?$/i.test(input)?false:null;
  const noticeStatus=/^\/notifications(?:@[A-Za-z0-9_]+)?$/i.test(input);
  return {telegramId:id,username,isStart,regularStart,noticeChoice,noticeStatus};
}
type Recorded = {recorded:boolean;new?:boolean;notices_enabled?:boolean};
type Deps = { record:(actor:BotActor)=>Promise<Recorded>; tg:(method:string,body:unknown)=>Promise<unknown> };
export async function handleBotDirectory(update:unknown,deps:Deps):Promise<boolean>{
  const actor=directoryActor(update);
  if(!actor)return false;
  let state:Recorded|null=null;
  try{state=await deps.record(actor);}catch{ /* Existing bot flows remain usable if storage is temporarily unavailable. */ }
  const send=(text:string)=>deps.tg("sendMessage",{chat_id:actor.telegramId,text,disable_web_page_preview:true});
  if(actor.noticeChoice!==null || actor.noticeStatus){
    if(!state?.recorded){await send("تعذّر حفظ أو قراءة إعداد الإشعارات حالياً. جرّب مرة ثانية.");return true;}
    await send((state.notices_enabled?"✅ الإشعارات العامة مفعّلة.":"🔕 الإشعارات العامة متوقفة.")+"\n/notify_on للتفعيل و /notify_off للإيقاف.");
    return true;
  }
  if(state?.recorded && (state.new || actor.regularStart)){
    try { await send(DIRECTORY_NOTICE); } catch { /* Never block the requested bot action. */ }
  }
  return false;
}
