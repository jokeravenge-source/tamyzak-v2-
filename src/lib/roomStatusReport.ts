import { elapsedFromFreshPresence, PRESENCE_FRESH_MS } from "./sessionPresenceClock";
import { displayedStudyTimerSeconds, isStudyTimerFocusing, type StudyTimerDisplay } from "./studyTimerDisplay";

export const ROOM_STATUS_ORDER = ["focus", "break", "paused", "waiting", "unknown"] as const;
export type RoomMemberStatus = typeof ROOM_STATUS_ORDER[number];
export type RoomStatusPresence = Parameters<typeof elapsedFromFreshPresence>[0] & {
  subject?: string;
  mission?: string;
};
export type LocalRoomTimer = {
  started: boolean;
  running: boolean;
  displayRunning: boolean;
  seconds: number;
  subject?: string;
};
export type RoomStatus = {
  status: RoomMemberStatus;
  seconds: number | null;
  subject?: string;
  mission?: string;
};
export type RoomStatusRow = RoomStatus & { userId: string; name: string; isMe?: boolean };
export type RoomReportSnapshot = { key: string; updatedAt: number | null; failed: boolean };

export function reportSnapshotFresh(snapshot: RoomReportSnapshot | null, key: string, now: number): boolean {
  if (snapshot?.key !== key || snapshot.updatedAt === null) return false;
  const age = now - snapshot.updatedAt;
  return age >= 0 && age <= PRESENCE_FRESH_MS;
}

/**
 * Report the timer state, not a claim about what the person is physically doing.
 * The lounge intentionally retains old clocks for backgrounded tabs; a live report
 * instead requires a fresh DB heartbeat and never treats a stale row as online.
 */
export function roomMemberStatus({
  presence, timer, local, now, snapshotFresh,
}: {
  presence?: RoomStatusPresence;
  timer?: StudyTimerDisplay;
  local?: LocalRoomTimer;
  now: number;
  snapshotFresh: boolean;
}): RoomStatus {
  if (local?.started) {
    return {
      status: local.running ? "focus" : local.displayRunning ? "break" : "paused",
      seconds: Number.isFinite(local.seconds) && local.seconds >= 0 ? Math.floor(local.seconds) : null,
      subject: local.subject || presence?.subject,
      mission: presence?.mission,
    };
  }
  if (!snapshotFresh) return { status: "unknown", seconds: null };
  // An absent local timer does not override a fresh remote timer on another device.
  if (!presence) return { status: "waiting", seconds: null };
  const elapsed = elapsedFromFreshPresence(presence, now);
  if (elapsed === null) return { status: "unknown", seconds: null };

  const age = timer ? now - (timer.observedAt ?? timer.sampledAt) : Infinity;
  const live = timer && timer.focusEndedAt === undefined && age >= -PRESENCE_FRESH_MS && age <= PRESENCE_FRESH_MS ? timer : undefined;
  const display = displayedStudyTimerSeconds(live, now);
  const clock = display === null ? undefined : live;
  // A countdown reaching zero, or a bounded focus run reaching its deadline,
  // cannot be reported as an ongoing focus/break period from that snapshot.
  const focusExpired = clock?.focus?.run &&
    Math.max(0, age) >= clock.focus.run[1] - clock.sampledAt;
  const clockEnded = !!clock && (focusExpired || (clock.direction === "down" && display === 0));
  const focusing = clockEnded ? false : isStudyTimerFocusing(clock, presence.is_running);
  const onBreak = !focusing && !clockEnded && !!clock?.isRunning;
  return {
    status: focusing ? "focus" : onBreak ? "break" : "paused",
    seconds: display ?? elapsed,
    subject: presence.subject,
    mission: presence.mission,
  };
}

export function countRoomStatuses(rows: readonly RoomStatusRow[]) {
  const counts: Record<RoomMemberStatus, number> = { focus: 0, break: 0, paused: 0, waiting: 0, unknown: 0 };
  for (const row of rows) counts[row.status]++;
  return counts;
}

export function filterRoomStatusRows(rows: readonly RoomStatusRow[], status: RoomMemberStatus | "all", query: string) {
  const search = query.trim().toLocaleLowerCase();
  return rows.filter(row => (status === "all" || row.status === status) &&
    (!search || [row.name, row.subject, row.mission].some(value => value?.toLocaleLowerCase().includes(search))))
    .sort((a, b) => Number(!!b.isMe) - Number(!!a.isMe) ||
      ROOM_STATUS_ORDER.indexOf(a.status) - ROOM_STATUS_ORDER.indexOf(b.status) ||
      a.name.localeCompare(b.name));
}
