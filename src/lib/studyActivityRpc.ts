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
type StudyRoom = { id: string; code: string; name: string; owner_id: string; is_public: boolean; subject: string | null };
type StudyActivityCalls = {
  study_activity_state: [{ _timer_id: string | null }, StudyActivity];
  start_study_timer: [TimerArgs, string];
  discard_study_timer: [TimerArgs, null];
  heartbeat_study_timer: [TimerHeartbeat, boolean];
  sync_study_timer: [TimerHeartbeat & {
    _focus_periods: string; _mission_completed: boolean;
  }, { active: boolean; saved: StudyTimerReceipt | null }];
  finish_study_timer: [TimerArgs & {
    _subject: string; _mission: string; _duration_seconds: number; _mission_completed: boolean; _periods: string;
  }, StudyTimerReceipt];
  create_joined_study_room: [{
    _code: string; _name: string; _is_public: boolean; _subject: string | null; _display_name: string;
  }, StudyRoom];
};

// The migration can be deployed independently of regenerated Supabase types.
type StudyActivityRpc = <Name extends keyof StudyActivityCalls>(name: Name, args: StudyActivityCalls[Name][0]) =>
  PromiseLike<{ data: StudyActivityCalls[Name][1] | null; error: { message: string; code?: string } | null }>;

export const studyActivityRpc: StudyActivityRpc = (name, args) =>
  (supabase.rpc as unknown as StudyActivityRpc).call(supabase, name, args);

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
