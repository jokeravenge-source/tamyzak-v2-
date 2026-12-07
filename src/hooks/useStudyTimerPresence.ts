import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { studyActivityRpc } from "@/lib/studyActivityRpc";
import { appendFocusRun, elapsedStudySeconds, focusPeriodsMultirange } from "@/lib/studyFocusPeriods";
import { notifyCompanionSessionSaved } from "@/lib/studyCompanion";
import { clearStudyTimerSnapshot, readStudyTimerLease, readStudyTimerSnapshot, STUDY_TIMER_LEASE_LOST } from "@/lib/studyTimerLease";
import {
  STUDY_TIMER_HEARTBEAT_MS,
  displayedStudyTimerSeconds,
  readStudyTimerFocus,
  timerDisplayFromPersistedSession,
  type StudyTimerDisplay,
} from "@/lib/studyTimerDisplay";

export const STUDY_TIMER_CHANGED = "study-session-timer-changed";
const listeners = new Set<() => void>();
const emptyTimers: Readonly<Record<string, StudyTimerDisplay>> = {};
let timers = emptyTimers;
let channel: RealtimeChannel | null = null;
let subscribed = false;
let ownerId: string | null = null;
let localTimer: StudyTimerDisplay | null = null;
let lastTracked: StudyTimerDisplay | null = null;

export function notifyStudyTimerChanged() {
  window.dispatchEvent(new Event(STUDY_TIMER_CHANGED));
}

function notifyViewers() {
  listeners.forEach((listener) => listener());
}

function publishTimer() {
  if (!channel || !subscribed) return;
  if (!ownerId || !localTimer) {
    if (lastTracked) void channel.untrack();
    lastTracked = null;
    return;
  }
  const previousSeconds = displayedStudyTimerSeconds(lastTracked ?? undefined, localTimer.sampledAt);
  // Extrapolate locally between heartbeats. Publish controls/phase changes at once,
  // rather than sending a network update for every second on the screen.
  const oldFocus = lastTracked?.focus;
  const focus = localTimer.focus;
  if (lastTracked && localTimer.sampledAt - lastTracked.sampledAt < STUDY_TIMER_HEARTBEAT_MS &&
    lastTracked.direction === localTimer.direction && lastTracked.isRunning === localTimer.isRunning &&
    oldFocus?.run?.[0] === focus?.run?.[0] && oldFocus?.run?.[1] === focus?.run?.[1] &&
    oldFocus?.periods.length === focus?.periods.length &&
    oldFocus?.periods.at(-1)?.[1] === focus?.periods.at(-1)?.[1] &&
    previousSeconds !== null && Math.abs(previousSeconds - localTimer.seconds) <= 1) return;
  lastTracked = localTimer;
  void channel.track({ user_id: ownerId, ...localTimer });
}

function reconcileChannel() {
  // Active timers keep publishing across route changes and background tabs.
  // View-only subscriptions can sleep when the page is hidden.
  const needed = !!localTimer || listeners.size > 0 && !document.hidden;
  if (!needed) {
    if (channel) void supabase.removeChannel(channel);
    channel = null;
    subscribed = false;
    lastTracked = null;
    timers = emptyTimers;
    notifyViewers();
    return;
  }
  if (channel) { publishTimer(); return; }
  const nextChannel = supabase.channel("study_timer_display_v1");
  channel = nextChannel;
  nextChannel.on("presence", { event: "sync" }, () => {
    if (channel !== nextChannel) return;
    // Keep the last clock through short socket disconnects, just like the
    // existing database presence. Room membership still comes from the database.
    const nextTimers: Record<string, StudyTimerDisplay> = {};
    const now = Date.now();
    for (const [userId, timer] of Object.entries(timers)) {
      if (displayedStudyTimerSeconds(timer, now) !== null) {
        nextTimers[userId] = timer.focus && timer.focusEndedAt === undefined ? { ...timer, focusEndedAt: now } : timer;
      }
    }
    const incoming: Record<string, StudyTimerDisplay> = {};
    for (const payloads of Object.values(nextChannel.presenceState<StudyTimerDisplay & { user_id: string }>())) {
      for (const payload of payloads) {
        if (typeof payload.user_id !== "string") continue;
        const current = incoming[payload.user_id];
        if (current && current.sampledAt > payload.sampledAt) continue;
        const previous = timers[payload.user_id];
        const unchanged = previous?.sampledAt === payload.sampledAt &&
          previous.seconds === payload.seconds && previous.direction === payload.direction &&
          previous.isRunning === payload.isRunning;
        const timer: StudyTimerDisplay = unchanged && previous.focusEndedAt === undefined ? previous : {
          seconds: payload.seconds,
          direction: payload.direction,
          isRunning: payload.isRunning,
          sampledAt: payload.sampledAt,
          focus: unchanged ? previous.focus : readStudyTimerFocus(payload.focus, payload.sampledAt),
          // Changed snapshots get a local anchor to avoid device clock skew.
          // A late joiner first advances from the sender's snapshot timestamp.
          observedAt: unchanged ? previous.observedAt : previous ? now : undefined,
        };
        if (displayedStudyTimerSeconds(timer, now) !== null) incoming[payload.user_id] = timer;
      }
    }
    Object.assign(nextTimers, incoming);
    timers = nextTimers;
    notifyViewers();
  }).subscribe((status) => {
    if (channel !== nextChannel) return;
    subscribed = status === "SUBSCRIBED";
    lastTracked = null;
    if (subscribed) publishTimer();
  });
}

function readSnapshot() {
  try { return ownerId ? JSON.parse(readStudyTimerSnapshot() ?? "null") : null; }
  catch { return null; }
}

function refreshLocalTimer(saved = readSnapshot()) {
  localTimer = ownerId && readStudyTimerLease(saved, ownerId) ? timerDisplayFromPersistedSession(saved) : null;
  reconcileChannel();
}

/** Mounted once at the app root so the room clock survives leaving Sessions. */
export function StudyTimerPresenceSync() {
  useEffect(() => {
    let mounted = true;
    let lastHeartbeat: { id: string; subject: string; isRunning: boolean; at: number } | null = null;
    const sync = (event?: Event) => {
      const saved = readSnapshot();
      refreshLocalTimer(saved);
      const userId = ownerId;
      if (!userId || !localTimer) return;
      const lease = readStudyTimerLease(saved, userId);
      if (!lease) return;
      const now = Date.now();
      const isRunning = saved.running === true && saved.phase !== "rest";
      const leavingView = event?.type === "pagehide" || (event?.type === "visibilitychange" && document.hidden);
      if (!leavingView && lastHeartbeat?.id === lease.id && lastHeartbeat.subject === saved.subject &&
          lastHeartbeat.isRunning === isRunning && now >= lastHeartbeat.at && now - lastHeartbeat.at < STUDY_TIMER_HEARTBEAT_MS) return;
      lastHeartbeat = { id: lease.id, subject: saved.subject, isRunning, at: now };

      const focus = localTimer.focus;
      const periods = [...(focus?.periods ?? [])];
      if (focus?.run) {
        const [start, limit] = focus.run;
        appendFocusRun(periods, start, Math.floor((Math.min(now, limit) - start) / 1000));
      }
      const heartbeat = {
        _timer_id: lease.id,
        _subject: saved.subject,
        _mission: typeof saved.mission === "string" ? saved.mission.slice(0, 200) : "",
        _elapsed_seconds: elapsedStudySeconds(Math.floor(Number(saved.accumulated ?? 0)), isRunning ? Number(saved.startedAt ?? 0) : 0, now),
        _is_running: isRunning,
      };
      void Promise.resolve(studyActivityRpc("sync_study_timer", {
        ...heartbeat,
        _focus_periods: focusPeriodsMultirange(periods, lease.clockOffsetMs),
        _mission_completed: saved.completed === true,
      })).then(async ({ data, error }) => {
        if (error?.code === "PGRST202") {
          const legacy = await studyActivityRpc("heartbeat_study_timer", heartbeat);
          if (legacy.error || legacy.data === null) return;
          data = { active: legacy.data, saved: null };
        } else if (error) return;
        if (!mounted || ownerId !== userId || !data || data.active || readStudyTimerLease(readSnapshot(), userId)?.id !== lease.id) return;
        clearStudyTimerSnapshot(userId, lease.id);
        if (data.saved && data.saved.durationSeconds > 0 && (data.saved.endReason === "midnight" || data.saved.endReason === "inactive")) {
          notifyCompanionSessionSaved(userId, data.saved.durationSeconds, data.saved);
        }
        window.dispatchEvent(new CustomEvent(STUDY_TIMER_LEASE_LOST, { detail: { timerId: lease.id, saved: data.saved } }));
        notifyStudyTimerChanged();
      }).catch(() => { /* The next heartbeat retries. */ });
    };
    const setOwner = (userId: string | null) => {
      if (!mounted) return;
      if (ownerId !== userId) {
        if (lastTracked && channel) void channel.untrack();
        lastTracked = null;
        lastHeartbeat = null;
      }
      ownerId = userId;
      sync();
    };
    void supabase.auth.getSession().then(({ data }) => setOwner(data.session?.user.id ?? null));
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => setOwner(session?.user.id ?? null));
    const heartbeat = window.setInterval(sync, STUDY_TIMER_HEARTBEAT_MS);
    window.addEventListener(STUDY_TIMER_CHANGED, sync);
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("pagehide", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
      window.clearInterval(heartbeat);
      window.removeEventListener(STUDY_TIMER_CHANGED, sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("pagehide", sync);
      document.removeEventListener("visibilitychange", sync);
      ownerId = null;
      refreshLocalTimer();
    };
  }, []);
  return null;
}

function subscribeToTimers(listener: () => void) {
  listeners.add(listener);
  reconcileChannel();
  return () => { listeners.delete(listener); reconcileChannel(); };
}

const getEmptyTimers = () => emptyTimers;
const subscribeToNothing = () => () => {};

export function useStudyTimerPresence(enabled = true, userIds?: ReadonlySet<string>) {
  const getSnapshot = useMemo(() => {
    if (!enabled) return getEmptyTimers;
    if (!userIds) return () => timers;
    let snapshot = emptyTimers;
    return () => {
      const next: Record<string, StudyTimerDisplay> = {};
      let changed = false;
      for (const userId of userIds) {
        if (timers[userId]) next[userId] = timers[userId];
        if (next[userId] !== snapshot[userId]) changed = true;
      }
      if (changed) snapshot = next;
      return snapshot;
    };
  }, [enabled, userIds]);
  return useSyncExternalStore(enabled ? subscribeToTimers : subscribeToNothing, getSnapshot, getEmptyTimers);
}
