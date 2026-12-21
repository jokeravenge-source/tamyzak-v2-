import { describe, expect, it } from "vitest";
import { countRoomStatuses, filterRoomStatusRows, reportSnapshotFresh, roomMemberStatus, type RoomStatusRow } from "./roomStatusReport";
import { PRESENCE_FRESH_MS } from "./sessionPresenceClock";
import type { StudyTimerDisplay } from "./studyTimerDisplay";

const now = Date.parse("2026-12-21T15:00:00Z");
const presence = (running = true, age = 10_000) => ({
  elapsed_seconds: 120, is_running: running, last_seen_at: new Date(now - age).toISOString(), subject: "math", mission: "Chapter 2",
});
const timer = (extra: Partial<StudyTimerDisplay> = {}): StudyTimerDisplay => ({
  seconds: 60, isRunning: true, direction: "down", sampledAt: now - 1000, ...extra,
});

describe("current room status", () => {
  it("distinguishes running, break, paused and absent timers", () => {
    expect(roomMemberStatus({ presence: presence(), now, snapshotFresh: true })).toMatchObject({ status: "focus", seconds: 130, subject: "math" });
    expect(roomMemberStatus({ presence: presence(false), timer: timer({ focus: { periods: [], run: null } }), now, snapshotFresh: true })).toMatchObject({ status: "break", seconds: 59 });
    expect(roomMemberStatus({ presence: presence(false), now, snapshotFresh: true })).toMatchObject({ status: "paused", seconds: 120 });
    expect(roomMemberStatus({ now, snapshotFresh: true })).toEqual({ status: "waiting", seconds: null });
  });
  it("never marks a stale heartbeat or unfetched roster as confirmed", () => {
    expect(roomMemberStatus({ presence: presence(true, PRESENCE_FRESH_MS + 1), timer: timer(), now, snapshotFresh: true })).toEqual({ status: "unknown", seconds: null });
    expect(roomMemberStatus({ presence: presence(), now, snapshotFresh: false })).toEqual({ status: "unknown", seconds: null });
    expect(roomMemberStatus({ now, snapshotFresh: false })).toEqual({ status: "unknown", seconds: null });
  });
  it("does not mistake a retained realtime clock from a disconnected client for a break", () => {
    expect(roomMemberStatus({ presence: presence(), timer: timer({ focusEndedAt: now - 2, focus: { periods: [], run: null } }), now, snapshotFresh: true })).toMatchObject({ status: "focus", seconds: 130 });
  });
  it("stops counting focus or break after a known end", () => {
    expect(roomMemberStatus({ presence: presence(), timer: timer({ seconds: 1, focus: { periods: [], run: [now - 2000, now] } }), now, snapshotFresh: true })).toMatchObject({ status: "paused", seconds: 0 });
    expect(roomMemberStatus({ presence: presence(false), timer: timer({ seconds: 1, focus: { periods: [], run: null } }), now, snapshotFresh: true })).toMatchObject({ status: "paused", seconds: 0 });
  });
  it("uses the local timer immediately without hiding a timer on another device", () => {
    expect(roomMemberStatus({ now, snapshotFresh: false, local: { started: true, running: false, displayRunning: true, seconds: 20 } })).toMatchObject({ status: "break", seconds: 20 });
    expect(roomMemberStatus({ presence: presence(), now, snapshotFresh: true, local: { started: false, running: false, displayRunning: false, seconds: 0 } })).toMatchObject({ status: "focus" });
  });
  it("expires the snapshot and rejects a snapshot belonging to another room", () => {
    const snapshot = { key: "room1", updatedAt: now, failed: false };
    expect(reportSnapshotFresh(snapshot, "room1", now)).toBe(true);
    expect(reportSnapshotFresh(snapshot, "room2", now)).toBe(false);
    expect(reportSnapshotFresh(snapshot, "room1", now + PRESENCE_FRESH_MS + 1)).toBe(false);
  });
  it("counts every member and filters by status and search without mutating the roster", () => {
    const rows: RoomStatusRow[] = [
      { userId: "1", name: "Ali", status: "focus", seconds: 30, mission: "Math" },
      { userId: "2", name: "Sara", status: "unknown", seconds: null },
      { userId: "3", name: "Zahra", status: "focus", seconds: 40, isMe: true },
    ];
    expect(countRoomStatuses(rows)).toEqual({ focus: 2, break: 0, paused: 0, waiting: 0, unknown: 1 });
    expect(filterRoomStatusRows(rows, "focus", "").map(row => row.userId)).toEqual(["3", "1"]);
    expect(filterRoomStatusRows(rows, "all", "math").map(row => row.userId)).toEqual(["1"]);
    expect(rows[0].userId).toBe("1");
  });
});
