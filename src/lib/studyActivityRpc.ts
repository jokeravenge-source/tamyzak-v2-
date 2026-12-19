import { supabase } from "@/integrations/supabase/client";

export type StudyActivity = {
  flightActive: boolean;
  roomId: string | null;
  hasTimer: boolean;
  ownsTimer: boolean;
};

export type StudyTimerEndReason = "manual" | "midnight" | "inactive";
export type StudyTimerReceipt = {
  id: string;
  durationSeconds: number;
  points: number;
  endReason?: StudyTimerEndReason;
};

type TimerArgs = { _timer_id: string };
type TimerHeartbeat = TimerArgs & {
  _subject: string; _mission: string; _elapsed_seconds: number; _is_running: boolean;
};
type TimerProgress = TimerHeartbeat & { _focus_periods: string; _mission_completed: boolean };
type TimerCheckpoint = TimerProgress & { _sampled_at: string };
type TimerStopPlan = { start: number; end: number; reason: "check_in" | "break" | "limit" };
type TimerSync = { active: boolean; saved: StudyTimerReceipt | null };
type StudyRoom = { id: string; code: string; name: string; owner_id: string; is_public: boolean; subject: string | null };
type StudyActivityCalls = {
  study_activity_state: [{ _timer_id: string | null }, StudyActivity];
  start_study_timer: [TimerArgs, string];
  discard_study_timer: [TimerArgs, null];
  heartbeat_study_timer: [TimerHeartbeat, boolean];
  sync_study_timer: [TimerProgress, TimerSync];
  checkpoint_study_timer: [TimerCheckpoint & {
    _notice_start?: string; _notice_end?: string; _notice_reason?: TimerStopPlan["reason"];
  }, TimerSync];
  finish_study_timer: [TimerArgs & {
    _subject: string; _mission: string; _duration_seconds: number; _mission_completed: boolean; _periods: string;
  }, StudyTimerReceipt];
  create_joined_study_room: [{
    _code: string; _name: string; _is_public: boolean; _subject: string | null; _display_name: string;
  }, StudyRoom];
};

// The migration can be deployed independently of regenerated Supabase types.
type RpcResult<Data> = { data: Data | null; error: { message: string; code?: string } | null };
type StudyActivityRpc = <Name extends keyof StudyActivityCalls>(name: Name, args: StudyActivityCalls[Name][0]) =>
  PromiseLike<RpcResult<StudyActivityCalls[Name][1]>>;

export const studyActivityRpc: StudyActivityRpc = (name, args) =>
  (supabase.rpc as unknown as StudyActivityRpc).call(supabase, name, args);

type TimerCheckpointRpc = "checkpoint_study_timer" | "sync_study_timer" | "heartbeat_study_timer";

async function sendTimerCheckpoint<Name extends TimerCheckpointRpc>(
  name: Name, args: StudyActivityCalls[Name][0], accessToken?: string,
): Promise<RpcResult<StudyActivityCalls[Name][1]>> {
  if (!accessToken) return studyActivityRpc(name, args);
  const body = JSON.stringify(args);
  // Fetch restricts the total bytes of requests that can outlive the page.
  if (new TextEncoder().encode(body).length > 60_000) return studyActivityRpc(name, args);
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    keepalive: true,
    headers: {
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body,
  });
  if (response.ok) return { data: await response.json(), error: null };
  const error = await response.json().catch(() => ({ message: response.statusText }));
  return { data: null, error };
}

export async function syncStudyTimerProgress(
  progress: TimerProgress, sampledAt: number, accessToken?: string, stopPlan?: TimerStopPlan,
): Promise<TimerSync | null> {
  // On page exit use the authenticated request directly so dispatch does not
  // have to wait for the SDK's session lookup before the browser suspends it.
  const checkpoint = { ...progress, _sampled_at: new Date(sampledAt).toISOString() };
  if (stopPlan) {
    const planned = await sendTimerCheckpoint("checkpoint_study_timer", {
      ...checkpoint,
      _notice_start: new Date(stopPlan.start).toISOString(),
      _notice_end: new Date(stopPlan.end).toISOString(),
      _notice_reason: stopPlan.reason,
    }, accessToken);
    if (planned.error?.code !== "PGRST202") return planned.data;
  }
  const ordered = await sendTimerCheckpoint("checkpoint_study_timer", checkpoint, accessToken);
  if (ordered.error?.code !== "PGRST202") return ordered.data;

  const original = await sendTimerCheckpoint("sync_study_timer", progress, accessToken);
  if (original.error?.code !== "PGRST202") return original.data;

  const { _focus_periods, _mission_completed, ...heartbeat } = progress;
  const legacy = await sendTimerCheckpoint("heartbeat_study_timer", heartbeat, accessToken);
  return legacy.data === null ? null : { active: legacy.data, saved: null };
}

const activityMessages = {
  study_flight_active: {
    ar: "عندك رحلة دراسية شغّالة. كمّلها حتى تفتح الغرف أو المؤقّت.",
    en: "Finish your active study flight before opening rooms or starting a timer.",
  },
  study_room_active: {
    ar: "غادر غرفة الدراسة حتى تگدر تبدأ رحلة.",
    en: "Leave your study room before starting a flight.",
  },
  study_timer_active: {
    ar: "عندك مؤقّت فعّال. احفظه أو ألغِه من الجهاز اللي بدأته بيه.",
    en: "You have an active timer. Save or discard it on the device that started it.",
  },
  study_timer_expired: {
    ar: "انتهت صلاحية هالمؤقّت. تگدر تبدأ جلسة جديدة.",
    en: "This timer expired. You can start a new session.",
  },
  invalid_study_timer: {
    ar: "تعذّر تسجيل وقت المؤقّت. جرّب مرّة ثانية.",
    en: "Could not record this timer. Try again.",
  },
} as const;

export function studyActivityMessage(code: string, language: "ar" | "en") {
  return activityMessages[code as keyof typeof activityMessages]?.[language];
}
