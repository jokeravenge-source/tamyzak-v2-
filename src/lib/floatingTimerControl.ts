import { signalStudy } from "@/lib/studyFeedback";
import { timerDisplayFromPersistedSession } from "./studyTimerDisplay";
import { persistStudyTimerSnapshot, readStudyTimerLease, readStudyTimerSnapshot } from "./studyTimerLease";
import { appendFocusRun, restoreFocusPeriods } from "./studyFocusPeriods";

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
    if (!readStudyTimerLease(s, user) || s.phase === "rest") return false;
    const clock = timerDisplayFromPersistedSession(s, now);
    if (!clock || clock.elapsedSeconds >= clock.focusLimit) return false;
    const base = Math.floor(Number(s.accumulated ?? 0));
    const anchor = s.running === true ? Number(s.startedAt ?? 0) : 0;
    if (command === "pause") {
      if (!s.running) return true;
      if (!Number.isSafeInteger(anchor) || anchor <= 0 || anchor > now) return false;
      const periods = restoreFocusPeriods(s.focusPeriods, base, anchor);
      appendFocusRun(periods, anchor, clock.elapsedSeconds - base);
      s.focusPeriods = periods;
      s.accumulated = clock.elapsedSeconds;
      s.startedAt = null;
      s.running = false;
    } else {
      if (s.running) return true;
      s.startedAt = now;
      s.running = true;
    }
    persistStudyTimerSnapshot(JSON.stringify(s));
    signalStudy({ kind: command }, user);
    window.dispatchEvent(new Event("study-session-timer-changed"));
    return true;
  } catch { return false; }
}
