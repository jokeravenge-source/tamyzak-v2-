import { useMemo, useSyncExternalStore } from "react";
import type { AppLanguage } from "@/components/LanguageGate";
import type { recommendQuickStudy } from "@/lib/quickStudy";
import type { QuickStudySelection } from "@/lib/quickStudySources";
import type { StudyTimerReceipt } from "@/lib/studyActivityRpc";
import { showAward } from "./pointAwards";

export type CompanionReviewMode = "resume" | "five";
export type QuickStudyRound = NonNullable<ReturnType<typeof recommendQuickStudy>>;
export type ReviewCheckpoint = {
  language: AppLanguage;
  round: QuickStudyRound;
  minutes: 5 | 15;
  phase: "review" | "quiz";
  index: number;
  answers: boolean[];
  choice: number | null;
  revealed: boolean;
};

const REVIEW_PREFIX = "tamayzak:companion-review:v1:";
const CHAPTER_PREFIX = "tamayzak:companion-chapter:v1:";
const STUDY_CHANGED = "tamayzak:companion-study-changed";
export const OPEN_COMPANION_REVIEW = "tamayzak:companion-open-review";
export const COMPANION_SESSION_SAVED = "tamayzak:companion-session-saved";
export type CompanionSessionSave = { userId: string; durationSeconds: number; reason?: "midnight" | "inactive" };
let pendingAutoSave: CompanionSessionSave | null = null;
let lastAutomaticTimerId: string | null = null;

function stored(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function rememberStudyChapter(userId: string, selection: QuickStudySelection) {
  const key = CHAPTER_PREFIX + userId;
  const value = JSON.stringify(selection);
  try {
    if (stored(key) === value) return;
    localStorage.setItem(key, value);
    window.dispatchEvent(new Event(STUDY_CHANGED));
  } catch { /* the app still works when storage is unavailable */ }
}

function parseStudyChapter(raw: string | null): QuickStudySelection | null {
  try {
    const value = JSON.parse(raw ?? "null");
    if (typeof value?.subject === "string" && typeof value.chapter === "string") return value;
  } catch { /* ignore invalid storage */ }
  return null;
}

export function lastStudyChapter(userId: string | null) {
  return userId ? parseStudyChapter(stored(CHAPTER_PREFIX + userId)) : null;
}

export function saveReviewCheckpoint(userId: string, checkpoint: ReviewCheckpoint | null) {
  const key = REVIEW_PREFIX + userId;
  try {
    if (checkpoint) localStorage.setItem(key, JSON.stringify(checkpoint));
    else localStorage.removeItem(key);
  } catch { return; }
  window.dispatchEvent(new Event(STUDY_CHANGED));
}

function parseReview(raw: string | null, language: AppLanguage): ReviewCheckpoint | null {
  try {
    const saved = JSON.parse(raw ?? "null") as ReviewCheckpoint | null;
    if (!saved || saved.language !== language || ![5, 15].includes(saved.minutes) || !["review", "quiz"].includes(saved.phase)) return null;
    const { round, index } = saved;
    if (typeof round?.selection?.subject !== "string" || typeof round.selection.chapter !== "string" ||
      !Array.isArray(round.cards) || !round.cards.length || !Array.isArray(round.questions) || !round.questions.length ||
      !Array.isArray(round.mistakes) || !Array.isArray(saved.answers) || !saved.answers.every(answer => typeof answer === "boolean")) return null;
    const items = saved.phase === "review" ? round.cards : round.questions;
    return Number.isInteger(index) && index >= 0 && index < items.length ? saved : null;
  } catch { return null; }
}

export function readReviewCheckpoint(userId: string | null, language: AppLanguage) {
  return userId ? parseReview(stored(REVIEW_PREFIX + userId), language) : null;
}

function subscribeReview(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith(REVIEW_PREFIX) || event.key.startsWith(CHAPTER_PREFIX)) listener();
  };
  window.addEventListener(STUDY_CHANGED, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(STUDY_CHANGED, listener);
    window.removeEventListener("storage", onStorage);
  };
}

const emptySnapshot = () => null;

export function useCompanionStudy(userId: string | null, language: AppLanguage) {
  const rawReview = useSyncExternalStore(subscribeReview, () => userId ? stored(REVIEW_PREFIX + userId) : null, emptySnapshot);
  const rawChapter = useSyncExternalStore(subscribeReview, () => userId ? stored(CHAPTER_PREFIX + userId) : null, emptySnapshot);
  return useMemo(() => {
    const checkpoint = parseReview(rawReview, language);
    return { selection: checkpoint?.round.selection ?? parseStudyChapter(rawChapter), canResume: Boolean(checkpoint) };
  }, [rawReview, rawChapter, language]);
}

export function takePendingCompanionAutoSave(userId: string) {
  if (pendingAutoSave?.userId !== userId) return null;
  const save = pendingAutoSave;
  pendingAutoSave = null;
  return save;
}

export function notifyCompanionSessionSaved(userId: string, durationSeconds: number, receipt?: StudyTimerReceipt) {
  const detail: CompanionSessionSave = { userId, durationSeconds };
  if (receipt?.endReason === "midnight" || receipt?.endReason === "inactive") {
    if (lastAutomaticTimerId === receipt.id) return;
    lastAutomaticTimerId = receipt.id;
    detail.reason = receipt.endReason;
    pendingAutoSave = detail;
  }
  if (receipt) showAward("session", receipt.points, { userId });
  window.dispatchEvent(new CustomEvent(COMPANION_SESSION_SAVED, { detail }));
}
