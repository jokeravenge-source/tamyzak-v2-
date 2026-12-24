import type { CourseExam, Curriculum } from "./courseSchedule";

export const COURSE_WAIT_MS = 48 * 60 * 60 * 1000;
export type CourseItem = {
  id: string; source: "pdf" | "graded"; subject: string; chapter: string;
  curriculum: Curriculum; title: string; createdAt: string;
};
export type CourseCompletion = { id: string; source: CourseItem["source"]; subject: string; completedAt: string };
export type CourseStatus = "completed" | "available" | "waiting" | "missed" | "locked";
export type CourseProgressItem = CourseItem & { status: CourseStatus; dueAt: number | null; completedAt?: string };

export const progressKey = (item: Pick<CourseItem, "source" | "id">) => item.source + ":" + item.id;
export const scheduledTime = (plan: CourseExam) => Date.parse(plan.date + "T" + plan.time.slice(0, 5) + ":00+03:00");
// The student has until midnight on the due day, Baghdad time. Late exams remain open for makeup.
export const deadlineFor = (due: number) => {
  const offset = 3 * 60 * 60 * 1000;
  const day = 24 * 60 * 60 * 1000;
  return (Math.floor((due + offset) / day) + 1) * day - offset;
};

export function calculateCourseProgress(
  plans: readonly CourseExam[], items: readonly CourseItem[], completions: readonly CourseCompletion[],
  now = Date.now(),
): CourseProgressItem[] {
  const done = new Map(completions.map(entry => [progressKey(entry), entry]));
  const result: CourseProgressItem[] = [];
  for (const plan of plans) {
    // One sequence per subject (even after switching curriculum or chapter).
    const queue = items.filter(item => item.subject === plan.subject && item.curriculum === plan.curriculum)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || progressKey(a).localeCompare(progressKey(b)));
    const latest = completions.filter(entry => entry.subject === plan.subject)
      .reduce((max, entry) => Math.max(max, Date.parse(entry.completedAt) || 0), 0);
    const firstDue = scheduledTime(plan);
    const dueAt = Math.max(firstDue, latest ? latest + COURSE_WAIT_MS : 0);
    let pendingSeen = false;
    for (const item of queue) {
      const completion = done.get(progressKey(item));
      if (completion) {
        result.push({ ...item, status: "completed", dueAt: null, completedAt: completion.completedAt });
      } else if (pendingSeen || !Number.isFinite(dueAt)) {
        result.push({ ...item, status: "locked", dueAt: null });
      } else {
        pendingSeen = true;
        result.push({ ...item, dueAt, status: now < dueAt ? "waiting" : now >= deadlineFor(dueAt) ? "missed" : "available" });
      }
    }
  }
  return result;
}
export const canTake = (status: CourseStatus) => status === "available" || status === "missed";

// Free exams keep genuine completions but never impose the plan's due date or
// 48-hour lock. Imported inventory is still filtered by the selected curriculum.
export function calculateFreeCourseProgress(items: readonly CourseItem[], completions: readonly CourseCompletion[],
  curriculum: Curriculum): CourseProgressItem[] {
  const done = new Map(completions.map(entry => [progressKey(entry), entry]));
  return items.filter(item => item.curriculum === curriculum)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || progressKey(a).localeCompare(progressKey(b)))
    .map(item => {
      const completion = done.get(progressKey(item));
      return completion ? { ...item, status: "completed", dueAt: null, completedAt: completion.completedAt }
        : { ...item, status: "available", dueAt: null };
    });
}
