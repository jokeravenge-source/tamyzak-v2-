import { TAMAYZAK_BOT_USERNAME } from "../_shared/telegram-gateway.ts";

export const SUPPORT_MENU = "💬 الدعم الفني";
export const SUPPORT_PROMPT =
  "💬 الدعم الفني لتميّزك\n\nاكتب مشكلتك برسالة واحدة ردّاً على هذه الرسالة. راح نوصل كلامك ومعرّف حسابك بالتليغرام إلى مسؤول الدعم حتى يرد عليك من البوت.\n\nلا ترسل كلمة مرور أو رمز دخول أو معلومات حساسة.\nللإلغاء اكتب /cancel أو /options.";
const LEGACY_SUPPORT_PROMPT = SUPPORT_PROMPT.replace("إلى مسؤول الدعم حتى يرد عليك من البوت.", "إلى مسؤول الدعم حتى يگدر يتواصل وياك.");
const MAX_LENGTH = 2000;
const MAX_AGE = 30 * 60;
type Message = {
  chat?: {id?: unknown; type?: unknown};
  from?: {id?: unknown; username?: unknown; is_bot?: unknown};
  date?: unknown;
  text?: unknown;
  entities?: { type?: unknown; offset?: unknown; length?: unknown; url?: unknown; user?: { id?: unknown } }[];
  reply_to_message?: Message;
  forward_origin?: unknown; forward_from?: unknown; forward_from_chat?: unknown;
  forward_date?: unknown; is_automatic_forward?: unknown;
};
type Gateway = (method: string, body: unknown) => Promise<{ok: boolean}>;
type Deps = {
  tg: Gateway;
  owner: () => Promise<number | null>;
  menu: {keyboard: {text: string}[][]};
  now?: () => number;
};
const validId = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;
const escapeHtml = (text: string) => text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const scrub = (text: string) => text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").trim();
const prompt = {force_reply: true, input_field_placeholder: "اكتب مشكلتك هنا"};
const REPORT_TITLE = "💬 طلب دعم فني جديد | تميّزك";
const REPORT_PREFIX = /^💬 طلب دعم فني جديد \| تميّزك\n\n👤 معرف الطالب: (?:@[A-Za-z0-9_]{1,32}|ما عنده يوزرنيم)\n🆔 Telegram ID: ([1-9][0-9]{0,15})\nافتح حساب الطالب\n\nالمشكلة:\n/u;
const fromBot = (m: Message | undefined, chatId: number): m is Message =>
  m?.from?.is_bot === true && typeof m.from.username === "string" &&
  m.from.username.toLowerCase() === TAMAYZAK_BOT_USERNAME.toLowerCase() &&
  m.chat?.type === "private" && m.chat.id === chatId &&
  !m.forward_origin && !m.forward_from && !m.forward_from_chat && !m.forward_date && !m.is_automatic_forward;

// The Telegram-provided original message must be a genuine bot report in the
// verified owner's private chat. The code and profile-link entities were
// created by the bot, outside the student-controlled problem text.
function reportRecipient(previous: Message): number | null {
  const body = typeof previous.text === "string" ? previous.text : "";
  const match = REPORT_PREFIX.exec(body);
  if (!match) return null;
  const id = Number(match[1]);
  if (!validId(id) || !Array.isArray(previous.entities)) return null;
  const codeOffset = body.indexOf("Telegram ID: ") + "Telegram ID: ".length;
  const linkOffset = body.indexOf("افتح حساب الطالب", codeOffset + match[1].length);
  const code = previous.entities.some(e => e && e.type === "code" && e.offset === codeOffset && e.length === match[1].length);
  const link = previous.entities.some(e => e && e.offset === linkOffset && e.length === "افتح حساب الطالب".length &&
    ((e.type === "text_link" && e.url === "tg://user?id=" + id) || (e.type === "text_mention" && e.user?.id === id)));
  return code && link ? id : null;
}

export async function handleSupport(update: unknown, d: Deps): Promise<boolean> {
  if (!update || typeof update !== "object") return false;
  const m = (update as {message?: Message}).message;
  const id = m?.from?.id;
  if (!m || m.chat?.type !== "private" || !validId(id) || m.chat.id !== id || m.from?.is_bot !== false) return false;
  if (m.forward_origin || m.forward_from || m.forward_from_chat || m.forward_date || m.is_automatic_forward) return false;
  const input = typeof m.text === "string" ? m.text.trim() : "";
  const send = (text: string, reply_markup: unknown = d.menu) =>
    d.tg("sendMessage", {chat_id: id, text, disable_web_page_preview: true, reply_markup});
  const previous = m.reply_to_message;
  if (fromBot(previous, id) && typeof previous.text === "string" && previous.text.startsWith(REPORT_TITLE)) {
    let owner: number | null = null;
    try { owner = await d.owner(); } catch { /* fail closed */ }
    if (owner !== id) return false;
    const target = reportRecipient(previous);
    if (!target || target === id) {
      await send("تعذّر تحديد الطالب من رسالة الدعم. ردّ على رسالة دعم أصلية من البوت.");
      return true;
    }
    const answer = scrub(input);
    if (typeof m.text !== "string" || !answer || answer.length > MAX_LENGTH ||
        answer.startsWith("/") || /\b[a-f0-9]{48}\b/i.test(answer) ||
        d.menu.keyboard.flat().some(button => button.text === answer)) {
      await send("اكتب ردّك كنص من حرف إلى ٢٠٠٠ حرف، بدون أوامر أو رموز الدخول، على رسالة الدعم الأصلية.");
      return true;
    }
    let delivered = false;
    try {
      const result = await d.tg("sendMessage", {
        chat_id: target, text: "💬 رد الدعم الفني | تميّزك\n\n" + answer,
        disable_web_page_preview: true,
      });
      delivered = result.ok === true;
    } catch { /* do not send to another recipient or expose private details */ }
    await send(delivered ? "✅ تم إرسال ردّك للطالب من بوت تميّزك."
      : "تعذّر إرسال ردّك للطالب. تحقق من إمكانية مراسلته بالبوت.");
    return true;
  }
  if ([SUPPORT_MENU, "الدعم الفني", "/support", "/start support", "/support@" + TAMAYZAK_BOT_USERNAME].includes(input.toLowerCase())) {
    await send(SUPPORT_PROMPT, prompt);
    return true;
  }
  const isSupportReply = (previous?.text === SUPPORT_PROMPT || previous?.text === LEGACY_SUPPORT_PROMPT) &&
    previous.from?.is_bot === true &&
    typeof previous.from?.username === "string" &&
    previous.from.username.toLowerCase() === TAMAYZAK_BOT_USERNAME.toLowerCase() &&
    previous.chat?.id === id && previous.chat?.type === "private";
  if (!isSupportReply) return false;
  if (["/cancel", "/cancel@" + TAMAYZAK_BOT_USERNAME].includes(input.toLowerCase())) {
    await send("تم إلغاء رسالة الدعم. تكدر ترجع بأي وقت.");
    return true;
  }
  // Do not swallow other commands or menu taps. Never send connection codes.
  if (input.startsWith("/") || d.menu.keyboard.flat().some(button => button.text === input)) return false;
  const now = Math.floor((d.now?.() ?? Date.now()) / 1000);
  if (typeof previous.date !== "number" || !Number.isFinite(previous.date) ||
      previous.date > now + 60 || now - previous.date > MAX_AGE) {
    await send("انتهت صلاحية طلب الدعم. اضغط الدعم الفني مرة ثانية حتى تكتب مشكلتك.");
    return true;
  }
  const problem = scrub(input);
  if (typeof m.text !== "string" || problem.length < 3 || problem.length > MAX_LENGTH ||
      /\b[a-f0-9]{48}\b/i.test(problem)) {
    await send("اكتب المشكلة كنص من ٣ إلى ٢٠٠٠ حرف، بدون رموز الدخول. اضغط الدعم الفني وحاول مرة ثانية.");
    return true;
  }

  let delivered = false;
  try {
    // Only the server-side verified owner lookup chooses the destination.
    const recipient = await d.owner();
    if (validId(recipient)) {
      const username = typeof m.from?.username === "string" && /^[A-Za-z0-9_]{1,32}$/.test(m.from.username)
        ? "@" + m.from.username : "ما عنده يوزرنيم";
      const report = "💬 <b>طلب دعم فني جديد | تميّزك</b>\n\n" +
        "👤 معرف الطالب: " + username + "\n" +
        "🆔 Telegram ID: <code>" + id + "</code>\n" +
        '<a href="tg://user?id=' + id + '">افتح حساب الطالب</a>\n\n' +
        "<b>المشكلة:</b>\n" + escapeHtml(problem);
      const result = await d.tg("sendMessage", {
        chat_id: recipient, text: report, parse_mode: "HTML",
        disable_web_page_preview: true, protect_content: true,
      });
      delivered = result.ok === true;
    }
  } catch { /* never log student text or send to an alternate destination */ }
  await send(delivered
    ? "✅ وصلت مشكلتك للدعم الفني. راح يوصلك الرد من بوت تميّزك."
    : "تعذّر إرسال مشكلتك للدعم حالياً. حاول مرة ثانية من زر الدعم الفني.");
  return true;
}
