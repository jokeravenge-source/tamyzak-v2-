import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.fn();
const refreshSession = vi.fn();
const getSession = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
    auth: {
      getSession: () => getSession(),
      refreshSession: () => refreshSession(),
    },
  },
}));

const { invokeTelegramStart } = await import("./telegramStart");

const validSession = { access_token: "token-1", expires_at: Math.floor(Date.now() / 1000) + 3600 };
const CODE = "a".repeat(48);

beforeEach(() => {
  invoke.mockReset();
  refreshSession.mockReset();
  getSession.mockReset();
  getSession.mockResolvedValue({ data: { session: validSession } });
  refreshSession.mockResolvedValue({ data: { session: { ...validSession, access_token: "token-2" } } });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("invokeTelegramStart", () => {
  it("returns the generated connection code when the request succeeds", async () => {
    invoke.mockResolvedValue({ data: { token: CODE }, error: null });

    const res = await invokeTelegramStart({ action: "renew" });

    expect(res.signedOut).toBe(false);
    expect((res.data as { token: string }).token).toBe(CODE);
  });

  it("settles with an error instead of hanging when the request stalls", async () => {
    vi.useFakeTimers();
    invoke.mockImplementation(() => new Promise(() => {}));

    const call = invokeTelegramStart({ action: "renew" });
    await vi.advanceTimersByTimeAsync(12_000);
    await vi.advanceTimersByTimeAsync(12_000);
    const res = await call;

    expect(res.signedOut).toBe(false);
    expect((res.error as Error).message).toMatch(/timed out/i);
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("reports signedOut when the server keeps rejecting the session", async () => {
    invoke.mockResolvedValue({ data: { signedOut: true }, error: null });

    const res = await invokeTelegramStart({ action: "renew" });

    expect(res.signedOut).toBe(true);
    expect(res.data).toBeNull();
  });
});
