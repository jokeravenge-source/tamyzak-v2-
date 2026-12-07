import { callTelegramGateway, verifyTamayzakBotConnection, type TelegramGatewayResult } from "./telegram-gateway.ts";

type Claim = {
  request_id: string;
  claimed_at: string;
  telegram_id: number | string;
  current_name: string | null;
  requested_name: string;
};

type Delivery =
  | { state: "sent"; sent_at: string; telegram_message_id: number }
  | { state: "pending"; next_attempt_at: string }
  | { state: "unknown" };

type DeliveryFilter = PromiseLike<{ error: unknown }> & {
  eq(column: "request_id" | "state" | "claimed_at", value: string): DeliveryFilter;
};

type DeliveryClient = {
  rpc(name: "claim_username_request_telegram"): PromiseLike<{ data: unknown; error: unknown }>;
  from(table: "username_request_telegram_deliveries"): { update(delivery: Delivery): DeliveryFilter };
};

function singleLineName(value: string | null) {
  return value?.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, " ").trim().slice(0, 160) || "بدون اسم";
}

function retryAfter(seconds: number): Delivery {
  return { state: "pending", next_attempt_at: new Date(Date.now() + seconds * 1000).toISOString() };
}

function deliveryResult(result: TelegramGatewayResult): Delivery {
  const messageId = (result.data?.result as { message_id?: unknown } | undefined)?.message_id;
  if (result.ok && typeof messageId === "number" && Number.isSafeInteger(messageId) && messageId > 0) {
    return { state: "sent", sent_at: new Date().toISOString(), telegram_message_id: messageId };
  }
  const errorCode = Number(result.data?.error_code ?? result.status);
  if (errorCode === 429) {
    const delay = Number((result.data?.parameters as { retry_after?: number } | undefined)?.retry_after ?? 60);
    return retryAfter(Math.max(60, Number.isFinite(delay) ? delay : 60));
  }
  // Telegram rejected these requests before delivery. Give the recipient time to reconnect.
  if (result.data?.ok === false && (errorCode === 400 || errorCode === 403)) return retryAfter(15 * 60);
  // Telegram has no idempotency key. An ambiguous result must not send the same request twice.
  return { state: "unknown" };
}

export async function deliverUsernameRequestBatch(admin: DeliveryClient) {
  let sent = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise(resolve => setTimeout(resolve, 1100));

    const { data, error } = await admin.rpc("claim_username_request_telegram");
    if (error) return { sent, state: "queue_unavailable" };
    const request = (data as Claim[] | null)?.[0];
    if (!request) return { sent, state: "idle" };
    const chatId = Number(request.telegram_id);
    let delivery: Delivery;
    if (!Number.isSafeInteger(chatId) || chatId <= 0) {
      delivery = retryAfter(15 * 60);
    } else if (attempt === 0 && !(await verifyTamayzakBotConnection()).ok) {
      delivery = retryAfter(5 * 60);
    } else {
      const result = await callTelegramGateway("sendMessage", {
        chat_id: chatId,
        text: `طلب تغيير اسم في تميّزك\n\nمن «${singleLineName(request.current_name)}» إلى «${singleLineName(request.requested_name)}»`,
        link_preview_options: { is_disabled: true },
      });
      delivery = deliveryResult(result);
    }
    const saved = await admin.from("username_request_telegram_deliveries").update(delivery)
      .eq("request_id", request.request_id).eq("state", "sending").eq("claimed_at", request.claimed_at);
    if (saved.error) return { sent, state: "save_failed" };
    if (delivery.state !== "sent") return { sent, state: delivery.state };
    sent++;
  }
  return { sent, state: "batch_complete" };
}
