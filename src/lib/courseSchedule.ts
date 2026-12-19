import { missionsData, missionsOrder } from "@/data/missions";
import { examOffsets } from "@/lib/examPlanSchedule";

export type Curriculum = "ar" | "en";
export type CourseExam = {
  subject: string;
  chapter: string;
  curriculum: Curriculum;
  date: string;
  time: string;
};
export const courseSubjects = missionsOrder.filter(subject => subject !== "french");
export const thirdChapters: Record<string, string[]> = {
  islamic: ["isl-3"], arabic: ["ar-taqdim"], english: ["eng-g3", "eng-r3"],
  math: ["math-3"], physics: ["phys-3"], chemistry: ["chem-3"], biology: ["bio-3"],
};
export const isCourseChapterOpen = (subject: string, chapter: string) =>
  thirdChapters[subject]?.includes(chapter) === true;

export function baghdadDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baghdad", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function firstCourseExamDate(now = new Date()) {
  const next = new Date(`${baghdadDate(now)}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

export const courseExamKey = ({ subject, chapter, curriculum }: CourseExam) => [subject, chapter, curriculum].join(":");

export function isUnchangedCourseExam(exam: CourseExam, saved: readonly CourseExam[]) {
  return saved.some(item => courseExamKey(item) === courseExamKey(exam) && item.date === exam.date && item.time === exam.time);
}

export function courseChapterLabel(exam: CourseExam, language: Curriculum) {
  return missionsData[exam.subject]?.chapters.find(entry => entry.key === exam.chapter)?.[language] ?? exam.chapter;
}

export function curriculumForTitle(title: string): Curriculum {
  if (/نكل[يِ]زي|جل[يِ]زي|\b(?:english|en)\s*$/iu.test(title)) return "en";
  if (/العربية|عربي\s*$|Arabic\s*$/iu.test(title)) return "ar";
  return /[\u0600-\u06ff]/u.test(title) ? "ar" : "en";
}

export function fromLegacyPlan(subjects: string[], start: string, curriculum: Curriculum): CourseExam[] {
  const offsets = examOffsets(subjects.length);
  return subjects.flatMap((subject, i) => {
    const chapter = thirdChapters[subject]?.[0];
    if (!chapter) return [];
    const date = new Date(`${start}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + offsets[i]);
    return [{ subject, chapter, curriculum, date: date.toISOString().slice(0, 10), time: "21:00" }];
  });
}
