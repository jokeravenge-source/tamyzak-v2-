import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ModuleKind, ScriptTarget, transpileModule } from "typescript";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REQUIRED_CHANNELS } from "../../supabase/functions/_shared/required-telegram-membership";

type AuthResult = { ok: boolean; userId?: string; status?: number; error?: string };
const auth = vi.fn(async (): Promise<AuthResult> => ({ ok: true, userId: "student-1" }));
const protect = vi.fn(async () => ({ ok: true, status: 200, error: "" }));
const verified = {
  userId: "student-1",
  required: true,
  ok: true,
  joined: true,
  linked: true,
  channels: REQUIRED_CHANNELS.map(channel => ({ channel, ok: true, joined: true })),
  missingChannels: [] as string[],
  error: null as string | null,
};
const verifyRequiredTelegram = vi.fn(async (_userId: string) => verified);
const sign = vi.fn(async () => ({ data: { signedUrl: "https://example.test/signed?token=short" }, error: null as { message: string } | null }));
const record = vi.fn(async () => ({ error: null }));
const book = { id: "12345678-1234-4123-8123-123456789abc", name: "ملزمة الفصل الأول", file_path: "physics/chapter-1.pdf", is_published: true };
let item: typeof book | null;
const from = vi.fn((table: string) => {
  if (table === "malazam") {
    const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: item, error: null }) };
    return query;
  }
  if (table === "malazam_downloads") return { insert: record };
  throw new Error(`Unexpected table access: ${table}`);
});
const createClient = vi.fn(() => ({ from, storage: { from: (bucket: string) => {
  if (bucket !== "malazam-files") throw new Error("Wrong bucket");
  return { createSignedUrl: sign };
} } }));

/** Execute the actual Deno handler with injected auth/storage instead of network imports. */
function loadHandler(name: "malazam-download" | "telegram-channel-check") {
  let handler: ((request: Request) => Promise<Response>) | undefined;
  const source = readFileSync(join(process.cwd(), "supabase/functions", name, "index.ts"), "utf8").replace(/^import .+;\r?$/gm, "");
  const compiled = transpileModule(source, { compilerOptions: { module: ModuleKind.None, target: ScriptTarget.ES2022 } }).outputText;
  new Function("Deno", "requireUser", "protect", "createClient", "corsHeaders", "verifyRequiredTelegram", compiled)(
    { serve: (fn: typeof handler) => { handler = fn; }, env: { get: () => "test-config" } },
    auth, protect, createClient, { "Access-Control-Allow-Origin": "*" }, verifyRequiredTelegram,
  );
  if (!handler) throw new Error("Handler was not registered");
  return handler;
}
const request = (body: Record<string, unknown>) => new Request("https://example.test/function", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
beforeEach(() => {
  item = { ...book };
  auth.mockReset().mockResolvedValue({ ok: true, userId: "student-1" });
  protect.mockReset().mockResolvedValue({ ok: true, status: 200, error: "" });
  verifyRequiredTelegram.mockReset().mockResolvedValue(verified);
  sign.mockReset().mockResolvedValue({ data: { signedUrl: "https://example.test/signed?token=short" }, error: null });
  record.mockClear(); from.mockClear(); createClient.mockClear();
});

describe("Telegram membership for booklet downloads", () => {
  it("signs a published PDF after verifying both channels for the authenticated user", async () => {
    const response = await loadHandler("malazam-download")(request({ malzamaId: book.id }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, downloadUrl: `https://example.test/signed?token=short&download=${encodeURIComponent(book.name + ".pdf")}`, expiresIn: 120 });
    expect(from.mock.calls.map(call => call[0])).toEqual(["malazam", "malazam_downloads"]);
    expect(verifyRequiredTelegram).toHaveBeenCalledExactlyOnceWith("student-1");
    expect(sign).toHaveBeenCalledWith(book.file_path, 120);
    expect(record).toHaveBeenCalledWith({ malzama_id: book.id, user_id: "student-1" });
  });
  it.each(REQUIRED_CHANNELS)("denies a signed URL when the student has not joined %s", async channel => {
    verifyRequiredTelegram.mockResolvedValue({
      ...verified, joined: false, missingChannels: [channel],
      channels: verified.channels.map(row => ({ ...row, joined: row.channel !== channel })),
    });
    const response = await loadHandler("malazam-download")(request({ malzamaId: book.id }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "telegram_membership_required" });
    expect(sign).not.toHaveBeenCalled();
  });
  it.each([
    ["not_linked", 403, "telegram_membership_required"],
    ["bot_not_channel_admin", 503, "telegram_verification_unavailable"],
  ] as const)("denies a signed URL when the membership check reports %s", async (error, status, code) => {
    verifyRequiredTelegram.mockResolvedValue({ ...verified, ok: false, joined: false, error });
    const response = await loadHandler("malazam-download")(request({ malzamaId: book.id }));
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: code });
    expect(sign).not.toHaveBeenCalled();
  });
  it("still requires a signed-in user before signing a file", async () => {
    auth.mockResolvedValue({ ok: false, status: 401, error: "unauthenticated" });
    const response = await loadHandler("malazam-download")(request({ malzamaId: book.id }));
    expect(response.status).toBe(401);
    expect(verifyRequiredTelegram).not.toHaveBeenCalled();
    expect(createClient).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });
  it.each([null, { ...book, is_published: false }])("does not expose a missing or unpublished file", async value => {
    item = value;
    const response = await loadHandler("malazam-download")(request({ malzamaId: book.id }));
    expect(response.status).toBe(404);
    expect(sign).not.toHaveBeenCalled();
  });
  it("rejects an invalid file identifier before querying storage", async () => {
    const response = await loadHandler("malazam-download")(request({ malzamaId: "../other-file" }));
    expect(response.status).toBe(400);
    expect(verifyRequiredTelegram).not.toHaveBeenCalled();
    expect(createClient).not.toHaveBeenCalled();
  });
  it("retains rate limiting", async () => {
    protect.mockResolvedValue({ ok: false, status: 429, error: "too_many_requests" });
    const response = await loadHandler("malazam-download")(request({ malzamaId: book.id }));
    expect(response.status).toBe(429);
    expect(auth).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });
  it("does not record a download when URL signing fails", async () => {
    sign.mockResolvedValue({ data: { signedUrl: "" }, error: { message: "signing_failed" } });
    const response = await loadHandler("malazam-download")(request({ malzamaId: book.id }));
    expect(response.status).toBe(500);
    expect(record).not.toHaveBeenCalled();
  });
});

describe("Telegram membership check", () => {
  it("verifies both channels for the signed-in account regardless of the client scope or account fields", async () => {
    const response = await loadHandler("telegram-channel-check")(request({ scope: "site", userId: "another-user", required: false }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(verified);
    expect(verifyRequiredTelegram).toHaveBeenCalledExactlyOnceWith("student-1");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
  it("still rejects an unauthenticated request", async () => {
    auth.mockResolvedValue({ ok: false, status: 401, error: "unauthenticated" });
    const response = await loadHandler("telegram-channel-check")(request({ scope: "dhs" }));
    expect(response.status).toBe(401);
    expect((await response.json()).joined).toBe(false);
    expect(verifyRequiredTelegram).not.toHaveBeenCalled();
  });
});
