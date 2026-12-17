import { describe, expect, it } from "vitest";
import { accuracyPercent, parseYearRecap, recapDuration, recapSlides, recapThroughDate, topSubject } from "./yearRecap";

const reply = (overrides: Record<string, unknown> = {}) => ({
  year: 2026, user_id: "student", from: "2025-12-31T21:00:00+00:00", through: "2026-12-17T09:00:00+00:00", complete: false,
  study: { seconds: 0, sessions: 0, days: 0, longest_streak: 0, best_day: null, subjects: [], visas: 0 },
  questions: { mcq: { answered: 0, correct: 0 }, ministerial: { answered: 0, correct: 0 } },
  flashcards: { cards: 0, answers: 0 },
  exams: {
    quizzes: { count: 0, correct: 0, total: 0 }, contests: { count: 0, correct: 0, total: 0 },
    literature: { count: 0, correct: 0, total: 0 }, course_exams: { count: 0, score: 0, out_of: 0 }, paper_reviews: 0,
  },
  compete: { study_challenges: 0, live_battles: 0, wager_wins: 0, eidiytak: false, league: false },
  points: { earned: 0, login_days: 0, streak_rewards: 0 },
  made: { notes: 0, whiteboards: 0, summaries: 0, malazam: 0, podcasts: 0 },
  ...overrides,
});

describe("the 2026 recap", () => {
  it("has no story for a student with no recorded activity", () => {
    expect(recapSlides(parseYearRecap(reply())!)).toEqual([]);
  });

  it("shows only the sections the student has records for", () => {
    const recap = parseYearRecap(reply({
      study: { seconds: 7200, sessions: 2, days: 2, longest_streak: 2, best_day: { date: "2026-01-02", seconds: 3600 },
        subjects: [{ subject: "general", seconds: 5000 }, { subject: "physics", seconds: 2200 }], visas: 0 },
      questions: { mcq: { answered: 4, correct: 3 }, ministerial: { answered: 0, correct: 0 } },
    }))!;
    expect(recapSlides(recap)).toEqual(["intro", "study", "rhythm", "subject", "questions", "overview"]);
    // "General" sessions have no subject, so they never win "most studied subject".
    expect(topSubject(recap)).toEqual({ subject: "physics", seconds: 2200 });
  });

  it("measures accuracy as correct out of graded, not a mean of percentages", () => {
    // 1/1 and 1/9 average to 56%, but two correct out of ten graded is 20%.
    expect(accuracyPercent(1 + 1, 1 + 9)).toBe(20);
    expect(accuracyPercent(0, 5)).toBe(0);
    expect(accuracyPercent(0, 0)).toBeNull();
  });

  it("rejects a reply that is not a recap and ignores impossible totals", () => {
    expect(parseYearRecap(null)).toBeNull();
    expect(parseYearRecap({ study: {} })).toBeNull();
    const recap = parseYearRecap(reply({ questions: { mcq: { answered: 2, correct: 9 }, ministerial: { answered: -3, correct: "x" } } }))!;
    expect(recap.questions.mcq).toEqual({ answered: 2, correct: 2 });
    expect(recap.questions.ministerial).toEqual({ answered: 0, correct: 0 });
  });

  it("shows the real through date before year end and 31 December once the year is complete", () => {
    expect(recapThroughDate(parseYearRecap(reply())!, "en")).toBe("17 December 2026");
    // 21:30 UTC is already the next day in Baghdad.
    expect(recapThroughDate(parseYearRecap(reply({ through: "2026-03-04T21:30:00+00:00" }))!, "en")).toBe("5 March 2026");
    expect(recapThroughDate(parseYearRecap(reply({ through: "2026-12-31T21:00:00+00:00", complete: true }))!, "en")).toBe("31 December 2026");
  });

  it("formats study time in hours and minutes", () => {
    expect(recapDuration(9 * 3600 + 5 * 60 + 59, "en")).toBe("9h 5m");
    expect(recapDuration(59 * 60, "en")).toBe("59 min");
  });
});
