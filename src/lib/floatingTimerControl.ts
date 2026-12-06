import { timerDisplayFromPersistedSession } from "./studyTimerDisplay";
import { persistStudyTimerSnapshot, readStudyTimerLease, readStudyTimerSnapshot } from "./studyTimerLease";
import { appendFocusRun, elapsedStudySeconds, restoreFocusPeriods } from "./studyFocusPeriods";
import { MAX_SESSION_SECONDS } from "./sessionPresenceClock";

type Command = "pause" | "resume";
type Control = (command: Command) => boolean;
let live: { user: string; control: Control } | null = null;

export function registerFloatingTimerControl(user: string, control: Control) {
  const entry = { user, control };
  live = entry;
  return () => { if (live === entry) live = null; };
}

// When Sessions is mounted, its own clock and focus-period accounting win.
// Otherwise edit only the persisted session, retaining the same focus history.
export function controlFloatingTimer(user: string, command: Command, now = Date.now()): boolean {
  if (live?.user === user) return live.control(command);
  try {
    const s = JSON.parse(readStudyTimerSnapshot() ?? "null");
    if (!readStudyTimerLease(s, user) || !timerDisplayFromPersistedSession(s, now) || s.phase === "rest") return false;
    const base = Math.floor(Number(s.accumulated ?? 0));
    const anchor = s.running === true ? Number(s.startedAt ?? 0) : 0;
    const elapsed = elapsedStudySeconds(base, anchor, now);
    const checkIn = Number.isInteger(s.lastCheckInSeconds) ? s.lastCheckInSeconds : Math.floor(base / 3600) * 3600;
    const limit = Math.min(MAX_SESSION_SECONDS, checkIn + 3600, s.pomodoro === true ? Number(s.phaseStartSeconds ?? 0) + Number(s.pomodoroWorkMin ?? 45) * 60 : MAX_SESSION_SECONDS);
    // Do not bypass the existing hourly check-in or Pomodoro transitions.
    if (elapsed >= limit) return false;
    if (command === "pause") {
      if (!s.running) return true;
      if (!Number.isSafeInteger(anchor) || anchor <= 0 || anchor > now) return false;
      const periods = restoreFocusPeriods(s.focusPeriods, base, anchor);
      appendFocusRun(periods, anchor, elapsed - base);
      s.focusPeriods = periods;
      s.accumulated = elapsed;
      s.startedAt = null;
      s.running = false;
    } else {
      if (s.running) return true;
      s.startedAt = now;
      s.running = true;
    }
    persistStudyTimerSnapshot(JSON.stringify(s));
    window.dispatchEvent(new Event("study-session-timer-changed"));
    return true;
  } catch { return false; }
}
