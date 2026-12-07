import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deliverUsernameRequestBatch } from "../../supabase/functions/_shared/username-request-telegram.ts";

const telegram = vi.hoisted(() => ({ verify: vi.fn(), send: vi.fn() }));
vi.mock("../../supabase/functions/_shared/telegram-gateway.ts", () => ({
  verifyTamayzakBotConnection: telegram.verify,
  callTelegramGateway: telegram.send,
}));

const request = {
  request_id: "request-1",
  claimed_at: "2026-12-07T14:37:23.000Z",
  telegram_id: 123456789,
  current_name: "أحمد",
  requested_name: "أحمد علي",
};

function queue(rows: Array<typeof request>) {
  const saved = vi.fn();
  const admin = {
    rpc: vi.fn(async () => ({ data: rows.length ? [rows.shift()] : [], error: null })),
    from: vi.fn(() => ({
      update: (patch: unknown) => ({
        eq: (_idColumn: string, id: string) => ({
          eq: (_stateColumn: string, state: string) => ({
            eq: async (_claimColumn: string, claim: string) => {
              saved(id, state, claim, patch);
              return { error: null };
            },
          }),
        }),
      }),
    })),
  };
  return { admin: admin as unknown as Parameters<typeof deliverUsernameRequestBatch>[0], saved };
}

beforeEach(() => {
  telegram.verify.mockReset().mockResolvedValue({ ok: true });
  telegram.send.mockReset().mockResolvedValue({ ok: true, status: 200, data: { result: { message_id: 42 } } });
});
afterEach(() => vi.useRealTimers());

describe("private username request notifications", () => {
  it("leaves Telegram alone when the queue cannot claim a request for the linked admin", async () => {
    const { admin } = queue([]);
    expect(await deliverUsernameRequestBatch(admin)).toEqual({ sent: 0, state: "idle" });
    expect(telegram.verify).not.toHaveBeenCalled();
    expect(telegram.send).not.toHaveBeenCalled();
  });

  it("sends each saved request as a separate message to the claimed private chat", async () => {
    vi.useFakeTimers();
    const second = { ...request, request_id: "request-2", requested_name: "زينب\n<اسم>" };
    const { admin, saved } = queue([request, second]);
    const delivery = deliverUsernameRequestBatch(admin);
    await vi.runAllTimersAsync();
    expect(await delivery).toEqual({ sent: 2, state: "idle" });
    expect(telegram.verify).toHaveBeenCalledTimes(1);
    expect(telegram.send.mock.calls).toEqual([
      ["sendMessage", expect.objectContaining({ chat_id: 123456789, text: expect.stringContaining("من «أحمد» إلى «أحمد علي»") })],
      ["sendMessage", expect.objectContaining({ chat_id: 123456789, text: expect.stringContaining("من «أحمد» إلى «زينب <اسم>»") })],
    ]);
    for (const id of ["request-1", "request-2"]) {
      expect(saved).toHaveBeenCalledWith(id, "sending", request.claimed_at, expect.objectContaining({ state: "sent", telegram_message_id: 42 }));
    }
  });

  it("keeps requests queued when the bot connection is wrong", async () => {
    telegram.verify.mockResolvedValue({ ok: false });
    const { admin, saved } = queue([request]);
    expect(await deliverUsernameRequestBatch(admin)).toEqual({ sent: 0, state: "pending" });
    expect(telegram.send).not.toHaveBeenCalled();
    expect(saved).toHaveBeenCalledWith(request.request_id, "sending", request.claimed_at, expect.objectContaining({ state: "pending" }));
  });

  it("honors Telegram's retry delay and retains an unknown result for review", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(request.claimed_at));
    telegram.send.mockResolvedValueOnce({ ok: false, status: 429, data: { error_code: 429, parameters: { retry_after: 120 } } });
    const throttled = queue([request]);
    expect(await deliverUsernameRequestBatch(throttled.admin)).toEqual({ sent: 0, state: "pending" });
    expect(throttled.saved).toHaveBeenCalledWith(request.request_id, "sending", request.claimed_at, {
      state: "pending", next_attempt_at: "2026-12-07T14:39:23.000Z",
    });

    telegram.send.mockResolvedValueOnce({ ok: false, status: 0, data: null });
    const interrupted = queue([request]);
    expect(await deliverUsernameRequestBatch(interrupted.admin)).toEqual({ sent: 0, state: "unknown" });
    expect(interrupted.saved).toHaveBeenCalledWith(request.request_id, "sending", request.claimed_at, { state: "unknown" });
  });
});
