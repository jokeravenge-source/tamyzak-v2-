import { describe, expect, it } from "vitest";
import { reportMonthDays, reportRecentSeconds, reportRecentDays, reportSubjectTotals, shiftReportMonth, summarizeStudyReport, type StudyReportRow } from "./myStudyReport";

function row(id: string, duration_seconds: number, created_at: string, study_periods: unknown = null, flight_credit_id: string | null = null): StudyReportRow {
  return { id, subject: "general", duration_seconds, created_at, study_periods, flight_credit_id };
}

describe("personal study report", () => {
  it("counts all saved sources once and splits focus at Baghdad midnight without counting a pause", () => {
    const timer = row("timer", 5400, "2026-12-21T23:00:00Z",
      '{["2026-12-21 20:30:00+00","2026-12-21 21:30:00+00"),["2026-12-21 22:30:00+00","2026-12-21 23:00:00+00")}');
    const flight = row("flight", 1800, "2026-12-22T10:00:00Z",
      '{["2026-12-22 09:30:00+00","2026-12-22 10:00:00+00")}', "flight-receipt");
    const physics = { ...timer, subject: "physics" };
    const report = summarizeStudyReport([physics, flight, physics, row("zero", 0, "2026-12-22T11:00:00Z", "{}")]);
    expect(report.totalSeconds).toBe(7200);
    expect(report.firstDay).toBe("2026-12-21");
    expect(report.studyDays).toBe(2);
    expect(report.days.get("2026-12-21")).toEqual({ date: "2026-12-21", seconds: 1800, sessions: 1, roomSeconds: 1800, flightSeconds: 0, subjectSeconds: new Map([["physics", 1800]]) });
    expect(report.days.get("2026-12-22")).toEqual({ date: "2026-12-22", seconds: 5400, sessions: 2, roomSeconds: 3600, flightSeconds: 1800, subjectSeconds: new Map([["physics", 3600], ["general", 1800]]) });
    expect(reportRecentSeconds(report, "2026-12-22", 7)).toBe(7200);
    expect(reportSubjectTotals(reportRecentDays(report, "2026-12-22", 1))).toEqual([["physics", 3600], ["general", 1800]]);
    expect(reportSubjectTotals(reportRecentDays(report, "2026-12-22", 7))).toEqual([["physics", 5400], ["general", 1800]]);
  });

  it("keeps exact saved totals across fractional ranges and day boundaries", () => {
    const report = summarizeStudyReport([row("fraction", 1, "2026-12-22T21:00:00.650Z",
      '{["2026-12-22 20:59:59.100+00","2026-12-22 21:00:00.650+00")}')]);
    expect([...report.days.values()].reduce((sum, day) => sum + day.seconds, 0)).toBe(1);
    expect(report.totalSeconds).toBe(1);
  });

  it("places legacy rows by their estimated time span and retains invalid-range saved totals", () => {
    const report = summarizeStudyReport([
      row("legacy", 7200, "2026-12-21T22:00:00Z"),
      row("invalid", 60, "2026-12-21T22:00:00Z", "unexpected"),
      row("empty", 30, "2026-12-21T22:00:00Z", "{}"),
    ]);
    expect(report.days.get("2026-12-21")?.seconds).toBe(3600);
    expect(report.days.get("2026-12-22")?.seconds).toBe(3690);
    expect(report.totalSeconds).toBe(7290);
  });

  it("includes zero-study days and excludes future days; handles leap months and year changes", () => {
    const report = summarizeStudyReport([row("old", 60, "2024-02-29T12:00:00Z")]);
    expect(reportMonthDays(report, "2024-02", "2026-12-21")).toHaveLength(29);
    expect(reportMonthDays(report, "2026-12", "2026-12-21")).toHaveLength(21);
    expect(reportMonthDays(report, "2024-02", "2026-12-21")[0].seconds).toBe(60);
    expect(reportMonthDays(report, "2024-02", "2026-12-21")[1].seconds).toBe(0);
    expect(shiftReportMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftReportMonth("2026-01", -1)).toBe("2025-12");
  });
});
