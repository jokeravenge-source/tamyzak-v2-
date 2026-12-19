import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { takePendingCompanionAutoSave } from "@/lib/studyCompanion";
import { displayedStudyTimerSeconds, STUDY_SESSION_STORAGE_KEY, type StudyTimerDisplay } from "@/lib/studyTimerDisplay";
import { STUDY_TIMER_LEASE_LOST } from "@/lib/studyTimerLease";

type TimerPayload = StudyTimerDisplay & { user_id: string };
type FakeChannel = {
  state: Record<string, TimerPayload[]>;
  sync: () => void;
  status: (status: string) => void;
  on: (type: string, filter: unknown, callback: () => void) => FakeChannel;
  subscribe: (callback: (status: string) => void) => FakeChannel;
  presenceState: () => Record<string, TimerPayload[]>;
  track: (payload: TimerPayload) => Promise<string>;
  untrack: () => Promise<string>;
};

const backend = vi.hoisted(() => ({
  channels: [] as FakeChannel[],
  removed: vi.fn(),
  rpc: vi.fn(),
  alarm: vi.fn(),
}));

vi.mock("@/lib/studyTimerAudio", () => ({ playStudyTimerAlarm: backend.alarm }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: "self" }, access_token: "test-token", expires_at: 20_000 } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
    removeChannel: backend.removed,
    rpc: backend.rpc,
    channel: () => {
      const ch: FakeChannel = {
        state: {},
        sync: (() => {}) as () => void,
        status: ((_status: string) => {}) as (status: string) => void,
        on: vi.fn((_type: string, _filter: unknown, callback: () => void) => { ch.sync = callback; return ch; }),
        subscribe: vi.fn((callback: (status: string) => void) => { ch.status = callback; callback("SUBSCRIBED"); return ch; }),
        presenceState: () => ch.state,
        track: vi.fn(async (payload: TimerPayload) => { ch.state.self = [payload]; ch.sync(); return "ok"; }),
        untrack: vi.fn(async () => { delete ch.state.self; ch.sync(); return "ok"; }),
      };
      backend.channels.push(ch);
      return ch;
    },
  },
}));

import { notifyStudyTimerChanged, StudyTimerPresenceSync, useStudyTimerPresence } from "./useStudyTimerPresence";

function RoomClock({ userId = "peer" }: { userId?: string }) {
  const timers = useStudyTimerPresence();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);
  return <output>{displayedStudyTimerSeconds(timers[userId], now) ?? "none"}</output>;
}

const now = 1_000_000;
const focusRange = (start: number, end: number) => `{["${new Date(start).toISOString()}","${new Date(end).toISOString()}")}`;
const activeSession = {
  userId: "self", timerId: "00000000-0000-4000-8000-000000000001", clockOffsetMs: 0,
  subject: "chemistry", started: true, running: true,
  accumulated: 0, startedAt: now - 20_000,
  pomodoro: true, pomodoroWorkMin: 50, phase: "work", phaseStartSeconds: 0,
};

async function mountPublisher() {
  render(<StudyTimerPresenceSync />);
  await act(async () => {});
}

function setPeerSnapshot(extra: Partial<TimerPayload> = {}) {
  const ch = backend.channels[0];
  ch.state.peer = [{ user_id: "peer", seconds: 3000, direction: "down", isRunning: true, sampledAt: now - 5000, ...extra }];
  act(() => ch.sync());
}

beforeEach(() => {
  localStorage.clear();
  backend.channels.length = 0;
  backend.removed.mockClear();
  backend.alarm.mockClear();
  backend.rpc.mockReset().mockResolvedValue({ data: { active: true, saved: null }, error: null });
  vi.useFakeTimers();
  vi.setSystemTime(now);
});

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("room timer synchronization", () => {
  it("does not open a socket when there is no active timer or room viewer", async () => {
    await mountPublisher();
    expect(backend.channels).toHaveLength(0);
  });

  it("publishes the focus countdown and applies pause immediately", async () => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify(activeSession));
    await mountPublisher();
    const ch = backend.channels[0];
    expect(ch.track).toHaveBeenLastCalledWith(expect.objectContaining({ user_id: "self", seconds: 2980, direction: "down", isRunning: true }));
    expect(backend.rpc).toHaveBeenLastCalledWith("checkpoint_study_timer", expect.objectContaining({
      _timer_id: activeSession.timerId, _elapsed_seconds: 20, _is_running: true,
      _focus_periods: focusRange(now - 20_000, now),
      _notice_start: new Date(now - 20_000).toISOString(),
      _notice_end: new Date(now + 2_980_000).toISOString(),
      _notice_reason: "break",
    }));
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
      ...activeSession, running: false, accumulated: 20, startedAt: null, focusPeriods: [[now - 20_000, now]],
    }));
    act(() => notifyStudyTimerChanged());
    expect(ch.track).toHaveBeenLastCalledWith(expect.objectContaining({ seconds: 2980, isRunning: false }));
    expect(backend.rpc).toHaveBeenLastCalledWith("checkpoint_study_timer", expect.objectContaining({
      _elapsed_seconds: 20, _is_running: false, _focus_periods: focusRange(now - 20_000, now),
    }));
    act(() => vi.advanceTimersByTime(10_000));
    expect(ch.track).toHaveBeenLastCalledWith(expect.objectContaining({ seconds: 2980, isRunning: false }));
  });

  it("keeps a break countdown running without counting it as study time", async () => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
      ...activeSession, running: false, accumulated: 3000, phase: "rest", restEndsAt: now + 600_000,
    }));
    await mountPublisher();
    act(() => vi.advanceTimersByTime(10_000));
    expect(backend.channels[0].track).toHaveBeenLastCalledWith(expect.objectContaining({ seconds: 590, isRunning: true }));
    expect(JSON.parse(localStorage.getItem(STUDY_SESSION_STORAGE_KEY)!).accumulated).toBe(3000);
  });

  it("keeps publishing when the room view unmounts and reuses its one channel", async () => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify(activeSession));
    await mountPublisher();
    const room = render(<RoomClock userId="self" />);
    expect(screen.getByRole("status").textContent).toBe("2980");
    room.unmount();
    act(() => vi.advanceTimersByTime(10_000));
    expect(backend.channels).toHaveLength(1);
    expect(backend.removed).not.toHaveBeenCalled();
    expect(backend.channels[0].track).toHaveBeenLastCalledWith(expect.objectContaining({ seconds: 2970 }));
    expect(backend.rpc).toHaveBeenLastCalledWith("checkpoint_study_timer", expect.objectContaining({ _elapsed_seconds: 30 }));
  });

  it("removes an expired timer snapshot after the account rejects its heartbeat", async () => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify(activeSession));
    backend.rpc.mockResolvedValue({ data: { active: false, saved: null }, error: null });
    await mountPublisher();
    expect(localStorage.getItem(STUDY_SESSION_STORAGE_KEY)).toBeNull();
    expect(backend.removed).toHaveBeenCalledTimes(1);
  });

  it("keeps the authenticated exit checkpoint in flight when the page closes", async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ active: true, saved: null }) });
    vi.stubGlobal("fetch", fetch);
    try {
      localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify(activeSession));
      await mountPublisher();
      act(() => vi.advanceTimersByTime(3000));
      await act(async () => { window.dispatchEvent(new Event("pagehide")); });
      expect(backend.rpc).toHaveBeenCalledTimes(1);
      expect(fetch).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/\/rest\/v1\/rpc\/checkpoint_study_timer$/), expect.objectContaining({
        method: "POST", keepalive: true, headers: expect.objectContaining({ Authorization: "Bearer test-token" }),
      }));
      expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({
        _timer_id: activeSession.timerId, _sampled_at: new Date(now + 3000).toISOString(),
        _elapsed_seconds: 23, _focus_periods: focusRange(now - 20_000, now + 3000),
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("retries a missed checkpoint as soon as the connection returns", async () => {
    backend.rpc.mockResolvedValueOnce({ data: null, error: { message: "Offline" } });
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify(activeSession));
    await mountPublisher();
    act(() => vi.advanceTimersByTime(3000));
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(backend.rpc).toHaveBeenCalledTimes(2);
    expect(backend.rpc).toHaveBeenLastCalledWith("checkpoint_study_timer", expect.objectContaining({ _elapsed_seconds: 23 }));
  });

  it("falls back to an ordered checkpoint while Telegram scheduling is pending", async () => {
    backend.rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify(activeSession));
    await mountPublisher();
    expect(backend.rpc).toHaveBeenLastCalledWith("checkpoint_study_timer", expect.objectContaining({
      _sampled_at: new Date(now).toISOString(),
    }));
    expect(backend.rpc.mock.lastCall?.[1]).not.toHaveProperty("_notice_start");
  });

  it("uses the original server sync while the checkpoint migration is pending", async () => {
    backend.rpc
      .mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } })
      .mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify(activeSession));
    await mountPublisher();
    expect(backend.rpc).toHaveBeenLastCalledWith("sync_study_timer", expect.objectContaining({
      _focus_periods: focusRange(now - 20_000, now),
    }));
    expect(backend.rpc.mock.lastCall?.[1]).not.toHaveProperty("_sampled_at");
  });

  it("clears the ended timer and hands its saved time to the returning student", async () => {
    const saved = { id: activeSession.timerId, durationSeconds: 3600, points: 10, endReason: "midnight" };
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify(activeSession));
    backend.rpc.mockResolvedValue({ data: { active: false, saved }, error: null });
    const onEnd = vi.fn();
    window.addEventListener(STUDY_TIMER_LEASE_LOST, onEnd, { once: true });
    await mountPublisher();
    expect(localStorage.getItem(STUDY_SESSION_STORAGE_KEY)).toBeNull();
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ detail: { timerId: saved.id, saved } }));
    expect(takePendingCompanionAutoSave("another student")).toBeNull();
    expect(takePendingCompanionAutoSave("self")).toEqual({ userId: "self", durationSeconds: 3600, reason: "midnight" });
    expect(takePendingCompanionAutoSave("self")).toBeNull();
    expect(backend.alarm).not.toHaveBeenCalled();
  });

  it("plays the two-hour reminder once and synchronizes the pause away from the Sessions page", async () => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
      ...activeSession, accumulated: 7_198, startedAt: now, pomodoro: false, lastCheckInSeconds: 0,
    }));
    await mountPublisher();
    expect(backend.rpc).toHaveBeenLastCalledWith("checkpoint_study_timer", expect.objectContaining({
      _notice_end: new Date(now + 2000).toISOString(),
      _notice_reason: "check_in",
    }));
    await act(async () => { vi.advanceTimersByTime(1999); });
    expect(backend.alarm).not.toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(1); });
    expect(backend.alarm).toHaveBeenCalledExactlyOnceWith("check-in");
    expect(backend.rpc).toHaveBeenLastCalledWith("checkpoint_study_timer", expect.objectContaining({
      _elapsed_seconds: 7_200, _is_running: false, _focus_periods: focusRange(now, now + 2000),
    }));
    await act(async () => { vi.advanceTimersByTime(15_000); });
    expect(backend.alarm).toHaveBeenCalledTimes(1);
    expect(backend.rpc).toHaveBeenLastCalledWith("checkpoint_study_timer", expect.objectContaining({ _elapsed_seconds: 7_200 }));
  });

  it("gives a late joiner the countdown and ticks it down between heartbeats", () => {
    render(<RoomClock />);
    setPeerSnapshot();
    expect(screen.getByRole("status").textContent).toBe("2995");
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("status").textContent).toBe("2994");
  });

  it("does not restart a student's clock when another member synchronizes", () => {
    render(<RoomClock />);
    setPeerSnapshot();
    act(() => vi.advanceTimersByTime(1000));
    const ch = backend.channels[0];
    ch.state.other = [{ user_id: "other", seconds: 5, direction: "up", isRunning: true, sampledAt: Date.now() }];
    act(() => ch.sync());
    expect(screen.getByRole("status").textContent).toBe("2994");
  });

  it("only updates a scoped leaderboard for its own participants", () => {
    const selected = new Set(["peer"]);
    const changed = vi.fn();
    function Standings() {
      const snapshots = useStudyTimerPresence(true, selected);
      useEffect(() => { changed(snapshots); }, [snapshots]);
      return null;
    }
    render(<Standings />);
    setPeerSnapshot();
    expect(changed).toHaveBeenCalledTimes(2);
    const ch = backend.channels[0];
    ch.state.unrelated = [{ user_id: "unrelated", seconds: 5, direction: "up", isRunning: true, sampledAt: now }];
    act(() => ch.sync());
    expect(changed).toHaveBeenCalledTimes(2);
    setPeerSnapshot({ seconds: 2990, sampledAt: now });
    expect(changed).toHaveBeenCalledTimes(3);
  });

  it("anchors changed snapshots to local time when device clocks differ", () => {
    render(<RoomClock />);
    setPeerSnapshot();
    setPeerSnapshot({ seconds: 2980, sampledAt: now - 30_000 });
    expect(screen.getByRole("status").textContent).toBe("2980");
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("status").textContent).toBe("2979");
  });

  it("retains the countdown through a short remote socket disconnect", () => {
    render(<RoomClock />);
    setPeerSnapshot();
    const ch = backend.channels[0];
    ch.state = {};
    act(() => ch.sync());
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByRole("status").textContent).toBe("2985");
  });

  it("untracks a stopped session immediately", async () => {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify(activeSession));
    await mountPublisher();
    render(<RoomClock />);
    localStorage.removeItem(STUDY_SESSION_STORAGE_KEY);
    act(() => notifyStudyTimerChanged());
    expect(backend.channels[0].untrack).toHaveBeenCalled();
  });
});
