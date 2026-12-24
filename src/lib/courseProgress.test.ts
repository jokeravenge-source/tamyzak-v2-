import { describe, expect, it } from "vitest";
import { calculateCourseProgress, calculateFreeCourseProgress, COURSE_WAIT_MS, deadlineFor, scheduledTime, type CourseItem } from "./courseProgress";
import type { CourseExam } from "./courseSchedule";
const plan = (subject: string): CourseExam => ({ subject, chapter: "ch-3", curriculum: "ar", date: "2026-12-24", time: "21:00" });
const entry = (id: string, subject: string, source: CourseItem["source"], createdAt: string): CourseItem =>
  ({ id, subject, source, title: id, chapter: "ch-3", curriculum: "ar", createdAt });
const plans = [plan("chemistry"), plan("physics")];
const items = [entry("B", "chemistry", "graded", "2026-12-02T00:00:00Z"),
  entry("C", "physics", "pdf", "2026-12-03T00:00:00Z"),
  entry("A", "chemistry", "pdf", "2026-12-01T00:00:00Z")];
const due = scheduledTime(plans[0]);
describe("Tamayzak course progression", () => {
  it("locks exams until plan start and opens overdue exam for makeup at Baghdad midnight", () => {
    expect(calculateCourseProgress(plans, items, [], due - 1).map(x => x.status)).toEqual(["waiting", "locked", "waiting"]);
    expect(calculateCourseProgress(plans, items, [], due).map(x => x.status)).toEqual(["available", "locked", "available"]);
    expect(calculateCourseProgress(plans, items, [], deadlineFor(due)).map(x => x.status)).toEqual(["missed", "locked", "missed"]);
  });
  it("unlocks exactly 48 hours after completion without locking another subject", () => {
    const finishedAt = due + 3600000;
    const done = [{ id: "A", source: "pdf" as const, subject: "chemistry", completedAt: new Date(finishedAt).toISOString() }];
    const before = calculateCourseProgress(plans, items, done, finishedAt + COURSE_WAIT_MS - 1);
    expect(before.map(x => x.status)).toEqual(["completed", "waiting", "missed"]);
    expect(before[1].dueAt).toBe(finishedAt + COURSE_WAIT_MS);
    expect(calculateCourseProgress(plans, items, done, finishedAt + COURSE_WAIT_MS).map(x => x.status))
      .toEqual(["completed", "available", "missed"]);
  });
  it("honors prior completion after switching curriculum and treats subjects independently", () => {
    const done = [{ id: "past", source: "graded" as const, subject: "chemistry", completedAt: new Date(due).toISOString() }];
    expect(calculateCourseProgress(plans, items, done, due+1).map(x => x.status)).toEqual(["waiting", "locked", "available"]);
  });
});

it("free catalog keeps completions and exposes other papers immediately", () => {
  const mixed = [...items, { ...items[0], id: "en-only", curriculum: "en" as const }];
  const done = [{ id: "B", source: "graded" as const, subject: "chemistry", completedAt: new Date(due).toISOString() }];
  expect(calculateFreeCourseProgress(mixed, done, "ar").map(e => [e.id,e.status,e.dueAt]))
    .toEqual([["A","available",null],["B","completed",null],["C","available",null]]);
});
