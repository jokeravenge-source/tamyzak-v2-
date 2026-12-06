import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

const backend = vi.hoisted(() => ({ handler: null as null | ((req: Request) => Promise<Response>), visible: true, fetch: vi.fn(), storage: vi.fn(), completionReads: vi.fn() }));
vi.mock("../../supabase/functions/_shared/guard.ts", () => ({ protect: async () => ({ ok: true }) }));
vi.mock("../../supabase/functions/_shared/auth.ts", () => ({ requireUser: async () => ({ ok: true, userId: "student" }) }));
vi.mock("https://esm.sh/@supabase/supabase-js@2", () => ({
  createClient: (_url: string, key: string) => ({
    from: (table: string) => {
      if (table === "course_exam_completions") backend.completionReads();
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({
        data: key === "service" ? { answer_path: "official-answer.pdf" } : backend.visible ? { id: "exam" } : null,
        error: null,
      }) };
      return query;
    },
    storage: { from: (bucket: string) => ({ download: async (path: string) => {
      backend.storage(bucket, path);
      return { data: new Blob(["official answer"]), error: null };
    } }) },
  }),
}));

beforeAll(async () => {
  vi.stubGlobal("Deno", { serve: (handler: typeof backend.handler) => { backend.handler = handler; }, env: { get: (key: string) => ({ SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "service", SUPABASE_ANON_KEY: "anon", HUMAN_GRADER_BOT_TOKEN: "test", HUMAN_GRADER_CHAT_ID: "grader" })[key] } });
  const path = "../../supabase/functions/send-to-human-grader/index.ts";
  await import(path);
});
beforeEach(() => {
  backend.visible = true;
  backend.storage.mockClear();
  backend.completionReads.mockClear();
  backend.fetch.mockReset().mockImplementation(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", backend.fetch);
});
afterAll(() => vi.unstubAllGlobals());

async function submit() {
  if (!backend.handler) throw new Error("Missing handler");
  return backend.handler(new Request("https://example.test", { method: "POST", headers: { Authorization: "Bearer student", "Content-Type": "application/json" }, body: JSON.stringify({ telegramUsername: "student_test", studentText: "my answer", examId: "exam" }) }));
}

it("attaches the official key to the grader on the first submission without exposing it to the student", async () => {
  const response = await submit();
  expect(response.status).toBe(200);
  expect(backend.completionReads).not.toHaveBeenCalled();
  expect(backend.storage).toHaveBeenCalledWith("course-exams", "official-answer.pdf");
  expect(backend.fetch.mock.calls.some(([url]) => String(url).endsWith("/sendDocument"))).toBe(true);
  expect(await response.text()).not.toContain("official-answer");
});

it("does not retrieve a private answer key for an exam invisible to the caller", async () => {
  await submit();
  backend.storage.mockClear();
  backend.fetch.mockClear();
  backend.visible = false;
  await submit();
  expect(backend.storage).not.toHaveBeenCalled();
  expect(backend.fetch.mock.calls.some(([url]) => String(url).endsWith("/sendDocument"))).toBe(false);
});