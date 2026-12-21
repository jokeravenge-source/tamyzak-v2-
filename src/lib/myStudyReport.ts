import { baghdadReportBounds, baghdadReportDate } from "../../supabase/functions/_shared/baghdadReportDay";

export type StudyReportRow = {
  id: string;
  subject: string | null;
  created_at: string;
  duration_seconds: number;
  study_periods: unknown;
  flight_credit_id: string | null;
};

export type StudyReportDay = {
  date: string;
  seconds: number;
  roomSeconds: number;
  flightSeconds: number;
  sessions: number;
  subjectSeconds: Map<string, number>;
};

type Span = [number, number];
const DAY = 86_400_000;

function timestamp(value: string): number {
  // PostgreSQL's multirange text uses a space and can omit offset minutes.
  return Date.parse(value.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
}

function focusSpans(value: unknown): Span[] | null {
  if (typeof value !== "string" || !value.startsWith("{") || !value.endsWith("}")) return null;
  if (value === "{}") return [];
  const ranges = /\["([^"]+)","([^"]+)"\)/g;
  const spans: Span[] = [];
  let offset = 1;
  for (const match of value.matchAll(ranges)) {
    if (match.index !== offset) return null;
    const start = timestamp(match[1]), end = timestamp(match[2]);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start ||
        start < (spans.at(-1)?.[1] ?? -Infinity) || end - start > 366 * DAY) return null;
    spans.push([start, end]);
    offset += match[0].length;
    if (value[offset] === ",") offset++;
  }
  return offset === value.length - 1 && spans.length ? spans : null;
}

export function shiftReportDay(date: string, amount: number): string {
  return new Date(Date.parse(date + "T00:00:00Z") + amount * DAY).toISOString().slice(0, 10);
}

export function shiftReportMonth(month: string, amount: number): string {
  const date = new Date(month + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}

function emptyDay(date: string): StudyReportDay {
  return { date, seconds: 0, roomSeconds: 0, flightSeconds: 0, sessions: 0, subjectSeconds: new Map() };
}

/** Use the recorded duration once, allocating actual focus ranges across Baghdad midnights.
 * Old rows without focus ranges use the same end-minus-duration estimate as the study ledger.
 * If a row has unusable range metadata, retain the saved duration on its recorded date. */
export function summarizeStudyReport(rows: readonly StudyReportRow[]) {
  const days = new Map<string, StudyReportDay>();
  const seen = new Set<string>();
  let totalSeconds = 0;
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const seconds = Math.floor(row.duration_seconds);
    const end = Date.parse(row.created_at);
    if (!Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(end)) continue;
    const subject = row.subject?.trim() || "general";
    const spans = row.study_periods == null && seconds <= 366 * 86400
      ? [[end - seconds * 1000, end] as Span]
      : focusSpans(row.study_periods);
    const byDate = new Map<string, number>();
    for (const [start, finish] of spans ?? []) {
      for (let cursor = start; cursor < finish;) {
        const date = baghdadReportDate(new Date(cursor));
        const next = Math.min(finish, Date.parse(baghdadReportBounds(date).end));
        byDate.set(date, (byDate.get(date) ?? 0) + next - cursor);
        cursor = next;
      }
    }
    // The database stores integer seconds. Preserve that exact total even if
    // its ranges have fractional seconds or differ slightly due to rounding.
    if (!byDate.size) byDate.set(baghdadReportDate(new Date(end)), 1);
    const sum = [...byDate.values()].reduce((a, b) => a + b, 0);
    let cumulative = 0, allocated = 0;
    for (const [date, weight] of byDate) {
      cumulative += weight;
      const next = Math.round(cumulative / sum * seconds);
      const share = next - allocated;
      allocated = next;
      if (!share) continue;
      const day = days.get(date) ?? emptyDay(date);
      day.seconds += share;
      day.subjectSeconds.set(subject, (day.subjectSeconds.get(subject) ?? 0) + share);
      day.sessions++;
      if (row.flight_credit_id) day.flightSeconds += share;
      else day.roomSeconds += share;
      days.set(date, day);
    }
    totalSeconds += seconds;
  }
  return { totalSeconds, days, studyDays: days.size, firstDay: [...days.keys()].sort()[0] ?? null };
}

export type StudyReport = ReturnType<typeof summarizeStudyReport>;

export function reportMonthDays(report: StudyReport, month: string, today: string): StudyReportDay[] {
  const end = shiftReportMonth(month, 1) + "-01";
  const days: StudyReportDay[] = [];
  for (let date = month + "-01"; date < end && date <= today; date = shiftReportDay(date, 1)) {
    days.push(report.days.get(date) ?? emptyDay(date));
  }
  return days.reverse();
}

export function reportRecentSeconds(report: StudyReport, today: string, days: number) {
  let total = 0;
  for (let i = 0; i < days; i++) total += report.days.get(shiftReportDay(today, -i))?.seconds ?? 0;
  return total;
}

export function reportRecentDays(report: StudyReport, today: string, days: number): StudyReportDay[] {
  return Array.from({ length: days }, (_, offset) => {
    const date = shiftReportDay(today, -offset);
    return report.days.get(date) ?? emptyDay(date);
  });
}

export function reportSubjectTotals(days: readonly StudyReportDay[]) {
  const totals = new Map<string, number>();
  for (const day of days) {
    for (const [subject, seconds] of day.subjectSeconds) {
      totals.set(subject, (totals.get(subject) ?? 0) + seconds);
    }
  }
  return [...totals].sort(([a, secondsA], [b, secondsB]) => secondsB - secondsA || a.localeCompare(b));
}
