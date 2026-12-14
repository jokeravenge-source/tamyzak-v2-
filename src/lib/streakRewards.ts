export const DAYS_PER_STAR = 5;
export const MAX_STREAK_DAYS = 60;
export const MAX_STARS = MAX_STREAK_DAYS / DAYS_PER_STAR;

export function earnedStars(days: number) {
  return Math.min(MAX_STARS, Math.floor(days / DAYS_PER_STAR));
}

type StreakGain = { userId: string; days: number; previous: number };
const STREAK_GAIN = "app:streak-gain";
// The login receipt can arrive before the student overlay has mounted.
let pending: (StreakGain & { at: number }) | undefined;

export function celebrateStreak(userId: string, days: number, previous = days - 1) {
  if (!Number.isSafeInteger(days) || days <= 0 || days > MAX_STREAK_DAYS || days <= previous) return;
  pending = { userId, days, previous, at: Date.now() };
  window.dispatchEvent(new Event(STREAK_GAIN));
}

export function listenForStreak(userId: string, onGain: (gain: StreakGain) => void) {
  function deliver() {
    if (!pending || pending.userId !== userId) return;
    const gain = pending;
    pending = undefined;
    if (Date.now() - gain.at < 60_000) onGain(gain);
  }
  window.addEventListener(STREAK_GAIN, deliver);
  deliver();
  return () => window.removeEventListener(STREAK_GAIN, deliver);
}
