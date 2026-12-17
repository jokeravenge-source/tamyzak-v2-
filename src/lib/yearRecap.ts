import { useQuery } from "@tanstack/react-query";
import type { AppLanguage } from "@/components/LanguageGate";
import { supabase } from "@/integrations/supabase/client";

/** Totals returned by public.get_year_recap_2026() for the signed-in student only. */
export type YearRecap = {
  year: number;
  userId: string;
  from: string;
  through: string;
  complete: boolean;
  study: {
    seconds: number; sessions: number; days: number; longestStreak: number; visas: number;
    bestDay: { date: string; seconds: number } | null;
    subjects: { subject: string; seconds: number }[];
  };
  questions: { mcq: Graded; ministerial: Graded };
  flashcards: { cards: number; answers: number };
  exams: {
    quizzes: Graded & { count: number };
    contests: Graded & { count: number };
    literature: Graded & { count: number };
    courseExams: { count: number; score: number; outOf: number };
    paperReviews: number;
  };
  compete: { studyChallenges: number; liveBattles: number; wagerWins: number; eidiytak: boolean; league: boolean };
  points: { earned: number; loginDays: number; streakRewards: number };
  made: { notes: number; whiteboards: number; summaries: number; malazam: number; podcasts: number };
};
type Graded = { answered: number; correct: number };

type Raw = Record<string, unknown>;
const obj = (value: unknown): Raw => (value && typeof value === "object" && !Array.isArray(value) ? value as Raw : {});
const num = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};
const graded = (value: unknown, total = "answered"): Graded => {
  const raw = obj(value);
  const answered = num(raw[total]);
  return { answered, correct: Math.min(num(raw.correct), answered) };
};

/** Turns the database reply into a fully typed recap, or null when it is not a recap. */
export function parseYearRecap(value: unknown): YearRecap | null {
  const raw = obj(value);
  if (typeof raw.user_id !== "string" || typeof raw.through !== "string" || typeof raw.from !== "string") return null;
  const study = obj(raw.study), questions = obj(raw.questions), flashcards = obj(raw.flashcards), exams = obj(raw.exams);
  const compete = obj(raw.compete), points = obj(raw.points), made = obj(raw.made), best = obj(study.best_day);
  const counted = (value: unknown) => ({ ...graded(value, "total"), count: num(obj(value).count) });
  const course = obj(exams.course_exams);
  return {
    year: num(raw.year) || 2026,
    userId: raw.user_id,
    from: raw.from,
    through: raw.through,
    complete: raw.complete === true,
    study: {
      seconds: num(study.seconds), sessions: num(study.sessions), days: num(study.days),
      longestStreak: num(study.longest_streak), visas: num(study.visas),
      bestDay: typeof best.date === "string" && num(best.seconds) ? { date: best.date, seconds: num(best.seconds) } : null,
      subjects: (Array.isArray(study.subjects) ? study.subjects : []).map(obj)
        .filter(row => typeof row.subject === "string" && num(row.seconds))
        .map(row => ({ subject: row.subject as string, seconds: num(row.seconds) })),
    },
    questions: { mcq: graded(questions.mcq), ministerial: graded(questions.ministerial) },
    flashcards: { cards: num(flashcards.cards), answers: num(flashcards.answers) },
    exams: {
      quizzes: counted(exams.quizzes), contests: counted(exams.contests), literature: counted(exams.literature),
      courseExams: { count: num(course.count), score: Math.min(num(course.score), num(course.out_of)), outOf: num(course.out_of) },
      paperReviews: num(exams.paper_reviews),
    },
    compete: {
      studyChallenges: num(compete.study_challenges), liveBattles: num(compete.live_battles), wagerWins: num(compete.wager_wins),
      eidiytak: compete.eidiytak === true, league: compete.league === true,
    },
    points: { earned: num(points.earned), loginDays: num(points.login_days), streakRewards: num(points.streak_rewards) },
    made: {
      notes: num(made.notes), whiteboards: num(made.whiteboards), summaries: num(made.summaries),
      malazam: num(made.malazam), podcasts: num(made.podcasts),
    },
  };
}

type RecapRpc = (name: "get_year_recap_2026") => Promise<{ data: unknown; error: { message: string } | null }>;

export async function fetchYearRecap(userId: string) {
  const rpc = supabase.rpc as unknown as RecapRpc;
  const { data, error } = await rpc.call(supabase, "get_year_recap_2026");
  const recap = error ? null : parseYearRecap(data);
  if (!recap) throw new Error(error?.message ?? "year_recap_unavailable");
  // The database answers for whoever holds the session. After an account switch that
  // may no longer be the student this screen was opened for, so never show it.
  if (recap.userId !== userId) throw new Error("year_recap_account_changed");
  return recap;
}

/** Loaded only when the recap screen opens; cached per student. */
export function useYearRecap(userId: string | null) {
  return useQuery({
    queryKey: ["yearRecap2026", userId],
    queryFn: () => fetchYearRecap(userId as string),
    enabled: !!userId,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

/** Correct out of graded across every counted attempt; null when nothing was graded. */
export function accuracyPercent(correct: number, graded: number) {
  return graded > 0 ? Math.round((Math.min(correct, graded) / graded) * 100) : null;
}

export type RecapSlideKey =
  | "intro" | "study" | "rhythm" | "subject" | "questions" | "flashcards" | "exams" | "compete" | "points" | "made" | "overview";

/** The subject the student studied most, ignoring sessions saved without a subject. */
export function topSubject(recap: YearRecap) {
  return recap.study.subjects.find(row => row.subject !== "general") ?? null;
}

/** Slides in story order. A section appears only when the student has a record for it. */
export function recapSlides(recap: YearRecap): RecapSlideKey[] {
  const { study, questions, flashcards, exams, compete, points, made } = recap;
  const has = (...values: (number | boolean)[]) => values.some(Boolean);
  const sections: [RecapSlideKey, boolean][] = [
    ["study", has(study.seconds, study.visas)],
    ["rhythm", has(study.days)],
    ["subject", !!topSubject(recap)],
    ["questions", has(questions.mcq.answered, questions.ministerial.answered)],
    ["flashcards", has(flashcards.cards, flashcards.answers)],
    ["exams", has(exams.quizzes.count, exams.contests.count, exams.literature.count, exams.courseExams.count, exams.paperReviews)],
    ["compete", has(compete.studyChallenges, compete.liveBattles, compete.wagerWins, compete.eidiytak, compete.league)],
    ["points", has(points.earned, points.loginDays, points.streakRewards)],
    ["made", has(made.notes, made.whiteboards, made.summaries, made.malazam, made.podcasts)],
  ];
  const shown = sections.filter(([, visible]) => visible).map(([key]) => key);
  return shown.length ? ["intro", ...shown, "overview"] : [];
}

const locale = (language: AppLanguage) => (language === "ar" ? "ar-IQ" : "en-GB");

export function recapNumber(value: number, language: AppLanguage) {
  return new Intl.NumberFormat(locale(language)).format(value);
}

/** Whole hours and minutes, e.g. "12 س 05 د" / "12h 05m"; under an hour shows minutes only. */
export function recapDuration(seconds: number, language: AppLanguage) {
  const ar = language === "ar";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const n = (value: number) => recapNumber(value, language);
  if (!hours) return `${n(minutes)} ${ar ? "دقيقة" : "min"}`;
  return ar ? `${n(hours)} س ${n(minutes)} د` : `${n(hours)}h ${n(minutes)}m`;
}

/** The last moment the recap covers, as a Baghdad calendar date. */
export function recapThroughDate(recap: YearRecap, language: AppLanguage) {
  // A finished year ends at midnight on 1 January; show its last day instead.
  const instant = new Date(new Date(recap.through).getTime() - (recap.complete ? 1 : 0));
  return new Intl.DateTimeFormat(locale(language), { timeZone: "Asia/Baghdad", day: "numeric", month: "long", year: "numeric" }).format(instant);
}

/** A plain Baghdad calendar day ("2026-01-02") as a short date. */
export function recapDay(date: string, language: AppLanguage) {
  return new Intl.DateTimeFormat(locale(language), { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${date}T00:00:00Z`));
}
