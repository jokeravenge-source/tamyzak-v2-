import { TAMAYZAK_BOT_USERNAME } from "../_shared/telegram-gateway.ts";

export const SUPPORT_MENU = "💬 الدعم الفني";
export const SUPPORT_PROMPT =
  "💬 الدعم الفني لتميّزك\n\nاكتب مشكلتك برسالة واحدة ردّاً على هذه الرسالة. راح نوصل كلامك ومعرّف حسابك بالتليغرام إلى مسؤول الدعم حتى يگدر يتواصل وياك.\n\nلا ترسل كلمة مرور أو رمز دخول أو معلومات حساسة.\nللإلغاء اكتب /cancel أو /options.";
const MAX_LENGTH = 2000;
const MAX_AGE = 30 * 60;
type Message = {
  chat?: {id?: unknown; type?: unknown};
  from?: {id?: unknown; username?: unknown; is_bot?: unknown};
  date?: unknown;
  text?: unknown;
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

export async function handleSupport(update: unknown, d: Deps): Promise<boolean> {
  if (!update || typeof update !== "object") return false;
  const m = (update as {message?: Message}).message;
  const id = m?.from?.id;
  if (!m || m.chat?.type !== "private" || !validId(id) || m.chat.id !== id || m.from?.is_bot !== false) return false;
  if (m.forward_origin || m.forward_from || m.forward_from_chat || m.forward_date || m.is_automatic_forward) return false;
  const input = typeof m.text === "string" ? m.text.trim() : "";
  const send = (text: string, reply_markup: unknown = d.menu) =>
    d.tg("sendMessage", {chat_id: id, text, disable_web_page_preview: true, reply_markup});
  if ([SUPPORT_MENU, "الدعم الفني", "/support", "/start support", "/support@" + TAMAYZAK_BOT_USERNAME].includes(input.toLowerCase())) {
    await send(SUPPORT_PROMPT, prompt);
    return true;
  }
  const previous = m.reply_to_message;
  const isSupportReply = previous?.text === SUPPORT_PROMPT &&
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
    ? "✅ وصلت مشكلتك للدعم الفني. راح يتواصل وياك المسؤول بالتليغرام."
    : "تعذّر إرسال مشكلتك للدعم حالياً. حاول مرة ثانية من زر الدعم الفني.");
  return true;
}
