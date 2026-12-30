// Enforce subscription only in the private student bot, never on the website.
import { BANK_MENU } from "./bank-menu.ts";
import { SUPPORT_MENU } from "./support-menu.ts";
import { isWeeklyPlannerCallback } from "./weekly-planner.ts";
import { isMcqAnswer, isMcqCallback } from "./mcq-practice.ts";
import { parseStudyCommand } from "./bot-study.ts";
import { quizAction, quizMembership, ownerCloseAction, quizBindRequest } from "./weekly-quiz.ts";
import { forwardedChannelId } from "../_shared/battle-channel-message.ts";

export const REQUIRED_CHANNELS = [
  { id: "@Tamayuzak", name: "تميّزك", url: "https://t.me/Tamayuzak" },
  { id: "@a6th_dhs", name: "6th DHS", url: "https://t.me/a6th_dhs" },
] as const;
const VERIFY = "✅ تحقّق من الاشتراك";
const SAFE_STUDY = new Set(["status", "finish", "sharing", "share_yes", "share_no"]);
const RETRY_KEYBOARD = {keyboard:[[{text:VERIFY}],[{text:"⏱ حالة سشني"},{text:"⏹ إنهاء السشن"}],[{text:SUPPORT_MENU}]],resize_keyboard:true,is_persistent:true};
type Gateway = (method:string,body:unknown)=>Promise<{ok:boolean;data:Record<string,unknown>|null;error?:string|null}>;
type Update = Parameters<typeof quizAction>[0];

export async function handleForcedJoin(update: Update, tg: Gateway): Promise<boolean> {
  // Ignore non-private, bot-origin, forged or unrelated callback updates.
  const cb = update?.callback_query;
  const message = cb?.message ?? update?.message;
  const player = cb?.from ?? message?.from;
  const id = player?.id;
  if (message?.chat?.type !== "private" || player?.is_bot || typeof id!=="number" ||
      !Number.isSafeInteger(id) || id<=0 || message.chat.id!==id) return false;
  const input = typeof message?.text==="string" ? message.text.trim() : "";
  let quiz:ReturnType<typeof quizAction> = null;
  try { quiz=quizAction(update); } catch { /* invalid old answer button cannot bypass checks */ }
  // Finishing a running quiz must not require another membership lookup.
  if (quiz?.mode==="answer" || isMcqAnswer(cb?.data)) return false;
  if (cb && !quiz && !isMcqCallback(cb.data) && !isWeeklyPlannerCallback(cb.data) && !(typeof cb.data === "string" && cb.data.startsWith("ce:"))) return false;
  // Retain owner-only control routes and account linking. Their own handlers still
  // enforce authentication, one-use codes and owner identity.
  if (!cb && (ownerCloseAction(update) || quizBindRequest(update) || forwardedChannelId(message)
      || /^\/quizbuttons(?:@[a-zA-Z0-9_]+)?$/.test(input)
      || /^[a-f0-9]{48}$/i.test(input) || ["/stop","/offers"].includes(input.toLowerCase()))) return false;
  const study=cb ? null : parseStudyCommand(input);
  if (study && SAFE_STUDY.has(study.action)) return false;
  // Query both authoritative Telegram membership statuses in parallel.
  const statuses = await Promise.all(REQUIRED_CHANNELS.map(async channel=>{
    try { return quizMembership(await tg("getChatMember",{chat_id:channel.id,user_id:id})); }
    catch { return "unavailable" as const; }
  }));
  const verified = statuses.every(s=>s==="member");
  const isVerify=!cb && [VERIFY,"تحقق من الاشتراك","تحقّق من الاشتراك","/verify","/start verify"].includes(input.toLowerCase());
  if (verified) {
    if (!isVerify) return false;
    await tg("sendMessage",{chat_id:id,text:"✅ تم التحقق من اشتراكك بالقناتين. اختار الخدمة اللي تحتاجها 👇",reply_markup:BANK_MENU});
    return true;
  }
  if (cb && typeof cb.id==="string") await tg("answerCallbackQuery",{callback_query_id:cb.id});
  const missing = REQUIRED_CHANNELS.filter((_,i)=>statuses[i]==="not_member");
  const unavailable = statuses.includes("unavailable");
  const channelLines=REQUIRED_CHANNELS.map((channel,i)=>(statuses[i]==="member"?"✅":statuses[i]==="not_member"?"🔔":"⏳")+" "+channel.name+"\n"+channel.url);
  const instruction=unavailable
    ? "تعذّر التأكد من إحدى القنوات حالياً. إذا مشترك بيهن جرّب التحقق بعد شويّة."
    : missing.length ? "اشترك بالقنوات المطلوبة حتى تستخدم البوت." : "تحقق من الاشتراك.";
  await tg("sendMessage",{chat_id:id,text:"🔒 الاشتراك بالقنوات مطلوب\n"+instruction+"\n\n"+channelLines.join("\n\n")+"\n\nبعد الاشتراك اضغط «تحقّق من الاشتراك».",disable_web_page_preview:true,reply_markup:RETRY_KEYBOARD});
  return true;
}
