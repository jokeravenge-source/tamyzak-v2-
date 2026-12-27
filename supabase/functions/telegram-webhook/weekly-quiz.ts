/** The existing webhook calls this only after validating Telegram's secret and bot identity. */
type Message = {
  chat?: { id?: number; type?: string };
  from?: { id?: number; is_bot?: boolean; username?: string; first_name?: string; last_name?: string };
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
  inlineCallbacks?: boolean;
  attemptLookup?: {
    aliasFor: (owner: number, attempt: string) => Promise<string | null>;
    byPrefix: (owner: number, prefix: string) => Promise<string[]>;
  };
  // Private, best-effort metadata write. Never affects quiz scoring or public aliases.
  captureIdentity?: (attempt: string, player: number, displayName: string | null, username: string | null) => Promise<unknown>;
  verifiedOwner?: (player: number) => Promise<boolean>;
  closePublicRound?: (slug: string) => Promise<boolean>;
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


const humanAnswerPattern = /^([A-D]) · سؤال ([1-9]|[12][0-9]|30) · ([a-f0-9]{4,12})$/;
const numericAnswerPattern = /^([A-D]) \| Q([1-9]|[12][0-9]|30) \| Round ([0-9]{5,15})$/;

// A native reply button sends its visible text. Decimal round numbers preserve
// the unique attempt prefix, but avoid mixed Arabic/Latin hex identifiers.
function roundNumber(code: string): string {
  const width = (16 ** code.length - 1).toString().length;
  return parseInt(code, 16).toString().padStart(width, "0");
}
function attemptCodeFromRound(number: string): string | undefined {
  for (let length=4;length<=12;length++) {
    if ((16 ** length - 1).toString().length !== number.length) continue;
    const value = Number(number);
    if (!Number.isSafeInteger(value) || value >= 16 ** length) return undefined;
    const code = value.toString(16).padStart(length,"0");
    return roundNumber(code) === number ? code : undefined;
  }
  return undefined;
}
const closePattern = new RegExp("^/quizclose(?:@[a-zA-Z0-9_]+)?[ \\t]+(" + slugPattern + ")(?:[ \\t]+(confirm))?$");
const replyAnswerPattern = /^([A-D])([1-9]|[12][0-9]|30)·([A-Za-z0-9_-]{22})$/;
const replyVerifyPattern = new RegExp("^(تحقّق وابدأ|تحقّق واعرض النتائج) · (" + slugPattern + "|-)$");
const REMOVE_KEYBOARD = {remove_keyboard:true};
const UUID_FULL = new RegExp("^" + UUID + "$");

function encodeAttempt(uuid: string): string {
  if (!UUID_FULL.test(uuid)) throw Error("Invalid stored quiz attempt ID");
  const bytes = (uuid.replace(/-/g,"").match(/../g) ?? []).map(value=>parseInt(value,16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}

function decodeAttempt(token: string): string | null {
  const binary = atob(token.replace(/-/g,"+").replace(/_/g,"/")+"==");
  if (binary.length !== 16) return null;
  const flat = [...binary].map(c=>c.charCodeAt(0).toString(16).padStart(2,"0")).join("");
  const uuid = flat.slice(0,8)+"-"+flat.slice(8,12)+"-"+flat.slice(12,16)+"-"+flat.slice(16,20)+"-"+flat.slice(20);
  return encodeAttempt(uuid) === token ? uuid : null;
}

function answerKeyboard(code: string, position: number) {
  if (!/^[a-f0-9]{4,12}$/.test(code)) throw Error("Invalid displayed quiz round code");
  const labels = choices.map(choice => ({text:choice + " | Q" + (position+1) + " | Round " + roundNumber(code)}));
  return {keyboard:[[labels[0],labels[1]],[labels[2],labels[3]]], resize_keyboard:true};
}

type Action = {
  chat: number; player: number; mode: "start" | "board" | "answer";
  slug?: string; attempt?: string; attemptCode?: string; position?: number; choice?: number;
  callback?: string; originalMessage?: number;
};

function privatePlayer(message: Message | undefined, user: Message["from"]): number | null {
  const id = user?.id;
  return message?.chat?.type === "private" && id === message.chat.id && Number.isSafeInteger(id)
    && (id ?? 0) > 0 && !user?.is_bot ? id! : null;
}

function identityText(value: unknown): string {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim()
    : "";
}

// Only use the authenticated Telegram actor, not message text, message sender
// on a callback, contact fields or a mutable website profile. The ID must
// still match the already validated private chat/action.
export function quizAttemptIdentity(update: Update, player: number): {displayName: string | null; username: string | null} | null {
  const callback = update?.callback_query;
  const actor = callback ? callback.from : update?.message?.from;
  const message = callback ? callback.message : update?.message;
  if (privatePlayer(message,actor) !== player) return null;
  const name = [identityText(actor?.first_name),identityText(actor?.last_name)].filter(Boolean).join(" ");
  const displayName = Array.from(name).slice(0,160).join("") || null;
  const username = typeof actor?.username === "string" && /^[A-Za-z0-9_]{1,32}$/.test(actor.username)
    ? actor.username : null;
  return {displayName,username};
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
  const input = m.text.trim();
  const numeric = numericAnswerPattern.exec(input);
  if (numeric) {
    const code = attemptCodeFromRound(numeric[3]);
    return code ? {chat:player,player,mode:"answer",attemptCode:code,
      position:Number(numeric[2])-1,choice:choices.indexOf(numeric[1])} : null;
  }
  const human = humanAnswerPattern.exec(input);
  if (human) return {chat:player, player, mode:"answer", attemptCode:human[3],
    position:Number(human[2])-1, choice:choices.indexOf(human[1])};
  const button = replyAnswerPattern.exec(input);
  if (button) {
    const attempt = decodeAttempt(button[3]);
    return attempt ? {chat:player, player, mode:"answer", attempt,
      position:Number(button[2])-1, choice:choices.indexOf(button[1])} : null;
  }
  const verify = replyVerifyPattern.exec(input);
  if (verify) return {chat:player, player, mode:verify[1] === "تحقّق وابدأ" ? "start" : "board",
    slug:verify[2] === "-" ? undefined : verify[2]};
  const start = startPattern.exec(input);
  if (start) return { chat: player, player, mode: "start", slug: start[1] };
  const quiz = quizPattern.exec(input);
  return quiz ? { chat: player, player, mode: quiz[1] === "quiz" ? "start" : "board", slug: quiz[2] } : null;
}


export function uniqueAttempt(matches: string[] | undefined): string | undefined {
  return matches?.length === 1 && UUID_FULL.test(matches[0]) ? matches[0] : undefined;
}

export async function chooseAttemptCode(lookup: Dependencies["attemptLookup"], player: number, attempt: string): Promise<string | undefined> {
  if (!lookup) return undefined;
  const alias = await lookup.aliasFor(player,attempt);
  const code = /^Player ([a-f0-9]{12})$/.exec(alias ?? "")?.[1];
  if (!code) return undefined;
  // Always include past and closed attempts in the owner-scoped lookup. Seen
  // buttons can never silently become an answer in a different round.
  for (let length=4;length<=code.length;length++) {
    const prefix = code.slice(0,length);
    const matches = await lookup.byPrefix(player,prefix);
    if (uniqueAttempt(matches) === attempt) return prefix;
  }
  // Full-alias collision: do not fall back to publishing a raw attempt ID.
  return undefined;
}

export function ownerCloseAction(update: Update): { player: number; slug: string; confirmed: boolean } | null {
  const m = update?.message;
  const player = privatePlayer(m,m?.from);
  if (!player || typeof m?.text !== "string") return null;
  const input = closePattern.exec(m.text.trim());
  return input ? {player,slug:input[1],confirmed:input[2] === "confirm"} : null;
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

export function formatQuizSnapshot(data: unknown, inline = true, code?: string): { text: string; reply_markup?: unknown } {
  const state = (data as {state?: string} | null)?.state;
  if (state === "choose_language") {
    const r = data as {slug:string;title:string;total:number;limit_seconds:number};
    const url = "https://t.me/sovforcejoin_bot?start=tq_" + r.slug;
    return {text:r.title+"\n"+r.total+" سؤال لكل منهج • "+Math.ceil(r.limit_seconds/60)+" دقيقة أو لوقت غلق التحدي، أيهما أقرب.\nاختار منهج واحد، الترتيب مشترك والمحاولة واحدة فقط.",
      reply_markup:{inline_keyboard:[
        [{text:"🇮🇶 ابدأ المنهج العربي",url:url+"_ar"}],
        [{text:"🇬🇧 Start English",url:url+"_en"}],
      ]}};
  }
  if (state === "question") {
    const q = data as Question & {quiz_language?:string};
    const duration = q.position === 0 ? " • " + Math.ceil(q.limit_seconds / 60) + " دقيقة للمحاولة كلها" + (q.quiz_language ? " أو لوقت غلق التحدي، أيهما أقرب" : "") : "";
    return {
      text: q.title + "\nسؤال " + (q.position + 1) + " / " + q.total + duration + "\n\n" + q.stem + "\n\n"
        + q.options.map((option,i) => choices[i] + ". " + option).join("\n"),
      reply_markup: inline ? { inline_keyboard: [choices.map((label, i) => ({
        text: label, callback_data: "tq:a:" + q.attempt + ":" + q.position + ":" + i,
      }))] } : code ? answerKeyboard(code,q.position) : REMOVE_KEYBOARD,
    };
  }
  if (state === "completed") {
    const r = data as Completed;
    return { text: "✅ خلّصت " + r.title + "\nالدرجة: " + r.score + " / " + r.total
      + "\nالوقت: " + formatTime(r.elapsed_ms) + "\nاسم الترتيب: " + r.alias
      + "\nالترتيب يظهر بعد إغلاق المسابقة." + (inline ? "" : "\n/quizboard " + r.slug),
      reply_markup: inline ? { inline_keyboard: [[{ text: "🏅 الترتيب", callback_data: "tq:b:" + r.slug }]] } : REMOVE_KEYBOARD };
  }
  if (state === "board") {
    const r = data as Board;
    const rows = r.winners.map(w => w.place + ". " + w.alias + " · " + w.correct_count + " / " + r.total
      + " · " + formatTime(w.elapsed_ms));
    return { text: "🏅 " + r.title + "\n" + (rows.length ? rows.join("\n") : "ماكو محاولات مكتملة.")
      + (r.rank === null ? "" : "\n\nمركزك: " + r.rank) };
  }
  if (state === "stale") return { text: "هذا السؤال إجابته مسجّلة أو انتهى. ارجع لرابط الجولة حتى تستأنف محاولتك." };
  if (state === "expired") return { text: "⏳ انتهى وقت محاولتك. الترتيب يحتسب المحاولات المكتملة فقط.", ...(inline ? {} : {reply_markup:REMOVE_KEYBOARD}) };
  if (state === "not_closed") return { text: "النتائج تظهر بعد إغلاق المسابقة." };
  return { text: "ماكو مسابقة مفتوحة بهالرابط حاليًا.", ...(inline ? {} : {reply_markup:REMOVE_KEYBOARD}) };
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
  const {tg,step,testerTelegramId,testerBindCode,testerBindUsername,bindTester,attemptLookup,
    verifiedOwner,closePublicRound,captureIdentity} = dependencies;
  // Owner-only harmless callback probe. Never invokes the scoring RPC or changes a round.
  const probeMessage = update?.message;
  const probeCallback = update?.callback_query;
  const probePlayer = probeCallback?.data === "tq:probe"
    ? privatePlayer(probeCallback.message, probeCallback.from)
    : /^\/quizbuttons(?:@[a-zA-Z0-9_]+)?$/.test(probeMessage?.text?.trim() ?? "")
      ? privatePlayer(probeMessage, probeMessage?.from) : null;
  if (probePlayer) {
    const allowed = testerTelegramId !== undefined
      ? quizTester(probePlayer,testerTelegramId) : await verifiedOwner?.(probePlayer);
    if (!allowed) return true;
    if (probeCallback?.data === "tq:probe") {
      await tg("answerCallbackQuery",{callback_query_id:probeCallback.id});
      await tg("sendMessage",{chat_id:probePlayer,text:"✅ وصل ضغط الزر. الأزرار ذات المعرّفات المخفية تعمل."});
    } else {
      await tg("sendMessage",{chat_id:probePlayer,text:"اختبار الزر فقط، ما يأثّر على أي مسابقة.",reply_markup:{
        inline_keyboard:[[{text:"اختبر الزر A",callback_data:"tq:probe"}]]
      }});
    }
    return true;
  }
  const close = ownerCloseAction(update);
  if (close) {
    const say = (text: string) => tg("sendMessage",{chat_id:close.player,text});
    try {
      const allowed = testerTelegramId !== undefined
        ? quizTester(close.player,testerTelegramId) : await verifiedOwner?.(close.player);
      if (!allowed || !closePublicRound) {
        await say("هذا أمر خاص بصاحب المسابقة.");
      } else if (!close.confirmed) {
        await say("إذا تريد تسد الجولة العامة هسه، أرسل:\n/quizclose " + close.slug + " confirm");
      } else if (await closePublicRound(close.slug)) {
        await say("✅ سُدّت الجولة العامة. ما انرسل شي للقناة.\nتشوف النتائج من هنا: /quizboard " + close.slug);
      } else {
        await say("ماكو جولة عامة مفتوحة بهالاسم، أو هي مسدودة أصلًا. ما تغيّر شي.");
      }
    } catch {
      await say("تعذّر تأكيد حالة الإغلاق هسه. افحص الجولة قبل تكرار الأمر.");
    }
    return true;
  }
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
  // Native keyboard texts use ordinary message updates. Existing callback messages
  // can still be completed if the webhook already subscribes to callback_query.
  const inline = dependencies.inlineCallbacks === true || Boolean(action.callback);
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
        const label = action.mode === "board" ? "تحقّق واعرض النتائج" : "تحقّق وابدأ";
        if (inline) {
          await reply("أول شي اشترك بقناة تميّزك، بعدها اضغط تحقّق.", {
            inline_keyboard: [[{ text: "📢 اشترك بالقناة", url: CHANNEL_URL }], [
              { text: label, callback_data: "tq:" + (action.mode === "board" ? "b" : "s") + ":" + (action.slug ?? "-") },
            ]],
          });
        } else {
          const command = (action.mode === "board" ? "/quizboard" : "/quiz") + (action.slug ? " " + action.slug : "");
          await reply("اشترك أولاً بقناة تميّزك: " + CHANNEL_URL + "\nمن ترجع، اضغط تحقّق أو أرسل " + command + ".", {
            keyboard: [[{text:label + " · " + (action.slug ?? "-")}]], resize_keyboard:true, one_time_keyboard:true,
          });
        }
        return true;
      }
    }
    let targetAttempt = action.attempt;
    if (action.attemptCode) {
      const matches = await attemptLookup?.byPrefix(action.player,action.attemptCode);
      targetAttempt = uniqueAttempt(matches);
      if (!targetAttempt) {
        await reply("هذا الزر قديم أو ما عاد يميّز محاولة وحدة. افتح رابط جولتك مرة ثانية حتى تجيك الأزرار الحالية.");
        return true;
      }
    }
    const {data,error} = await step({ _player: action.player, _mode: action.mode, _slug: action.slug ?? null,
      _attempt: targetAttempt ?? null, _position: action.position ?? null, _choice: action.choice ?? null,
      _allow_test: quizTester(action.player, testerTelegramId) });
    if (error || data === null) {
      await reply("تعذّر تحميل المسابقة حاليًا. جرّب /quiz مرة ثانية.");
      return true;
    }
    const state = (data as {state?: string})?.state;
    // Capture at a confirmed entry/resume or the final timely answer. This is
    // separate from scoring; board-only, rejected and expired requests never
    // write identities. The database separately verifies attempt ownership and
    // excludes test-only rounds. Start this best-effort write after scoring, and
    // run it alongside UI delivery so it cannot delay a first question.
    const captureAttempt = action.mode === "start" && state === "question"
      ? (data as Question).attempt
      : action.mode === "answer" && state === "completed" ? targetAttempt : undefined;
    const identity = captureAttempt && UUID_FULL.test(captureAttempt) && captureIdentity
      ? quizAttemptIdentity(update,action.player) : null;
    // No raw identity or error details are logged or shown in chat.
    const capture = identity && captureAttempt && captureIdentity
      ? Promise.resolve().then(() => captureIdentity(captureAttempt,action.player,identity.displayName,identity.username))
        .catch(() => undefined)
      : null;
    try {
      let code: string | undefined;
      if (!inline && state === "question") {
        const id = (data as Question).attempt;
        code = action.attemptCode && id === targetAttempt ? action.attemptCode
          : await chooseAttemptCode(attemptLookup,action.player,id);
        if (!code) {
          await reply("تعذّر تجهيز أزرار قصيرة لهالمحاولة. افتح رابط الجولة حتى تستأنف.",REMOVE_KEYBOARD);
          return true;
        }
      }
      const message = formatQuizSnapshot(data,inline,code);
      if (captureIdentity && state === "question" && (data as Question).position === 0 && action.mode === "start") {
        message.text += "\n\n🔒 يُحفظ اسم حساب تليگرام ومعرّفه لإدارة التحدي فقط. الترتيب العام يبقى باسم مستعار.";
      }
      if (action.mode === "answer" && action.originalMessage && (state === "question" || state === "completed")) {
        const edit = await tg("editMessageText", { chat_id: action.chat, message_id: action.originalMessage,
          ...message, reply_markup: message.reply_markup ?? { inline_keyboard: [] } });
        if (!edit.ok && !edit.error?.includes("message is not modified")) await reply(message.text, message.reply_markup);
      } else {
        await reply(message.text, message.reply_markup);
      }
      return true;
    } finally {
      await capture;
    }
  } catch {
    await reply("تعذّر تأكيد هالخطوة هسه. افتح رابط الجولة حتى تستأنف بأمان.");
    return true;
  } finally {
    await ack;
  }
}
