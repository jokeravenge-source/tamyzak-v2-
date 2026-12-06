import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { studyActivityRpc, type StudyActivity } from "@/lib/studyActivityRpc";

export function useStudyActivity(userId: string | null, timerId: RefObject<string | null>) {
  const [result, setResult] = useState<{ userId: string; activity: StudyActivity } | null>(null);
  const latest = useRef<typeof result>(null);
  const request = useRef(0);
  const refresh = useCallback(async () => {
    if (!userId) return;
    const sequence = ++request.current;
    try {
      const { data, error } = await studyActivityRpc("study_activity_state", { _timer_id: timerId.current });
      if (error || !data || sequence !== request.current) return;
      const previous = latest.current;
      if (previous?.userId === userId && previous.activity.roomId === data.roomId &&
          previous.activity.flightActive === data.flightActive && previous.activity.hasTimer === data.hasTimer &&
          previous.activity.ownsTimer === data.ownsTimer) return;
      latest.current = { userId, activity: data };
      setResult(latest.current);
    } catch { /* Server writes still enforce the lock when status is unavailable. */ }
  }, [userId, timerId]);

  useEffect(() => {
    const check = () => { if (!document.hidden) void refresh(); };
    check();
    const interval = window.setInterval(check, 10000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      request.current++;
      window.clearInterval(interval);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [refresh]);

  return { activity: result?.userId === userId ? result.activity : null, refreshActivity: refresh };
}
