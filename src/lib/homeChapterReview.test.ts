import { describe, expect, it, vi } from "vitest";
import { chaptersForReview, topChaptersByPractice, type PracticeAttempt } from "./topicMastery";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/data/missions", () => ({ missionsData: {} }));
vi.mock("@/lib/flashcardTopicPresets", () => ({ TOPIC_PRESETS: {}, matchPresetTopic: vi.fn() }));

function rows(chapter: string, score: boolean[], source: PracticeAttempt["source"] = "mcq_bank"): PracticeAttempt[] {
  return score.map((correct, i) => ({
    chapter, correct, source, subject: "Physics", question_key: String(i),
    created_at: new Date(i).toISOString(), category_key: "test",
  }));
}

describe("Student chapter priorities", () => {
  it("checks beyond the three busiest chapters and leaves other views in practice order", () => {
    const attempts = [...rows("1", [true, true, true, true, true]),
      ...rows("2", [true, false, true, true]), ...rows("3", Array(6).fill(false), "flashcards"),
      ...rows("4", [false, true, false]), ...rows("5", [false])];
    expect(chaptersForReview(attempts).map(c => c.chapter)).toEqual(["4", "2", "1"]);
    expect(topChaptersByPractice(attempts).map(c => c.chapter)).toEqual(["3", "1", "2"]);
  });
  it("counts only distinct MCQs, even after retries", () => {
    const attempts = [...rows("1", [true, true, false]), ...Array(4).fill(rows("2", [false])[0])];
    expect(chaptersForReview(attempts).map(c => c.percent)).toEqual([67, null]);
    expect(chaptersForReview([])).toEqual([]);
  });
});
