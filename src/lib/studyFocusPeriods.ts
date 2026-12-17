import { MAX_SESSION_SECONDS } from "./sessionPresenceClock";

export type StudyFocusPeriod = [start: number, end: number];
export const STUDY_CHECK_IN_SECONDS = 2 * 60 * 60;

export function restoreStudyCheckIn(value: unknown, accumulated: number): number {
  // An earlier release may have confirmed at a different interval. Keep that
  // point so the next confirmation is two hours after the previous one.
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= accumulated) return value;
  return accumulated - accumulated % STUDY_CHECK_IN_SECONDS;
}

export function studyRunLimit(lastCheckIn: number, phaseStart: number, workMinutes: number | null): number {
  return Math.min(MAX_SESSION_SECONDS, lastCheckIn + STUDY_CHECK_IN_SECONDS,
    workMinutes === null ? MAX_SESSION_SECONDS : phaseStart + workMinutes * 60);
}

export function elapsedStudySeconds(accumulated: number, startedAt: number, now = Date.now(), limit = MAX_SESSION_SECONDS): number {
  const extra = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  return Math.min(MAX_SESSION_SECONDS, Math.max(accumulated, Math.min(limit, accumulated + extra)));
}

/** Close only the portion added to the timer's elapsed total by this run. */
export function appendFocusRun(periods: StudyFocusPeriod[], startedAt: number, seconds: number): void {
  const end = startedAt + seconds * 1000;
  const start = Math.max(startedAt, periods.at(-1)?.[1] ?? 0);
  if (startedAt > 0 && end > start) periods.push([start, end]);
}

export function restoreFocusPeriods(value: unknown, accumulated: number, now: number): StudyFocusPeriod[] {
  if (!Array.isArray(value)) return [];
  const periods: StudyFocusPeriod[] = [];
  let remaining = accumulated * 1000;
  for (const candidate of value) {
    if (!Array.isArray(candidate) || candidate.length !== 2) return [];
    const [start, end] = candidate;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
        start <= 0 || end <= start || end > now || start < (periods.at(-1)?.[1] ?? 0)) return [];
    remaining -= end - start;
    if (remaining < 0) return [];
    periods.push([start, end]);
  }
  return periods;
}

export function trimFocusRuns(periods: StudyFocusPeriod[], removedSeconds: number): void {
  let remaining = removedSeconds * 1000;
  while (periods.length && remaining > 0) {
    const [start, end] = periods[periods.length - 1];
    const dropped = Math.min(end - start, remaining);
    if (end - dropped > start) periods[periods.length - 1] = [start, end - dropped];
    else periods.pop();
    remaining -= dropped;
  }
}

export function focusPeriodsMultirange(periods: StudyFocusPeriod[], clockOffsetMs = 0): string {
  const ranges = periods.map(([start, end]) =>
    `["${new Date(start + clockOffsetMs).toISOString()}","${new Date(end + clockOffsetMs).toISOString()}")`);
  return `{${ranges.join(",")}}`;
}
