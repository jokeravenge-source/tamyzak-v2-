import { describe, expect, it, vi } from "vitest";
import {
  createTelegramBroadcastSender,
  getTelegramResumePage,
  summarizeTelegramDelivery,
  telegramBroadcastRequest,
  telegramCopySourceMissing,
  telegramDeliveryUnconfirmed,
} from "../../supabase/functions/_shared/telegram-broadcast";
import type { TelegramGatewayResult } from "../../supabase/functions/_shared/telegram-gateway";

const ok: TelegramGatewayResult = { ok: true, status: 200, data: { result: { message_id: 42 } }, error: null };
const message = { method: "copyMessage", body: { chat_id: 7, from_chat_id: 3, message_id: 32 } };

describe("Telegram notification delivery", () => {
  it("counts confirmed recipients once and keeps unknown deliveries out of the resume audience", () => {
    const eligible = new Set(Array.from({ length: 2800 }, (_, i) => i + 1));
    const receipts = Array.from({ length: 2100 }, (_, i) => ({ telegram_user_id: i + 1, message_id: 1 }));
    expect(summarizeTelegramDelivery(eligible, receipts)).toEqual({
      total: 2800, delivered: 2100, unconfirmed: 0, remaining: 700,
    });
    expect(summarizeTelegramDelivery(eligible, [
      ...receipts,
      { telegram_user_id: 2101, message_id: null },
      { telegram_user_id: 3000, message_id: 2 },
    ])).toEqual({ total: 2800, delivered: 2100, unconfirmed: 1, remaining: 699 });
  });

  it("continues scanning after prior receipts and repeated Telegram accounts without skipping new recipients", () => {
    const rows = [1, 2, 3, 3, 4, 5].map((telegram_user_id, index) => ({
      user_id: String(index + 1),
      telegram_user_id,
    }));
    const recorded = new Set([1, 2]);
    expect(getTelegramResumePage(rows, recorded, 1, true)).toEqual({ pending: [3], nextCursor: "4" });
    expect(getTelegramResumePage(rows.slice(4), recorded, 2, false)).toEqual({ pending: [4, 5], nextCursor: null });
    expect(getTelegramResumePage(rows.slice(0, 2), recorded, 2, true)).toEqual({ pending: [], nextCursor: "2" });
  });

  it("copies the original message with its attachment and the saved destination link", () => {
    expect(telegramBroadcastRequest({
      chatId: 7, source: { telegram_user_id: 3, message_id: 32 },
      text: "", link: "https://example.com", photoUrl: null, videoUrl: null,
    })).toEqual({
      method: "copyMessage",
      body: { ...message.body, reply_markup: { inline_keyboard: [[{ text: "Open", url: "https://example.com" }]] } },
    });
    expect(telegramBroadcastRequest({
      chatId: 7, text: "Caption", link: null, photoUrl: "https://example.com/photo", videoUrl: null,
    })).toMatchObject({ method: "sendPhoto", body: { chat_id: 7, caption: "Caption", parse_mode: "HTML" } });
  });

  it("spaces sends and honors Telegram's cooldown even when the gateway wraps the error", async () => {
    let time = 1_000;
    const wait = vi.fn(async (ms: number) => { time += ms; });
    const send = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 200, data: { error_code: 429, parameters: { retry_after: 12 } }, error: null })
      .mockResolvedValue(ok);
    const batch = createTelegramBroadcastSender(send, () => time, wait);
    await expect(batch.dispatch(message)).resolves.toEqual(ok);
    await expect(batch.dispatch(message)).resolves.toEqual(ok);
    expect(wait.mock.calls).toEqual([[12_000], [60]]);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("pauses safely on a cooldown that exceeds the batch window", async () => {
    const limited = { ok: false, status: 429, data: { parameters: { retry_after: 60 } }, error: null };
    const send = vi.fn().mockResolvedValue(limited);
    const batch = createTelegramBroadcastSender(send);
    await expect(batch.dispatch(message)).resolves.toEqual(limited);
    expect(batch.isPaused()).toBe(true);
    expect(batch.retryAfterMs()).toBeGreaterThan(59_000);
    await expect(batch.dispatch(message)).resolves.toMatchObject({ error: "batch_paused" });
    expect(send).toHaveBeenCalledOnce();
  });

  it("holds transport timeouts and recognizes unavailable source messages", () => {
    expect(telegramDeliveryUnconfirmed({ ok: false, status: 0, data: null, error: "timeout" })).toBe(true);
    expect(telegramDeliveryUnconfirmed({ ok: false, status: 502, data: null, error: "bad gateway" })).toBe(true);
    expect(telegramDeliveryUnconfirmed({ ok: false, status: 403, data: null, error: "blocked" })).toBe(false);
    expect(telegramCopySourceMissing({ ok: false, status: 400, data: null, error: "Bad Request: message to copy not found" })).toBe(true);
    expect(telegramCopySourceMissing({ ok: false, status: 400, data: null, error: "Bad Request: chat not found" })).toBe(false);
  });
});
