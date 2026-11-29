import { beforeEach, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { startTimedNadawi, getNadawiRankings, parseTimedNadawiState, answerTimedNadawi } from "./ahmedNadawiContestApi";
beforeEach(() => vi.resetAllMocks());
const stamp = "2026-11-29T15:00:00.000Z";
const active = { status: "active", attempt_id: "attempt", curriculum: "ar", started_at: stamp, server_now: stamp, deadline_at: "2026-11-29T15:01:00.000Z", total_questions: 17, question_index: 0, question: { kind: "mcq", prompt: "سؤال", choices: ["أ","ب","ج","د"], word_bank: [] } };
it("accepts a 17-question Arabic state and rejects the old contest size", () => {
  expect(parseTimedNadawiState(active)).toEqual(active);
  expect(() => parseTimedNadawiState({ ...active, total_questions: 41 })).toThrow("INVALID_CONTEST_STATE");
  expect(() => parseTimedNadawiState({ ...active, curriculum: "other" })).toThrow("INVALID_CONTEST_STATE");
});
it("keeps official attempts, admin tests and curriculum rankings isolated", async () => {
  rpc.mockResolvedValue({ data: active, error: null });
  await startTimedNadawi("ar");
  expect(rpc).toHaveBeenLastCalledWith("start_ahmed_nadawi_contest", { _curriculum: "ar" });
  await startTimedNadawi("en", true, true);
  expect(rpc).toHaveBeenLastCalledWith("start_ahmed_nadawi_admin_test", { _curriculum: "en", _restart: true });
  await answerTimedNadawi("attempt", 0, "1");
  expect(rpc).toHaveBeenLastCalledWith("submit_ahmed_nadawi_contest_answer", { _attempt_id: "attempt", _question_index: 0, _answer: "1" });
  rpc.mockResolvedValue({ data: [], error: null });
  await getNadawiRankings("en");
  expect(rpc).toHaveBeenLastCalledWith("get_ahmed_nadawi_contest_leaderboard", { _curriculum: "en" });
});
