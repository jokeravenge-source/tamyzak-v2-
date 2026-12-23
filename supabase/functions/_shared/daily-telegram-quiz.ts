// Pure, dependency-injected scheduler for the separately opt-in DHS daily quiz.
// Existing Telegram quiz rounds/RPCs handle answers, shuffling and ranking.
export const DHS_DAILY_QUIZ_CHANNEL = "@DHSSession";
const BOT = "sovforcejoin_bot";
const BAGHDAD_OFFSET_MS = 3 * 60 * 60 * 1000;
type Choice = { key: string; label: string };
type DailyPoll = { channel_id: string; poll_message_id: number; poll_id: string; options: Choice[] };
type StartResult = {
  channel_id: string; kind: "round" | "no_votes"; label: string | null;
  slug: string | null; voters: number; tie_count: number; duration_minutes: number;
};
type Outcome = { ok: boolean; data?: Record<string, unknown> | null; status?: number };
type Gateway = (method: string, body: unknown) => Promise<Outcome>;
type Dependencies = {
  rpc: (name: string, args: Record<string, unknown>) => Promise<unknown>;
  tg: Gateway;
  validateChannel: () => Promise<string | null>;
};

export function dailyQuizStage(now: number) {
  const t = new Date(now + BAGHDAD_OFFSET_MS);
  if (!Number.isFinite(t.getTime())) return null;
  const day = t.toISOString().slice(0, 10);
  const m = t.getUTCHours() * 60 + t.getUTCMinutes();
  if (m >= 1080 && m < 1085) return { day, phase: "poll" as const };
  if (m >= 1250 && m < 1259) return { day, phase: "close" as const };
  if (m >= 1260 && m < 1265) return { day, phase: "announce" as const };
  return null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
function isMessageId(v: unknown): v is number {
  return typeof v === "number" && Number.isSafeInteger(v) && v > 0;
}
function isChannelId(v: unknown): v is string {
  return typeof v === "string" && /^-[1-9]\d{0,15}$/.test(v) && Number.isSafeInteger(Number(v));
}
function choices(v: unknown): v is Choice[] {
  return Array.isArray(v) && v.length >= 2 && v.length <= 10 &&
    v.every(x => isRecord(x) && typeof x.key === "string" && /^[a-z0-9_]{1,32}$/.test(x.key) &&
      typeof x.label === "string" && [...x.label].length > 0 && [...x.label].length <= 100) &&
    new Set(v.map(x => x.key)).size === v.length && new Set(v.map(x => x.label)).size === v.length;
}
function verifyPollMessage(result: unknown, expectedChannel: string, options: Choice[]) {
  if (!isRecord(result) || !isMessageId(result.message_id) ||
      !isRecord(result.chat) || String(result.chat.id) !== expectedChannel ||
      !isRecord(result.poll)) return null;
  const poll = result.poll;
  if (typeof poll.id !== "string" || !poll.id || poll.is_anonymous !== true ||
      poll.is_closed !== false || poll.type !== "regular" || poll.allows_multiple_answers !== false ||
      !Array.isArray(poll.options) || poll.options.length !== options.length ||
      !poll.options.every((x, i) => isRecord(x) && x.text === options[i].label)) return null;
  return { message_id: result.message_id, poll_id: poll.id };
}

/** Accept only a verified closed single-choice anonymous poll with intact option-to-key mapping.
 * No vote or unknown/ambiguous poll must never be interpreted as option zero. */
export function verifiedPollVotes(result: unknown, expected: Pick<DailyPoll, "poll_id"|"options">): number[] | null {
  if (!isRecord(result) || result.id !== expected.poll_id || result.is_closed !== true ||
    result.is_anonymous !== true || result.type !== "regular" || result.allows_multiple_answers !== false ||
    !Array.isArray(result.options) || result.options.length !== expected.options.length ||
    typeof result.total_voter_count !== "number" || !Number.isSafeInteger(result.total_voter_count) || result.total_voter_count < 0) return null;
  const counts: number[] = [];
  for (const [i, item] of result.options.entries()) {
    if (!isRecord(item) || item.text !== expected.options[i].label ||
        typeof item.voter_count !== "number" || !Number.isSafeInteger(item.voter_count) ||
        item.voter_count < 0 || item.voter_count > 2147483647) return null;
    counts.push(item.voter_count);
  }
  if (counts.reduce((a,b) => a+b, 0) !== result.total_voter_count) return null;
  return counts;
}

export async function runDailyQuiz(now: number, deps: Dependencies) {
  const stage = dailyQuizStage(now);
  if (!stage) return "not_due";
  const { day, phase } = stage;
  // Preflight avoids repeated Telegram lookups after a slot settles.
  if (await deps.rpc("telegram_daily_quiz_needs_work", { _day: day, _phase: phase }) !== true) return "not_pending";
  // Resolve current channel and bot before making any state-changing RPC.
  const channel = await deps.validateChannel();
  if (!isChannelId(channel)) return "channel_unavailable";
  if (phase === "poll") {
    const selected = await deps.rpc("telegram_daily_quiz_claim_poll", { _day: day, _channel: channel });
    if (selected === null) return "poll_already_reserved_or_no_packs";
    if (!choices(selected)) throw new Error("daily_quiz_invalid_pack_options");
    // Manual stopPoll at 20:50. Server expiry is only an outage fallback.
    const autoClose = Math.floor(Date.parse(day + "T20:59:00+03:00") / 1000);
    const result = await deps.tg("sendPoll", {
      chat_id: channel,
      question: "🏆 تحدّي الليلة | " + day + "\nاختار مادة تحدّي MCQ الساعة ٩ مساءً. ينتهي التصويت ٨:٥٠ م بتوقيت بغداد. إذا تعادل اختياران نأخذ الأول بترتيب التصويت.",
      options: selected.map(({label}) => ({text: label})),
      is_anonymous: true, type: "regular", allows_multiple_answers: false,
      close_date: autoClose,
    });
    const receipt = result.ok ? verifyPollMessage(result.data?.result, channel, selected) : null;
    if (await deps.rpc("telegram_daily_quiz_record_poll", {
      _day: day, _channel: channel, _message_id: receipt?.message_id ?? null, _poll_id: receipt?.poll_id ?? null,
    }) !== true) throw new Error("daily_quiz_poll_receipt_not_recorded");
    return receipt ? "poll_open" : "poll_unconfirmed_no_retry";
  }
  if (phase === "close") {
    const claimed = await deps.rpc("telegram_daily_quiz_claim_close", { _day: day, _channel: channel });
    if (claimed === null) return "no_open_poll";
    if (!isRecord(claimed) || claimed.channel_id !== channel || !isMessageId(claimed.poll_message_id) ||
      typeof claimed.poll_id !== "string" || !claimed.poll_id || !choices(claimed.options)) throw new Error("daily_quiz_invalid_close_claim");
    const expected: DailyPoll = { channel_id: channel, poll_message_id: claimed.poll_message_id,
      poll_id: claimed.poll_id, options: claimed.options };
    const result = await deps.tg("stopPoll", { chat_id: channel, message_id: expected.poll_message_id });
    const votes = result.ok ? verifiedPollVotes(result.data?.result, expected) : null;
    if (await deps.rpc("telegram_daily_quiz_record_votes", { _day: day, _channel: channel, _votes: votes }) !== true)
      throw new Error("daily_quiz_vote_receipt_not_recorded");
    return votes === null ? "poll_result_unconfirmed" : votes.some(v => v > 0) ? "winner_ready" : "no_votes";
  }
  const result = await deps.rpc("telegram_daily_quiz_claim_announcement", { _day: day, _channel: channel });
  if (result === null) return "no_verified_poll_or_already_announced";
  if (!isRecord(result) || result.channel_id !== channel ||
      !["round", "no_votes"].includes(String(result.kind))) throw new Error("daily_quiz_invalid_announcement");
  const r = result as unknown as StartResult;
  let body: Record<string,unknown>;
  if (r.kind === "no_votes") {
    body = { chat_id: channel, text: "📊 تحدّي الليلة | " + day + "\nما وصلنا أي تصويت، لذلك ماكو تحدّي MCQ الليلة." };
  } else {
    if (typeof r.label !== "string" || !r.label || r.slug !== "dhs_" + day.replace(/-/g,"") ||
        !Number.isInteger(r.tie_count) || r.tie_count < 1 ||
        !Number.isInteger(r.voters) || r.voters < 1 ||
        !Number.isInteger(r.duration_minutes) || r.duration_minutes < 30 || r.duration_minutes > 180) throw new Error("daily_quiz_invalid_round");
    const end = new Date(Date.parse(day + "T21:00:00+03:00") + r.duration_minutes * 60000 + BAGHDAD_OFFSET_MS);
    const endTime = end.toISOString().slice(11,16);
    const link = "https://t.me/" + BOT + "?start=tq_" + r.slug;
    body = { chat_id: channel,
      text: "🏆 تحدّي الليلة بدأ! | " + day + "\n" + r.label + "\n"
        + "وقت التحدّي ٢١:٠٠–" + endTime + " بتوقيت بغداد.\n"
        + "١٥ سؤال MCQ، ١٥ دقيقة من أول سؤال، محاولة واحدة فقط لكل حساب. الترتيب حسب الأجوبة الصحيحة ثم الوقت."
        + (r.tie_count > 1 ? "\nتعادل أكثر من اختيار؛ اخترنا الأول حسب ترتيب التصويت المعلن." : "")
        + "\nالعب داخل بوت تميّزك. بعد الغلق تقدر تشوف الترتيب من البوت.",
      reply_markup: { inline_keyboard: [[{text: "ابدأ التحدّي", url: link}]] },
      link_preview_options: {is_disabled: true} };
  }
  const delivered = await deps.tg("sendMessage", body);
  const msg = delivered.data?.result;
  const messageId = delivered.ok && isRecord(msg) && isMessageId(msg.message_id) &&
    isRecord(msg.chat) && String(msg.chat.id) === channel ? msg.message_id : null;
  if (await deps.rpc("telegram_daily_quiz_record_announcement", { _day: day, _channel: channel, _message_id: messageId }) !== true)
    throw new Error("daily_quiz_announcement_receipt_not_recorded");
  return messageId ? "announced" : "announcement_unconfirmed_no_retry";
}
