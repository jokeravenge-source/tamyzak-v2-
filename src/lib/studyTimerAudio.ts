import type { PomodoroPhase } from "./pomodoro";

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };
let timerAudioContext: AudioContext | null = null;

function getTimerAudioContext() {
  if (timerAudioContext && timerAudioContext.state !== "closed") return timerAudioContext;
  const AudioContextClass = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!AudioContextClass) return null;
  timerAudioContext = new AudioContextClass();
  return timerAudioContext;
}

// Start or resume from the student's click so a later alarm can play.
export async function unlockStudyTimerAudio() {
  try {
    const ctx = getTimerAudioContext();
    if (ctx && ctx.state !== "running") await ctx.resume();
  } catch { /* Some browsers disable audio in the background. */ }
}

const alarmNotes = {
  work: [659, 784, 988, 1175],
  rest: [988, 784, 659, 784],
  "check-in": [880, 1175, 880, 1175, 1568],
};

export function playStudyTimerAlarm(completedPhase: PomodoroPhase | "check-in") {
  try {
    const ctx = getTimerAudioContext();
    if (!ctx) return;
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    alarmNotes[completedPhase].forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const volume = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      const start = now + index * 0.24;
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(0.32, start + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      oscillator.connect(volume).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.22);
    });
  } catch { /* Keep the visual check-in available when sound is blocked. */ }
}
