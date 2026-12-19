import { callTelegramGateway, verifyTamayzakBotConnection } from "./telegram-gateway.ts";

const messages = {
  pause: "وكّفت مؤقّت الدراسة مؤقتًا. ارجع لتميّزك من تكون جاهز تكمل.",
  check_in: "وكف مؤقّت الدراسة للمتابعة. افتح تميّزك واضغط «متابعة» حتى تكمّل.",
  break: "خلص وقت التركيز وبلشت الاستراحة.",
  limit: "وصل مؤقّت الدراسة للحد الأقصى. افتح تميّزك حتى تحفظ جلستك.",
  saved: "انتهى المؤقّت وانحفظ وقت دراستك.",
  midnight: "وكف مؤقّت الدراسة بنص الليل بتوقيت بغداد وانحفظ وقتك تلقائيًا.",
  inactive: "وكف مؤقّت الدراسة بعد فترة من عدم النشاط وانحفظ وقتك تلقائيًا.",
  discarded: "انلغى مؤقّت الدراسة. تگدر تبدأ جلسة جديدة بتميّزك.",
};

type Stop = {
  id: number | string;
  telegram_id: number | string;
  reason: keyof typeof messages;
  claimed_at: string;
};
type Update = { telegram_message_id: number } | { resolved_at: null; next_attempt_at: string };
type UpdateQuery = PromiseLike<{ error: unknown }> & {
  eq(column: "id" | "resolved_at", value: Stop["id"]): UpdateQuery;
};
type DeliveryClient = {
  rpc(name: "claim_study_timer_telegram_stops"): PromiseLike<{ data: unknown; error: unknown }>;
  from(table: "study_timer_telegram_stops"): { update(values: Update): UpdateQuery };
};

export async function deliverStudyTimerStops(admin: DeliveryClient) {
  const { data, error } = await admin.rpc("claim_study_timer_telegram_stops");
  if (error) return { sent: 0, state: "queue_unavailable" };
  const stops = (data as Stop[] | null) ?? [];
  if (!stops.length) return { sent: 0, state: "idle" };

  const bot = await verifyTamayzakBotConnection();
  const results = await Promise.all(stops.map(async (stop) => {
    const storeResult = (update: Update) => admin.from("study_timer_telegram_stops")
      .update(update).eq("id", stop.id).eq("resolved_at", stop.claimed_at);
    const retry = (seconds: number) => storeResult({
      resolved_at: null,
      next_attempt_at: new Date(Date.now() + seconds * 1000).toISOString(),
    });
    if (!bot.ok) {
      await retry(300);
      return false;
    }

    const chatId = Number(stop.telegram_id);
    if (!Number.isSafeInteger(chatId) || chatId <= 0 || !Object.hasOwn(messages, stop.reason)) return false;
    const response = await callTelegramGateway("sendMessage", {
      chat_id: chatId,
      text: "⏱ مؤقّت تميّزك\n\n" + messages[stop.reason],
    });
    const messageId = (response.data?.result as { message_id?: unknown } | undefined)?.message_id;
    if (response.ok && typeof messageId === "number" && Number.isSafeInteger(messageId) && messageId > 0) {
      await storeResult({ telegram_message_id: messageId });
      return true;
    }
    if (Number(response.data?.error_code ?? response.status) === 429) {
      const delay = Number((response.data?.parameters as { retry_after?: unknown } | undefined)?.retry_after);
      await retry(Math.max(60, Number.isFinite(delay) ? delay : 60));
    }
    // Keep the claim when delivery is uncertain to avoid a second notification.
    return false;
  }));
  return { sent: results.filter(Boolean).length, state: bot.ok ? "processed" : "bot_unavailable" };
}
