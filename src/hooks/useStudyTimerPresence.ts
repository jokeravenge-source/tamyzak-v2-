import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { RealtimeChannel, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { syncStudyTimerProgress } from "@/lib/studyActivityRpc";
import { appendFocusRun, focusPeriodsMultirange } from "@/lib/studyFocusPeriods";
import { notifyCompanionSessionSaved } from "@/lib/studyCompanion";
import { MAX_SESSION_SECONDS } from "@/lib/sessionPresenceClock";
import { playStudyTimerAlarm } from "@/lib/studyTimerAudio";
import { clearStudyTimerSnapshot, readStudyTimerLease, readStudyTimerSnapshot, STUDY_TIMER_LEASE_LOST } from "@/lib/studyTimerLease";
import {
  STUDY_TIMER_HEARTBEAT_MS,
  displayedStudyTimerSeconds,
  isStudyTimerFocusing,
  readStudyTimerFocus,
  timerDisplayFromPersistedSession,
  type PersistedStudyTimerDisplay,
  type StudyTimerDisplay,
} from "@/lib/studyTimerDisplay";

export const STUDY_TIMER_CHANGED = "study-session-timer-changed";
const listeners = new Set<() => void>();
const emptyTimers: Readonly<Record<string, StudyTimerDisplay>> = {};
let timers = emptyTimers;
let channel: RealtimeChannel | null = null;
let subscribed = false;
let ownerId: string | null = null;
let localTimer: PersistedStudyTimerDisplay | null = null;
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
  const { seconds, direction, isRunning, sampledAt } = localTimer;
  void channel.track({ user_id: ownerId, seconds, direction, isRunning, sampledAt, focus });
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

function refreshLocalTimer(saved = readSnapshot(), now = Date.now()) {
  localTimer = ownerId && readStudyTimerLease(saved, ownerId) ? timerDisplayFromPersistedSession(saved, now) : null;
  reconcileChannel();
}

/** Mounted once at the app root so the room clock survives leaving Sessions. */
export function StudyTimerPresenceSync() {
  useEffect(() => {
    let mounted = true;
    let session: Session | null = null;
    let authObserved = false;
    let lastHeartbeat: { id: string; subject: string; isRunning: boolean; checkIn: number | null; at: number; sampledAt: number } | null = null;
    let checkInDeadline: number | null = null;
    let checkInTimeout: number | undefined;
    let lastCheckInAlarm: string | null = null;
    const sync = (event?: Event) => {
      const saved = readSnapshot();
      const now = Date.now();
      refreshLocalTimer(saved, now);
      const timer = localTimer;
      const deadline = timer?.checkInDeadline ?? null;
      if (deadline !== checkInDeadline) {
        window.clearTimeout(checkInTimeout);
        checkInDeadline = deadline;
        if (deadline !== null) {
          checkInTimeout = window.setTimeout(() => {
            checkInDeadline = null;
            notifyStudyTimerChanged();
          }, Math.max(0, deadline - now));
        }
      }
      const userId = ownerId;
      if (!userId || !timer) return;
      const lease = readStudyTimerLease(saved, userId);
      if (!lease) return;
      const isRunning = isStudyTimerFocusing(timer, false);
      const checkIn = timer.checkInSeconds;
      const leavingView = event?.type === "pagehide" || (event?.type === "visibilitychange" && document.hidden);
      const reconnecting = event?.type === "online" || event?.type === "pageshow" || event?.type === "visibilitychange";
      const previous = lastHeartbeat?.id === lease.id ? lastHeartbeat : null;
      if (!leavingView && !reconnecting && previous && previous.subject === saved.subject &&
          previous.isRunning === isRunning && previous.checkIn === checkIn &&
          now >= previous.at && now - previous.at < STUDY_TIMER_HEARTBEAT_MS) return;
      const sampledAt = Math.max(now + lease.clockOffsetMs, (previous?.sampledAt ?? 0) + 1);
      lastHeartbeat = { id: lease.id, subject: saved.subject, isRunning, checkIn, at: now, sampledAt };

      const focus = timer.focus;
      const run = isRunning ? focus?.run : null;
      const periods = [...(focus?.periods ?? [])];
      if (focus?.run) {
        const [start, limit] = focus.run;
        appendFocusRun(periods, start, Math.floor((Math.min(now, limit) - start) / 1000));
      }
      const accessToken = leavingView && session?.user.id === userId && (session.expires_at ?? 0) * 1000 > now
        ? session.access_token : undefined;
      void syncStudyTimerProgress({
        _timer_id: lease.id,
        _subject: saved.subject,
        _mission: typeof saved.mission === "string" ? saved.mission.slice(0, 200) : "",
        _elapsed_seconds: timer.elapsedSeconds,
        _is_running: isRunning,
        _focus_periods: focusPeriodsMultirange(periods, lease.clockOffsetMs),
        _mission_completed: saved.completed === true,
      }, sampledAt, accessToken, run ? {
        start: run[0] + lease.clockOffsetMs,
        end: run[1] + lease.clockOffsetMs,
        reason: timer.checkInDeadline !== null ? "check_in" : timer.focusLimit === MAX_SESSION_SECONDS ? "limit" : "break",
      } : undefined).then(data => {
        if (!mounted || ownerId !== userId || !data) return;
        const latest = readSnapshot();
        if (readStudyTimerLease(latest, userId)?.id !== lease.id) return;
        if (data.active) {
          const alarm = `${lease.id}:${checkIn}`;
          if (checkIn !== null && lastCheckInAlarm !== alarm && timerDisplayFromPersistedSession(latest)?.checkInSeconds === checkIn) {
            lastCheckInAlarm = alarm;
            playStudyTimerAlarm("check-in");
          }
          return;
        }
        clearStudyTimerSnapshot(userId, lease.id);
        if (data.saved && data.saved.durationSeconds > 0 && (data.saved.endReason === "midnight" || data.saved.endReason === "inactive")) {
          notifyCompanionSessionSaved(userId, data.saved.durationSeconds, data.saved);
        }
        window.dispatchEvent(new CustomEvent(STUDY_TIMER_LEASE_LOST, { detail: { timerId: lease.id, saved: data.saved } }));
        notifyStudyTimerChanged();
      }).catch(() => { /* The next heartbeat retries. */ });
    };
    const setOwner = (nextSession: Session | null) => {
      if (!mounted) return;
      session = nextSession;
      const userId = session?.user.id ?? null;
      if (ownerId !== userId) {
        if (lastTracked && channel) void channel.untrack();
        lastTracked = null;
        lastHeartbeat = null;
      }
      ownerId = userId;
      sync();
    };
    void supabase.auth.getSession().then(({ data }) => { if (!authObserved) setOwner(data.session); });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      authObserved = true;
      setOwner(nextSession);
    });
    const heartbeat = window.setInterval(sync, STUDY_TIMER_HEARTBEAT_MS);
    window.addEventListener(STUDY_TIMER_CHANGED, sync);
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    window.addEventListener("pagehide", sync);
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
      window.clearInterval(heartbeat);
      window.clearTimeout(checkInTimeout);
      window.removeEventListener(STUDY_TIMER_CHANGED, sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("pagehide", sync);
      window.removeEventListener("online", sync);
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
