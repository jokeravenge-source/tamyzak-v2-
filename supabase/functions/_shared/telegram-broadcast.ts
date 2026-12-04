import type { TelegramGatewayResult } from "./telegram-gateway.ts";

export type TelegramSourceMessage = { telegram_user_id: number; message_id: number };
export type TelegramDelivery = { telegram_user_id: number; message_id: number | null };
type TelegramRecipient = { user_id: string; telegram_user_id: number };

type TelegramRequest = { method: string; body: Record<string, unknown> };

export function telegramBroadcastRequest({ chatId, text, link, photoUrl, videoUrl, source }: {
  chatId: number;
  text: string;
  link: string | null;
  photoUrl: string | null;
  videoUrl: string | null;
  source?: TelegramSourceMessage;
}): TelegramRequest {
  const body: Record<string, unknown> = { chat_id: chatId };
  if (link || source) {
    body.reply_markup = { inline_keyboard: link ? [[{ text: "Open", url: link }]] : [] };
  }
  if (source) {
    return { method: "copyMessage", body: { ...body, from_chat_id: source.telegram_user_id, message_id: source.message_id } };
  }
  body.parse_mode = "HTML";
  if (videoUrl) {
    return { method: "sendVideo", body: { ...body, video: videoUrl, caption: text, supports_streaming: true } };
  }
  if (photoUrl) return { method: "sendPhoto", body: { ...body, photo: photoUrl, caption: text } };
  return { method: "sendMessage", body: { ...body, text, disable_web_page_preview: false } };
}

export function summarizeTelegramDelivery(eligible: ReadonlySet<number>, recorded: readonly TelegramDelivery[]) {
  const receipts = new Map(recorded.map(row => [Number(row.telegram_user_id), Number(row.message_id)]));
  let delivered = 0;
  let unconfirmed = 0;
  for (const id of eligible) {
    const messageId = receipts.get(id);
    if (messageId === undefined) continue;
    if (messageId > 0) delivered++;
    else unconfirmed++;
  }
  return { total: eligible.size, delivered, unconfirmed, remaining: eligible.size - delivered - unconfirmed };
}

export function getTelegramResumePage(
  rows: readonly TelegramRecipient[],
  recorded: ReadonlySet<number>,
  limit: number,
  fullPage: boolean,
) {
  const pending = new Set<number>();
  let lastScanned = null;
  for (const row of rows) {
    const id = Number(row.telegram_user_id);
    if (id && !recorded.has(id) && !pending.has(id)) {
      if (pending.size >= limit) return { pending: [...pending], nextCursor: lastScanned };
      pending.add(id);
    }
    lastScanned = row.user_id;
  }
  return { pending: [...pending], nextCursor: fullPage ? lastScanned : null };
}

export function telegramErrorCode(result: TelegramGatewayResult) {
  return typeof result.data?.error_code === "number" ? result.data.error_code : result.status;
}

export function telegramDeliveryUnconfirmed(result: TelegramGatewayResult) {
  const code = telegramErrorCode(result);
  return !result.ok && (code < 400 || code === 408 || code >= 500);
}

export function telegramCopySourceMissing(result: TelegramGatewayResult) {
  return !result.ok && telegramErrorCode(result) === 400 &&
    /message (?:to copy )?not found|message (?:can't|cannot) be copied/i.test(result.error ?? "");
}

export function createTelegramBroadcastSender(
  send: (method: string, body: unknown) => Promise<TelegramGatewayResult>,
  now = Date.now,
  wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
) {
  const deadline = now() + 45_000;
  let nextSendAt = 0;
  let paused = false;

  const waitForSlot = async () => {
    while (!paused) {
      const time = now();
      if (Math.max(time, nextSendAt) >= deadline) {
        paused = true;
        break;
      }
      if (nextSendAt <= time) {
        // Space the starts across the whole batch, including retries.
        nextSendAt = time + 60;
        return true;
      }
      await wait(nextSendAt - time);
    }
    return false;
  };

  const dispatch = async ({ method, body }: TelegramRequest): Promise<TelegramGatewayResult> => {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!await waitForSlot()) return { ok: false, status: 429, data: null, error: "batch_paused" };
      const response = await send(method, body);
      if (telegramErrorCode(response) !== 429) return response;

      const parameters = response.data?.parameters as { retry_after?: unknown } | undefined;
      const seconds = Number(parameters?.retry_after);
      const cooldown = Number.isFinite(seconds) && seconds > 0 ? seconds : 2;
      nextSendAt = Math.max(nextSendAt, now() + cooldown * 1000);
      if (attempt === 2 || nextSendAt >= deadline) {
        paused = true;
        return response;
      }
    }
    throw new Error("Telegram retry limit exhausted");
  };

  return {
    dispatch,
    isPaused: () => paused,
    retryAfterMs: () => Math.max(0, nextSendAt - now()),
  };
}
