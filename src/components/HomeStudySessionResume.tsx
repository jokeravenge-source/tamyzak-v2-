import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { STUDY_TIMER_CHANGED } from "@/hooks/useStudyTimerPresence";
import { studyActivityRpc, type StudyActivity } from "@/lib/studyActivityRpc";
import { STUDY_SESSION_STORAGE_KEY, timerDisplayFromPersistedSession } from "@/lib/studyTimerDisplay";
import { readStudyTimerLease, readStudyTimerSnapshot, STUDY_TIMER_LEASE_LOST } from "@/lib/studyTimerLease";

const dismissedThisVisit = new Set<string>();

export function ownedResumeTimer(raw: string | null, userId: string): string | null {
  try {
    const saved = JSON.parse(raw ?? "null");
    if (saved?.started !== true || !timerDisplayFromPersistedSession(saved)) return null;
    return readStudyTimerLease(saved, userId)?.id ?? null;
  } catch { return null; }
}

export function canOfferTimerResume(activity: StudyActivity | null) {
  return activity?.hasTimer === true && activity?.ownsTimer === true && activity?.flightActive === false;
}

export default function HomeStudySessionResume({ userId, language, onContinue }: {
  userId: string;
  language: "ar" | "en";
  onContinue: () => void;
}) {
  const ar = language === "ar";
  const [prompt, setPrompt] = useState<{ userId: string; timerId: string } | null>(null);
  useEffect(() => {
    if (dismissedThisVisit.has(userId)) return;
    let alive = true;
    const timerId = ownedResumeTimer(readStudyTimerSnapshot(), userId);
    if (!timerId) return;
    const isSameTimer = () => ownedResumeTimer(readStudyTimerSnapshot(), userId) === timerId;
    const checkLocal = (event: Event) => {
      if (event.type === "storage" && (event as StorageEvent).key !== STUDY_SESSION_STORAGE_KEY
        && (event as StorageEvent).key !== null) return;
      if (!isSameTimer()) setPrompt(null);
    };
    window.addEventListener("storage", checkLocal);
    window.addEventListener(STUDY_TIMER_CHANGED, checkLocal);
    window.addEventListener(STUDY_TIMER_LEASE_LOST, checkLocal);
    void (async () => {
      try {
        const { data, error } = await studyActivityRpc("study_activity_state", { _timer_id: timerId });
        if (alive && !error && isSameTimer() && !dismissedThisVisit.has(userId) && canOfferTimerResume(data)) {
          setPrompt({ userId, timerId });
        }
      } catch { /* A missing or unreachable state service is not an active session. */ }
    })();
    return () => {
      alive = false;
      window.removeEventListener("storage", checkLocal);
      window.removeEventListener(STUDY_TIMER_CHANGED, checkLocal);
      window.removeEventListener(STUDY_TIMER_LEASE_LOST, checkLocal);
    };
  }, [userId]);

  const current = prompt?.userId === userId ? prompt : null;
  const close = () => {
    dismissedThisVisit.add(userId);
    setPrompt(null);
  };
  const resume = () => {
    const matches = current && ownedResumeTimer(readStudyTimerSnapshot(), userId) === current.timerId;
    close();
    if (matches) onContinue();
  };

  if (!current) return null;
  return (
    <Dialog open onOpenChange={open => { if (!open) close(); }}>
      <DialogContent dir={ar ? "rtl" : "ltr"} className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
        <DialogHeader className="pe-5 text-start sm:text-start">
          <DialogTitle>{ar ? "عندك سشن بعده شغّال، تريد تكمل؟" : "You have an ongoing study session. Want to continue?"}</DialogTitle>
          <DialogDescription>{ar ? "ترجع لنفس السشن من دون ما تبدي مؤقت جديد." : "Return to the same session without starting a new timer."}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:space-x-0">
          <Button type="button" variant="outline" onClick={close}>{ar ? "مو هسه" : "Not now"}</Button>
          <Button type="button" onClick={resume}>{ar ? "كمّل" : "Continue"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
