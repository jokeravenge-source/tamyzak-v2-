/** The existing webhook calls this only after validating Telegram's secret and bot identity. */
type Message = {
  chat?: { id?: number; type?: string };
  from?: { id?: number; is_bot?: boolean; username?: string };
  text?: string;
  message_id?: number;
};
type Update = {
  message?: Message;
  callback_query?: { id?: string; from?: Message["from"]; message?: Message; data?: string };
};
type Gateway = (method: string, body: unknown) => Promise<{ ok: boolean; data: Record<string, unknown> | null; error?: string | null }>;
type Dependencies = {
  tg: Gateway;
  testerTelegramId?: string;
  testerBindCode?: string;
  testerBindUsername?: string;
  bindTester?: (player: number) => Promise<{ data: unknown; error: unknown }>;
  step: (args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
};

const CHANNEL = "@Tamayuzak";
const CHANNEL_URL = "https://t.me/Tamayuzak";
const choices = ["A", "B", "C", "D"];
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const slugPattern = "[a-z0-9_]{1,40}";
const answerPattern = new RegExp("^tq:a:(" + UUID + "):([0-9]{1,2}):([0-3])$");
const otherPattern = new RegExp("^tq:([sb]):(" + slugPattern + "|-)$");
const startPattern = new RegExp("^/start(?:@[a-zA-Z0-9_]+)?[ \\t]+tq_(" + slugPattern + ")$");
const quizPattern = new RegExp("^/(quiz|quizboard)(?:@[a-zA-Z0-9_]+)?(?:[ \\t]+(" + slugPattern + "))?$");

type Action = {
  chat: number; player: number; mode: "start" | "board" | "answer";
  slug?: string; attempt?: string; position?: number; choice?: number;
  callback?: string; originalMessage?: number;
};

function privatePlayer(message: Message | undefined, user: Message["from"]): number | null {
  const id = user?.id;
  return message?.chat?.type === "private" && id === message.chat.id && Number.isSafeInteger(id)
    && (id ?? 0) > 0 && !user?.is_bot ? id! : null;
}

export function quizAction(update: Update): Action | null {
  const cb = update?.callback_query;
  if (cb) {
    const player = privatePlayer(cb.message, cb.from);
    if (!player || typeof cb.id !== "string" || typeof cb.data !== "string") return null;
    const originalMessage = cb.message?.message_id;
    const answer = answerPattern.exec(cb.data);
    if (answer) return { chat: player, player, mode: "answer", attempt: answer[1],
      position: Number(answer[2]), choice: Number(answer[3]), callback: cb.id, originalMessage };
    const other = otherPattern.exec(cb.data);
    if (other) return { chat: player, player, mode: other[1] === "s" ? "start" : "board",
      slug: other[2] === "-" ? undefined : other[2], callback: cb.id, originalMessage };
    return null;
  }
  const m = update?.message;
  const player = privatePlayer(m, m?.from);
  if (!player || typeof m?.text !== "string") return null;
  const start = startPattern.exec(m.text.trim());
  if (start) return { chat: player, player, mode: "start", slug: start[1] };
  const quiz = quizPattern.exec(m.text.trim());
  return quiz ? { chat: player, player, mode: quiz[1] === "quiz" ? "start" : "board", slug: quiz[2] } : null;
}

export function quizMembership(result: {ok: boolean; data: Record<string, unknown> | null}): "member" | "not_member" | "unavailable" {
  if (!result.ok || !result.data?.result || typeof result.data.result !== "object") return "unavailable";
  const member = result.data.result as { status?: string; is_member?: boolean };
  if (["creator","administrator","member"].includes(member.status ?? "") ||
      (member.status === "restricted" && member.is_member === true)) return "member";
  if (["left","kicked","restricted"].includes(member.status ?? "")) return "not_member";
  return "unavailable";
}

type Question = { state: "question"; attempt: string; title: string; slug: string; position: number;
  total: number; stem: string; options: string[]; limit_seconds: number };
type Completed = { state: "completed"; title: string; slug: string; score: number; total: number; elapsed_ms: number; alias: string };
type Board = { state: "board"; title: string; total: number; rank: number | null;
  winners: { place: number; alias: string; correct_count: number; elapsed_ms: number }[] };

function formatTime(ms: number) {
  const n = Math.max(0, Math.floor(ms));
  const seconds = Math.floor(n / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
    + "." + String(n % 1000).padStart(3, "0");
}

export function formatQuizSnapshot(data: unknown): { text: string; reply_markup?: unknown } {
  const state = (data as {state?: string} | null)?.state;
  if (state === "question") {
    const q = data as Question;
    const duration = q.position === 0 ? " • " + Math.ceil(q.limit_seconds / 60) + " دقيقة للمحاولة كلها" : "";
    return {
      text: q.title + "\nسؤال " + (q.position + 1) + " / " + q.total + duration + "\n\n" + q.stem + "\n\n"
        + q.options.map((option,i) => choices[i] + ". " + option).join("\n"),
      reply_markup: { inline_keyboard: [choices.map((label, i) => ({
        text: label, callback_data: "tq:a:" + q.attempt + ":" + q.position + ":" + i,
      }))] },
    };
  }
  if (state === "completed") {
    const r = data as Completed;
    return { text: "✅ خلّصت " + r.title + "\nالدرجة: " + r.score + " / " + r.total
      + "\nالوقت: " + formatTime(r.elapsed_ms) + "\nاسم الترتيب: " + r.alias
      + "\nالترتيب يظهر بعد إغلاق المسابقة.",
      reply_markup: { inline_keyboard: [[{ text: "🏅 الترتيب", callback_data: "tq:b:" + r.slug }]] } };
  }
  if (state === "board") {
    const r = data as Board;
    const rows = r.winners.map(w => w.place + ". " + w.alias + " · " + w.correct_count + " / " + r.total
      + " · " + formatTime(w.elapsed_ms));
    return { text: "🏅 " + r.title + "\n" + (rows.length ? rows.join("\n") : "ماكو محاولات مكتملة.")
      + (r.rank === null ? "" : "\n\nمركزك: " + r.rank) };
  }
  if (state === "stale") return { text: "هذا السؤال إجابته مسجّلة أو انتهى. أرسل /quiz حتى ترجع للسؤال الحالي." };
  if (state === "expired") return { text: "⏳ انتهى وقت محاولتك. الترتيب يحتسب المحاولات المكتملة فقط." };
  if (state === "not_closed") return { text: "النتائج تظهر بعد إغلاق المسابقة." };
  return { text: "ماكو مسابقة مفتوحة بهالرابط حاليًا." };
}

// This capability is sent only in the owner's already verified Saved Messages.
// Never log the token or turn a mutable username alone into tester privilege.
const bindPattern = /^\/start(?:@[a-zA-Z0-9_]+)?[ \t]+tqbind_([A-Za-z0-9_-]{32,48})$/;
export function quizBindRequest(update: Update): { player: number; username: string; code: string } | null {
  const m = update?.message;
  const player = privatePlayer(m, m?.from);
  if (!player || typeof m?.text !== "string") return null;
  const found = bindPattern.exec(m.text.trim());
  if (!found) return null;
  return { player, username: m.from?.username?.toLowerCase() ?? "", code: found[1] };
}

export function validQuizBind(request: ReturnType<typeof quizBindRequest>, username?: string, code?: string): boolean {
  if (!request || !username || !code || !/^[A-Za-z0-9_-]{32,48}$/.test(code)
      || !/^[a-zA-Z0-9_]{5,32}$/.test(username)
      || request.username !== username.toLowerCase() || request.code.length !== code.length) return false;
  let difference = 0;
  for (let i = 0; i < code.length; i++) difference |= request.code.charCodeAt(i) ^ code.charCodeAt(i);
  return difference === 0;
}

export function quizTester(player: number, configuredId: string | undefined): boolean {
  const id = configuredId?.trim();
  return Boolean(id && /^[1-9][0-9]{0,15}$/.test(id) && Number.isSafeInteger(player) && String(player) === id);
}

export async function handleWeeklyQuiz(update: Update, dependencies: Dependencies): Promise<boolean> {
  const {tg,step,testerTelegramId,testerBindCode,testerBindUsername,bindTester} = dependencies;
  const binding = quizBindRequest(update);
  if (binding) {
    const result = !testerTelegramId && bindTester && validQuizBind(binding,testerBindUsername,testerBindCode)
      ? await bindTester(binding.player) : null;
    if (!result?.error && result?.data === true) {
      await tg("sendMessage", { chat_id: binding.player, text: "✅ تفعّل وصولك للاختبار الخاص. محاولتك ما تدخل بنتائج المسابقة العامة." });
    } else {
      await tg("sendMessage", { chat_id: binding.player, text: "رابط التحقّق الخاص غير صالح أو استُخدم من قبل." });
    }
    return true;
  }
  const action = quizAction(update);
  if (!action) return false;
  // Acknowledge immediately; answer commits and duplicate protection remain server-side.
  const ack = action.callback ? tg("answerCallbackQuery", { callback_query_id: action.callback }) : null;
  const reply = (text: string, reply_markup?: unknown) =>
    tg("sendMessage", { chat_id: action.chat, text, ...(reply_markup ? {reply_markup} : {}) });
  try {
    // At entry and on return to the competition, query the official membership status.
    // Rechecking on every timed answer would add avoidable external latency to scores.
    if (action.mode !== "answer") {
      const status = quizMembership(await tg("getChatMember", { chat_id: CHANNEL, user_id: action.player }));
      if (status === "unavailable") {
        await reply("تعذّر التحقّق من الاشتراك، جرّب مرة ثانية.");
        return true;
      }
      if (status === "not_member") {
        await reply("أول شي اشترك بقناة تميّزك، بعدها اضغط تحقّق.", {
          inline_keyboard: [[{ text: "📢 اشترك بالقناة", url: CHANNEL_URL }], [
            { text: action.mode === "board" ? "تحقّق واعرض النتائج" : "تحقّق وابدأ", callback_data: "tq:" + (action.mode === "board" ? "b" : "s") + ":" + (action.slug ?? "-") },
          ]],
        });
        return true;
      }
    }
    const {data,error} = await step({ _player: action.player, _mode: action.mode, _slug: action.slug ?? null,
      _attempt: action.attempt ?? null, _position: action.position ?? null, _choice: action.choice ?? null,
      _allow_test: quizTester(action.player, testerTelegramId) });
    if (error || data === null) {
      await reply("تعذّر تحميل المسابقة حاليًا. جرّب /quiz مرة ثانية.");
      return true;
    }
    const message = formatQuizSnapshot(data);
    const state = (data as {state?: string})?.state;
    if (action.mode === "answer" && action.originalMessage && (state === "question" || state === "completed")) {
      const edit = await tg("editMessageText", { chat_id: action.chat, message_id: action.originalMessage,
        ...message, reply_markup: message.reply_markup ?? { inline_keyboard: [] } });
      if (!edit.ok && !edit.error?.includes("message is not modified")) await reply(message.text, message.reply_markup);
    } else {
      await reply(message.text, message.reply_markup);
    }
    return true;
  } finally {
    await ack;
  }
}
