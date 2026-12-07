import { STUDY_SESSION_STORAGE_KEY } from "./studyTimerDisplay";
import type { StudyTimerReceipt } from "./studyActivityRpc";

export const STUDY_TIMER_LEASE_LOST = "study-timer-lease-lost";
export type StudyTimerLeaseLost = CustomEvent<{ timerId: string; saved: StudyTimerReceipt | null }>;
let memorySnapshot: string | null = null;

export function readStudyTimerSnapshot() {
  if (memorySnapshot) return memorySnapshot;
  try { return localStorage.getItem(STUDY_SESSION_STORAGE_KEY); }
  catch { return null; }
}

export function persistStudyTimerSnapshot(snapshot: string) {
  try {
    localStorage.setItem(STUDY_SESSION_STORAGE_KEY, snapshot);
    memorySnapshot = null;
  } catch { memorySnapshot = snapshot; }
}

export function readStudyTimerLease(snapshot: Record<string, unknown> | null, userId: string) {
  if (snapshot?.userId !== userId || typeof snapshot.timerId !== "string" ||
      !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(snapshot.timerId) ||
      typeof snapshot.clockOffsetMs !== "number" || !Number.isSafeInteger(snapshot.clockOffsetMs)) return null;
  return { id: snapshot.timerId, clockOffsetMs: snapshot.clockOffsetMs };
}

export function clearStudyTimerSnapshot(userId: string, timerId: string) {
  if (readStudyTimerLease(JSON.parse(memorySnapshot ?? "null"), userId)?.id === timerId) memorySnapshot = null;
  try {
    const saved = JSON.parse(localStorage.getItem(STUDY_SESSION_STORAGE_KEY) ?? "null");
    if (readStudyTimerLease(saved, userId)?.id === timerId) localStorage.removeItem(STUDY_SESSION_STORAGE_KEY);
  } catch { /* Storage can be unavailable in private browsing. */ }
}
