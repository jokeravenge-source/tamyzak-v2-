import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { ArrowLeft, Play, Pause, Square, Trophy, Timer, Target, Music, SkipForward, Volume2, VolumeX, BookOpen, Languages, Globe, Sigma, Atom, FlaskConical, Leaf, Moon, Coffee, Trash2, ListChecks, ChevronDown, CheckCircle2, Circle, ArrowUpDown, ArrowDownUp, ArrowDown, ArrowUp, Sparkles, ChevronRight, Menu, UsersRound, PlaneTakeoff, Swords, Flame } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ensureFreshSession } from "@/lib/ensureSession";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import type { AppLanguage } from "@/components/LanguageGate";
import track1Asset from "@/assets/music/track1.mp3.asset.json";
import track2Asset from "@/assets/music/track2.mp3.asset.json";
import track3Asset from "@/assets/music/track3.mp3.asset.json";
import track4Asset from "@/assets/music/track4.mp3.asset.json";
import track5Asset from "@/assets/music/track5.mp3.asset.json";
import track6Asset from "@/assets/music/track6.mp3.asset.json";
import quranTrackAsset from "@/assets/music/quran.mp3.asset.json";
import SpotifyPlayerBlock from "@/components/SpotifyPlayerBlock";
import StudyRoom from "@/components/StudyRoom";
import PrivateStudyRooms from "@/components/PrivateStudyRooms";
import SessionRoyalePanel from "@/components/SessionRoyalePanel";
import { hasSessionRoomLink, SESSION_ROOM_CODE } from "@/lib/sessionRoyale";
import { roomSessionSubject } from "@/lib/pinnedStudyRooms";
import { pushTodos, pullTodos } from "@/lib/todosSync";
import { notifyStudyTimerChanged } from "@/hooks/useStudyTimerPresence";
import { OPEN_FLOATING_STUDY_TIMER } from "@/components/FloatingStudyTimer";
import { registerFloatingTimerControl } from "@/lib/floatingTimerControl";
import { COMPANION_SESSION_SAVED, notifyCompanionSessionSaved, type CompanionSessionSave } from "@/lib/studyCompanion";
import { useSessionStudyStatus } from "@/hooks/useStudyStatus";
import { useStudyActivity } from "@/hooks/useStudyActivity";
import { studyActivityMessage, studyActivityRpc, type StudyTimerReceipt } from "@/lib/studyActivityRpc";
import { clearStudyTimerSnapshot, persistStudyTimerSnapshot, readStudyTimerLease, readStudyTimerSnapshot, STUDY_TIMER_LEASE_LOST, type StudyTimerLeaseLost } from "@/lib/studyTimerLease";
import { TripApp } from "@/features/trip/TripApp";
import type { CharacterTraits, Gender } from "@/components/CharacterAvatar";
import StudyChallengeHub from "@/components/StudyChallengeHub";
import { createCloudRepository } from "@/features/trip/cloudRepository";
import { FlightInvitations } from "@/features/trip/FlightFriends";
import { formatStudyTimer as fmt, studyTimerDisplay, STUDY_SESSION_STORAGE_KEY } from "@/lib/studyTimerDisplay";
import { appendFocusRun, elapsedStudySeconds, focusPeriodsMultirange, restoreFocusPeriods, trimFocusRuns, type StudyFocusPeriod } from "@/lib/studyFocusPeriods";
import {
  matchingPomodoroPreset,
  POMODORO_PRESETS,
  restSecondsRemaining,
  workSecondsRemaining,
  type PomodoroPhase,
} from "@/lib/pomodoro";

type TodoItem = { id: string; text: string; done: boolean; day?: string };
const TODO_STORAGE_KEY = "app_todos_v1";

type PastSession = {
  id: string;
  subject: string;
  mission: string | null;
  duration_seconds: number;
  points: number;
  mission_completed: boolean;
  created_at: string;
};

type SortField = "date" | "minutes" | "points";
type SortDir = "asc" | "desc";

const SessionsHistory = ({ language, userId }: { language: AppLanguage; userId: string | null }) => {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<PastSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const historyRequest = useRef(0);

  const L = language === "ar"
    ? { title: "سجل جلساتي", empty: "لا توجد جلسات سابقة.", delete: "حذف", deleted: "تم حذف الجلسة", confirmT: "حذف هذه الجلسة؟", confirmD: "لا يمكن التراجع. لن تُعاد النقاط.", cancel: "إلغاء", yes: "نعم، احذف", loading: "جاري التحميل...", pts: "نقطة", mins: "دقيقة", noMission: "بدون مهمة", sort: "ترتيب", byDate: "التاريخ", byMins: "الدقائق", byPoints: "النقاط", asc: "تصاعدي", desc: "تنازلي" }
    : { title: "My session history", empty: "No past sessions.", delete: "Delete", deleted: "Session deleted", confirmT: "Delete this session?", confirmD: "This cannot be undone. Points will not be restored.", cancel: "Cancel", yes: "Yes, delete", loading: "Loading...", pts: "pts", mins: "min", noMission: "No mission", sort: "Sort", byDate: "Date", byMins: "Minutes", byPoints: "Points", asc: "Ascending", desc: "Descending" };

  const SUBJ_LBL: Record<string, { en: string; ar: string }> = {
    islamic: { en: "Islamic", ar: "التربية الإسلامية" }, arabic: { en: "Arabic", ar: "العربية" },
    english: { en: "English", ar: "الإنجليزية" }, french: { en: "French", ar: "الفرنسية" },
    math: { en: "Math", ar: "الرياضيات" }, physics: { en: "Physics", ar: "الفيزياء" },
    chemistry: { en: "Chemistry", ar: "الكيمياء" }, biology: { en: "Biology", ar: "الأحياء" },
  };

  const load = useCallback(async () => {
    if (!userId) return;
    const request = ++historyRequest.current;
    setLoading(true);
    const { data, error } = await supabase
      .from("study_sessions")
      .select("id,subject,mission,duration_seconds,points,mission_completed,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (request !== historyRequest.current) return;
    if (!error) setRows((data ?? []) as PastSession[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void load();
    const onSave = (event: Event) => {
      if ((event as CustomEvent<CompanionSessionSave>).detail?.userId === userId) void load();
    };
    window.addEventListener(COMPANION_SESSION_SAVED, onSave);
    return () => {
      historyRequest.current += 1;
      window.removeEventListener(COMPANION_SESSION_SAVED, onSave);
    };
  }, [load, userId]);

  const sortedRows = useMemo(() => {
    const sorted = [...rows];
    const factor = sortDir === "asc" ? 1 : -1;
    sorted.sort((a, b) => {
      if (sortField === "date") return factor * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      if (sortField === "minutes") return factor * (a.duration_seconds - b.duration_seconds);
      return factor * (a.points - b.points);
    });
    return sorted;
  }, [rows, sortField, sortDir]);

  const setSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "date" ? "desc" : "desc");
    }
  };

  const SortPill = ({ field, label }: { field: SortField; label: string }) => {
    const active = sortField === field;
    const Icon = active ? (sortDir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
    return (
      <button
        type="button"
        onClick={() => setSort(field)}
        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold transition ${active ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary hover:bg-primary/20"}`}
      >
        <Icon className="w-3.5 h-3.5" />
        {label}
      </button>
    );
  };

  const doDelete = async (id: string) => {
    const prev = rows;
    setRows((r) => r.filter((x) => x.id !== id));
    const { error } = await supabase.from("study_sessions").delete().eq("id", id);
    if (error) {
      setRows(prev);
      toast.error(error.message);
    } else {
      toast.success(L.deleted);
    }
    setConfirmId(null);
  };

  return (
    <div className="max-w-5xl mx-auto mb-6 rounded-2xl border-2 border-primary/30 bg-card shadow-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-5 py-4 bg-primary/10 hover:bg-primary/15 transition"
      >
        <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center">
          <Timer className="w-5 h-5 text-primary" />
        </div>
        <span className="text-base font-bold flex-1 text-start">{L.title}</span>
        <span className="text-sm font-semibold px-2.5 py-1 rounded-full bg-primary/20 text-primary">{rows.length}</span>
        <ChevronDown className={`w-5 h-5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-primary/20">
          <div className="px-4 py-3 border-b border-primary/20 bg-secondary/30 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">{L.sort}:</span>
            <SortPill field="date" label={L.byDate} />
            <SortPill field="minutes" label={L.byMins} />
            <SortPill field="points" label={L.byPoints} />
          </div>
          <div className="max-h-[28rem] overflow-y-auto">
            {loading ? (
              <p className="px-4 py-6 text-sm text-muted-foreground text-center">{L.loading}</p>
            ) : sortedRows.length === 0 ? (
              <p className="px-4 py-8 text-sm text-muted-foreground text-center">{L.empty}</p>
            ) : (
              <ul className="divide-y divide-border">
                {sortedRows.map((r) => {
                  const s = SUBJ_LBL[r.subject];
                  const subjName = s ? (language === "ar" ? s.ar : s.en) : r.subject;
                  const mins = Math.round(r.duration_seconds / 60);
                  const date = new Date(r.created_at).toLocaleDateString(language === "ar" ? "ar-EG" : undefined, { year: "numeric", month: "short", day: "numeric" });
                  return (
                    <li key={r.id} className="flex items-center gap-3 px-4 py-3 hover:bg-secondary/40 transition">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-sm font-bold text-foreground">{subjName}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-foreground font-mono">{mins} {L.mins}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-primary/15 text-primary font-mono font-semibold">+{r.points} {L.pts}</span>
                        </div>
                        <div className="text-xs text-muted-foreground truncate">{date} — {r.mission || L.noMission}</div>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setConfirmId(r.id)} className="text-destructive border-destructive/40 hover:bg-destructive/10 gap-1 shrink-0">
                        <Trash2 className="w-4 h-4" /> {L.delete}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
      <AlertDialog open={!!confirmId} onOpenChange={(o) => !o && setConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{L.confirmT}</AlertDialogTitle>
            <AlertDialogDescription>{L.confirmD}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{L.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmId && doDelete(confirmId)}>{L.yes}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

const SessionTodos = ({
  language,
  onPick,
  selectedText,
  pickDisabled,
}: {
  language: AppLanguage;
  onPick?: (text: string) => void;
  selectedText?: string;
  pickDisabled?: boolean;
}) => {
  const [todos, setTodos] = useState<TodoItem[]>(() => {
    try { return JSON.parse(localStorage.getItem(TODO_STORAGE_KEY) || "[]"); } catch { return []; }
  });
  const [open, setOpen] = useState(!!onPick);

  useEffect(() => {
    const onChange = () => {
      try { setTodos(JSON.parse(localStorage.getItem(TODO_STORAGE_KEY) || "[]")); } catch { /* noop */ }
    };
    window.addEventListener("app:todos-changed", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("app:todos-changed", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const remote = await pullTodos();
      if (cancelled || !remote) return;
      const local: TodoItem[] = (() => {
        try { return JSON.parse(localStorage.getItem(TODO_STORAGE_KEY) || "[]"); } catch { return []; }
      })();
      const seen = new Set(remote.map((r) => r.id));
      const merged = [...remote, ...local.filter((l) => !seen.has(l.id))] as TodoItem[];
      setTodos(merged);
      localStorage.setItem(TODO_STORAGE_KEY, JSON.stringify(merged));
    })();
    return () => { cancelled = true; };
  }, []);

  const toggle = (id: string) => {
    setTodos((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
      localStorage.setItem(TODO_STORAGE_KEY, JSON.stringify(next));
      pushTodos(next);
      try { window.dispatchEvent(new Event("app:todos-changed")); } catch { /* noop */ }
      return next;
    });
  };

  const L = language === "ar"
    ? { title: "قائمة مهامي", empty: "لا توجد مهام. أضفها من صفحة المهام.", done: "منجزة", pick: "اختر كمهمة", picked: "المهمة الحالية", hint: "اضغط على مهمة لجعلها مهمة هذه الجلسة." }
    : { title: "My To-Do List", empty: "No tasks. Add some from the To-Do page.", done: "done", pick: "Use as mission", picked: "Current mission", hint: "Tap a task to make it this session's mission." };

  const completed = todos.filter((t) => t.done).length;

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-secondary/90">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary/40 transition"
      >
        <ListChecks className="w-4 h-4 text-primary" />
        <span className="text-sm font-semibold flex-1 text-start">{L.title}</span>
        <span className="text-xs text-muted-foreground">{completed}/{todos.length} {L.done}</span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-white/10 max-h-64 overflow-y-auto">
          {onPick && todos.length > 0 && (
            <p className="px-4 pt-3 text-[11px] text-muted-foreground">{L.hint}</p>
          )}
          {todos.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground text-center">{L.empty}</p>
          ) : (
            <ul className="divide-y divide-white/5">
              {todos.map((t) => {
                const isPicked = !!onPick && !!selectedText && selectedText === t.text;
                return (
                <li key={t.id} className={`flex items-center gap-3 px-4 py-2.5 ${isPicked ? "bg-primary/10" : ""}`}>
                  <button
                    type="button"
                    onClick={() => toggle(t.id)}
                    className="shrink-0"
                    aria-label="toggle"
                  >
                    {t.done
                      ? <CheckCircle2 className="w-5 h-5 text-primary" />
                      : <Circle className="w-5 h-5 text-muted-foreground" />}
                  </button>
                  {onPick ? (
                    <button
                      type="button"
                      disabled={pickDisabled}
                      onClick={() => onPick(t.text)}
                      className={`text-sm flex-1 text-start ${t.done ? "line-through text-muted-foreground" : ""} ${pickDisabled ? "opacity-60 cursor-not-allowed" : "hover:text-primary"}`}
                    >
                      {t.text}
                    </button>
                  ) : (
                    <span className={`text-sm flex-1 ${t.done ? "line-through text-muted-foreground" : ""}`}>{t.text}</span>
                  )}
                  {onPick && (
                    isPicked ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/20 text-primary shrink-0">{L.picked}</span>
                    ) : (
                      <button
                        type="button"
                        disabled={pickDisabled}
                        onClick={() => onPick(t.text)}
                        className="text-[10px] px-2 py-0.5 rounded-full border border-primary/40 text-primary shrink-0 disabled:opacity-50"
                      >
                        {L.pick}
                      </button>
                    )
                  )}
                  {t.day && <span className="text-[10px] text-muted-foreground">{t.day}</span>}
                </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

const MUSIC_TRACKS = [track1Asset.url, track2Asset.url, track3Asset.url, track4Asset.url, track5Asset.url, track6Asset.url];
const QURAN_TRACKS = [quranTrackAsset.url];
const QURAN_TRACK_LABELS = {
  ar: ["سورة يس"],
  en: ["Surah Yasin"],
} as const;
const STUDY_HOUR_SECONDS = 60 * 60;
const MAX_SECONDS = 48 * STUDY_HOUR_SECONDS;
const PERSIST_KEY = STUDY_SESSION_STORAGE_KEY;
const POMODORO_KEY = "pomodoro_settings_v1";
const DEFAULT_WORK_MIN = 45;
const DEFAULT_REST_MIN = 5;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };
let timerAudioContext: AudioContext | null = null;

const getTimerAudioContext = () => {
  if (timerAudioContext && timerAudioContext.state !== "closed") return timerAudioContext;
  const AudioContextClass = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!AudioContextClass) return null;
  timerAudioContext = new AudioContextClass();
  return timerAudioContext;
};

// Called from a click/tap so browsers permit the later completion sounds.
const unlockTimerAudio = async () => {
  try {
    const ctx = getTimerAudioContext();
    if (ctx?.state === "suspended") await ctx.resume();
  } catch { /* Audio is a progressive enhancement. */ }
};

// Distinct sounds make it clear whether study or rest just finished.
const playAlarm = (completedPhase: PomodoroPhase | "hour" = "work") => {
  try {
    const ctx = getTimerAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const notes = completedPhase === "rest"
      ? [988, 784, 659, 784]
      : [659, 784, 988, 1175];
    notes.forEach((frequency, index) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = frequency;
      const t0 = now + index * 0.24;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.32, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.22);
    });
  } catch { /* The timer still works when audio is unavailable. */ }
};

const SUBJECTS = [
  { code: "islamic", en: "Islamic", ar: "التربية الإسلامية", Icon: Moon },
  { code: "arabic", en: "Arabic", ar: "العربية", Icon: BookOpen },
  { code: "english", en: "English", ar: "الإنجليزية", Icon: Languages },
  { code: "french", en: "French", ar: "الفرنسية", Icon: Globe },
  { code: "math", en: "Math", ar: "الرياضيات", Icon: Sigma },
  { code: "physics", en: "Physics", ar: "الفيزياء", Icon: Atom },
  { code: "chemistry", en: "Chemistry", ar: "الكيمياء", Icon: FlaskConical },
  { code: "biology", en: "Biology", ar: "الأحياء", Icon: Leaf },
] as const;

const SUBJECT_TINTS: Record<string, { card: string; icon: string }> = {
  islamic: { card: "border-emerald-500/25 bg-emerald-500/10 hover:bg-emerald-500/15", icon: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" },
  arabic: { card: "border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/15", icon: "bg-rose-500/15 text-rose-600 dark:text-rose-300" },
  english: { card: "border-blue-500/25 bg-blue-500/10 hover:bg-blue-500/15", icon: "bg-blue-500/15 text-blue-600 dark:text-blue-300" },
  french: { card: "border-violet-500/25 bg-violet-500/10 hover:bg-violet-500/15", icon: "bg-violet-500/15 text-violet-600 dark:text-violet-300" },
  math: { card: "border-indigo-500/25 bg-indigo-500/10 hover:bg-indigo-500/15", icon: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300" },
  physics: { card: "border-sky-500/25 bg-sky-500/10 hover:bg-sky-500/15", icon: "bg-sky-500/15 text-sky-600 dark:text-sky-300" },
  chemistry: { card: "border-orange-500/25 bg-orange-500/10 hover:bg-orange-500/15", icon: "bg-orange-500/15 text-orange-600 dark:text-orange-300" },
  biology: { card: "border-lime-500/25 bg-lime-500/10 hover:bg-lime-500/15", icon: "bg-lime-500/15 text-lime-700 dark:text-lime-300" },
};

const T = {
  en: {
    title: "Study Sessions", desc: "Pick a subject and start focusing. Adding a task is optional.",
    leaderboard: "Leaderboard", mission: "Mission for this session", missionPh: "e.g. Finish chapter 3 exercises",
    start: "Start", pause: "Pause", resume: "Resume", stop: "Stop & save",
    timerUnavailable: "Could not connect to the study timer. Try again.",
    timerOnAnotherDevice: "Your timer is active on another device. Save or discard it there to start here.",
    completed: "Mark mission completed", points: "pts", hours: "hours", minutes: "min", noOne: "No scores yet.",
    switchRoom: "Switch room",
    saved: "Session saved",
    autoSaved: "Session saved automatically",
    pointsTitle: "How points work",
    pointsLine1: "You earn 10 points for every full hour you study.",
    pointsLine2: "Mark your mission complete to keep a clear record of your progress.",
    pointsLine3: "Points add up per subject on the leaderboard.",
    pomodoro: "Pomodoro",
    pomodoroOn: "On",
    pomodoroOff: "Off",
    workPhase: "Focus time",
    restPhase: "Break time",
    workDone: "Time for a break!",
    restDone: "Break over — back to focus!",
    workMin: "Study minutes",
    restMin: "Rest minutes",
    chooseCycle: "Choose your focus cycle",
    focusFor: "Focus",
    restFor: "Rest",
    soundReady: "A sound plays when focus and rest finish.",
    skipBreak: "Skip break",
    discard: "Discard session",
    discarded: "Session discarded",
    discardTitle: "Discard this session?",
    discardIntro: "This will permanently remove the current session. The following will NOT be saved:",
    discardBullet1: "Time studied so far in this session",
    discardBullet2: "Points you would have earned (10 per full hour)",
    discardBullet3: "Your mission text and completion status",
    discardNote: "Your past saved sessions and leaderboard score are not affected. This action cannot be undone.",
    discardCancel: "Keep session",
    discardConfirmBtn: "Yes, discard",
    hourTitle: "One hour completed!",
    hourDesc: "Great work — take a quick breath. Click continue when you're ready to keep studying.",
    hourContinue: "Continue session",
    saveTitle: "Save this session?",
    saveQuestion: "Do you want to remove any minutes before saving?",
    saveWithoutEdit: "No, save as is",
    editTime: "Yes, edit time",
    minutesToRemove: "Minutes to remove",
    finalTime: "Time that will be saved",
    saveAdjusted: "Save adjusted session",
    invalidRemove: "Enter a number of minutes within the session duration.",
    sessionMenu: "Session menu", hideMenu: "Hide menu", optionalTask: "Optional task",
  },
  ar: {
    title: "جلسات الدراسة", desc: "اختر مادة وابدأ التركيز. إضافة مهمة اختيارية.",
    leaderboard: "لوحة المتصدرين", mission: "مهمة هذه الجلسة", missionPh: "مثلاً: إنهاء تمارين الفصل 3",
    start: "ابدأ", pause: "إيقاف مؤقت", resume: "متابعة", stop: "إيقاف وحفظ",
    timerUnavailable: "تعذّر الاتصال بالمؤقّت. حاول مرّة ثانية.",
    timerOnAnotherDevice: "مؤقّتك شغّال بجهاز ثاني. احفظه أو ألغِه من ذاك الجهاز حتى تبدأ هنا.",
    completed: "تم إنجاز المهمة", points: "نقطة", hours: "ساعة", minutes: "دقيقة", noOne: "لا توجد نتائج بعد.",
    switchRoom: "تغيير الغرفة",
    saved: "تم حفظ الجلسة",
    autoSaved: "انحفظت جلستك تلقائياً",
    pointsTitle: "كيف تُحسب النقاط",
    pointsLine1: "تحصل على ١٠ نقاط لكل ساعة دراسة كاملة.",
    pointsLine2: "علّم المهمة كمكتملة حتى يبقى إنجازك واضحاً بسجل الجلسات.",
    pointsLine3: "تتجمع النقاط لكل مادة على لوحة المتصدرين.",
    pomodoro: "بومودورو",
    pomodoroOn: "مفعّل",
    pomodoroOff: "متوقف",
    workPhase: "وقت التركيز",
    restPhase: "وقت الراحة",
    workDone: "حان وقت الاستراحة!",
    restDone: "انتهت الاستراحة — عُد للتركيز!",
    workMin: "دقائق الدراسة",
    restMin: "دقائق الراحة",
    chooseCycle: "اختر نظام التركيز والراحة",
    focusFor: "دراسة",
    restFor: "راحة",
    soundReady: "يشتغل صوت عند انتهاء الدراسة وعند انتهاء الراحة.",
    skipBreak: "تخطي الراحة",
    discard: "إلغاء الجلسة",
    discarded: "تم إلغاء الجلسة",
    discardTitle: "إلغاء هذه الجلسة؟",
    discardIntro: "سيتم حذف الجلسة الحالية نهائياً. لن يتم حفظ ما يلي:",
    discardBullet1: "الوقت الذي درسته في هذه الجلسة",
    discardBullet2: "النقاط التي كنت ستكسبها (١٠ نقاط لكل ساعة كاملة)",
    discardBullet3: "نص المهمة وحالة الإنجاز",
    discardNote: "جلساتك المحفوظة سابقاً ونقاطك على لوحة المتصدرين لن تتأثر. لا يمكن التراجع عن هذا الإجراء.",
    discardCancel: "الاحتفاظ بالجلسة",
    discardConfirmBtn: "نعم، احذف",
    hourTitle: "أتممت ساعة كاملة!",
    hourDesc: "أحسنت — خذ نفساً سريعاً. اضغط على متابعة عندما تكون جاهزاً لمواصلة الدراسة.",
    hourContinue: "متابعة الجلسة",
    saveTitle: "حفظ هذه الجلسة؟",
    saveQuestion: "تريد تحذف دقائق من الوقت قبل الحفظ؟",
    saveWithoutEdit: "لا، احفظها مثل ما هي",
    editTime: "نعم، أعدّل الوقت",
    minutesToRemove: "عدد الدقائق المراد حذفها",
    finalTime: "الوقت الذي سيتم حفظه",
    saveAdjusted: "حفظ الوقت المعدّل",
    invalidRemove: "أدخل عدد دقائق ضمن مدة الجلسة.",
    sessionMenu: "قائمة الجلسة", hideMenu: "إخفاء القائمة", optionalTask: "مهمة اختيارية",
  },
} as const;

const Sessions = ({ language, onBack, currentUserId }: { language: AppLanguage; onBack: () => void; currentUserId?: string | null }) => {
  const L = T[language];
  const dir = language === "ar" ? "rtl" : "ltr";
  const [entryMode, setEntryMode] = useState<"rooms" | "flight" | "challenge" | "all_or_nothing" | null>(() => {
    if (hasSessionRoomLink() || (typeof window !== "undefined" && window.location.pathname.replace(/\/+$/, "") === "/room" && new URLSearchParams(window.location.search).has("code"))) return "rooms";
    try { if (sessionStorage.getItem("tmz:sessions-entry") === "challenge") { sessionStorage.removeItem("tmz:sessions-entry"); return "challenge"; } } catch { /* ignore */ }
    return null;
  });
  const [subject, setSubject] = useState<string | null>(null);
  const [mission, setMission] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [board, setBoard] = useState<{ name: string; points: number }[]>([]);
  const loadBoard = useCallback(async (subj: string) => {
    const { data } = await supabase.from("study_sessions").select("user_id,points").eq("subject", subj);
    if (!data) return;
    const map = new Map<string, number>();
    data.forEach((r) => map.set(r.user_id, (map.get(r.user_id) ?? 0) + (r.points ?? 0)));
    const ids = Array.from(map.keys());
    if (ids.length === 0) { setBoard([]); return; }
    const { data: profs } = await supabase.from("profiles").select("user_id,display_name").in("user_id", ids);
    const nameMap = new Map((profs ?? []).map((p) => [p.user_id, p.display_name]));
    const rows = ids
      .map((id) => ({ name: nameMap.get(id) ?? "Student", points: map.get(id) ?? 0 }))
      .sort((a, b) => b.points - a.points)
      .slice(0, 20);
    setBoard(rows);
  }, []);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const userId = currentUserId ?? loadedUserId;
  const timerIdRef = useRef<string | null>(null);
  const clockOffsetMs = useRef(0);
  const startingRef = useRef(false);
  const [starting, setStarting] = useState(false);
  const { activity, refreshActivity } = useStudyActivity(userId, timerIdRef);
  const flightRepository = useMemo(() => userId ? createCloudRepository() : undefined, [userId]);
  const [displayName, setDisplayName] = useState("");
  const [flightCharacter, setFlightCharacter] = useState<Partial<CharacterTraits> | null>(null);
  const [flightGender, setFlightGender] = useState<Gender | null>(null);
  const [challengeInviteCount, setChallengeInviteCount] = useState(0);
  const [allOrNothingInviteCount, setAllOrNothingInviteCount] = useState(0);
  const [pomodoro, setPomodoro] = useState(false);
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [joinedStudyRoom, setJoinedStudyRoom] = useState(false);
  const [joinedRoomName, setJoinedRoomName] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const handleRoomMembershipChange = useCallback((joined: boolean, room?: { subject: string | null; is_public: boolean; name: string; code: string }) => {
    setJoinedStudyRoom(joined);
    setJoinedRoomName(joined ? room?.name ?? null : null);
    setRoomCode(joined ? room?.code ?? null : null);
    if (joined && room) setSubject(roomSessionSubject(room.subject));
  }, []);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [editingSaveTime, setEditingSaveTime] = useState(false);
  const [minutesToRemove, setMinutesToRemove] = useState("");
  const wasRunningBeforeSaveRef = useRef(false);
  const [lastCheckInSeconds, setLastCheckInSeconds] = useState(0);
  const lastCheckInSecondsRef = useRef(0);
  useEffect(() => { lastCheckInSecondsRef.current = lastCheckInSeconds; }, [lastCheckInSeconds]);
  const secondsSinceCheckIn = Math.max(0, seconds - lastCheckInSeconds);
  const hourPauseDue = started && seconds < MAX_SECONDS && secondsSinceCheckIn >= STUDY_HOUR_SECONDS;
  const [pomodoroWorkMin, setPomodoroWorkMin] = useState(DEFAULT_WORK_MIN);
  const [pomodoroRestMin, setPomodoroRestMin] = useState(DEFAULT_REST_MIN);
  const [pomodoroSettingsLoaded, setPomodoroSettingsLoaded] = useState(false);
  const [phase, setPhase] = useState<PomodoroPhase>("work");
  const [restRemaining, setRestRemaining] = useState(0);
  // Work phases use accumulated study seconds; rest phases use a wall-clock
  // deadline so both remain accurate in background tabs and after reloads.
  const phaseStartRef = useRef(0);
  const restEndsAtRef = useRef(0);
  const lastPhaseSwitchRef = useRef(0);
  const intervalRef = useRef<number | null>(null);
  // Wall-clock timer refs: drift-proof across device sleep / background tabs.
  const resumeAtRef = useRef<number>(0);
  const accumulatedRef = useRef<number>(0);
  const focusPeriodsRef = useRef<StudyFocusPeriod[]>([]);
  const [trackIdx, setTrackIdx] = useState(0);
  const [playlist, setPlaylist] = useState<"music" | "quran">("music");
  const [musicPlaying, setMusicPlaying] = useState(false);
  const TRACKS = playlist === "quran" ? QURAN_TRACKS : MUSIC_TRACKS;
  const [volume, setVolume] = useState(0.5);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const savingRef = useRef(false);
  // Accumulated study seconds remain the source for saved sessions and rewards.
  // The single visible timer is also shared with rooms via realtime presence.
  const secondsRef = useRef(0);
  useEffect(() => { secondsRef.current = seconds; }, [seconds]);
  const runningRef = useRef(false);
  const beginStudyClock = useCallback(() => {
    if (runningRef.current || savingRef.current) return;
    accumulatedRef.current = secondsRef.current;
    resumeAtRef.current = Date.now();
    runningRef.current = true;
    setRunning(true);
  }, []);
  const pauseStudyClock = useCallback(() => {
    if (!runningRef.current) return secondsRef.current;
    const elapsed = elapsedStudySeconds(accumulatedRef.current, resumeAtRef.current);
    appendFocusRun(focusPeriodsRef.current, resumeAtRef.current, elapsed - accumulatedRef.current);
    resumeAtRef.current = 0;
    accumulatedRef.current = secondsRef.current = elapsed;
    runningRef.current = false;
    setRunning(false);
    setSeconds(elapsed);
    return elapsed;
  }, []);
  const sampleStudyClock = useCallback(() => {
    if (!runningRef.current) return;
    const elapsed = elapsedStudySeconds(accumulatedRef.current, resumeAtRef.current);
    if (elapsed >= MAX_SECONDS) pauseStudyClock();
    else setSeconds(elapsed);
  }, [pauseStudyClock]);
  // Mirror identity/progress fields so the pagehide flush can write the
  // latest values even after React has begun tearing the component down.
  const subjectRef = useRef<string | null>(null);
  const missionRef = useRef("");
  const completedRef = useRef(false);
  const startedRef = useRef(false);
  useEffect(() => { subjectRef.current = subject; }, [subject]);
  useEffect(() => { missionRef.current = mission; }, [mission]);
  useEffect(() => { completedRef.current = completed; }, [completed]);
  useEffect(() => { startedRef.current = started; }, [started]);
  const pomodoroRef = useRef(false);
  const pomodoroWorkMinRef = useRef(DEFAULT_WORK_MIN);
  const pomodoroRestMinRef = useRef(DEFAULT_REST_MIN);
  const phaseRef = useRef<PomodoroPhase>("work");
  useEffect(() => { pomodoroRef.current = pomodoro; }, [pomodoro]);
  useEffect(() => { pomodoroWorkMinRef.current = pomodoroWorkMin; }, [pomodoroWorkMin]);
  useEffect(() => { pomodoroRestMinRef.current = pomodoroRestMin; }, [pomodoroRestMin]);
  useEffect(() => { phaseRef.current = phase; }, [phase]);

  const persistTimer = useCallback((activeSubject = subjectRef.current) => {
    if (!startedRef.current || !activeSubject || !timerIdRef.current) return;
    const isRunning = runningRef.current;
    try {
      persistStudyTimerSnapshot(JSON.stringify({
        userId, timerId: timerIdRef.current, clockOffsetMs: clockOffsetMs.current,
        subject: activeSubject, mission: missionRef.current, completed: completedRef.current,
        started: true, running: isRunning, startedAt: isRunning ? resumeAtRef.current : null,
        accumulated: isRunning ? accumulatedRef.current : secondsRef.current,
        lastCheckInSeconds: lastCheckInSecondsRef.current, focusPeriods: focusPeriodsRef.current,
        pomodoro: pomodoroRef.current, pomodoroWorkMin: pomodoroWorkMinRef.current,
        pomodoroRestMin: pomodoroRestMinRef.current, phase: phaseRef.current,
        phaseStartSeconds: phaseStartRef.current,
        restEndsAt: phaseRef.current === "rest" ? restEndsAtRef.current : 0,
      }));
      notifyStudyTimerChanged();
    } catch { /* The open timer continues if storage is unavailable. */ }
  }, [userId]);

  const resetTimer = useCallback(() => {
    const timerId = timerIdRef.current;
    timerIdRef.current = null;
    startedRef.current = runningRef.current = false;
    secondsRef.current = accumulatedRef.current = resumeAtRef.current = 0;
    focusPeriodsRef.current = [];
    setStarted(false); setRunning(false); setSeconds(0); setMission(""); setCompleted(false);
    setLastCheckInSeconds(0);
    setSaveOpen(false); setDiscardOpen(false);
    setPhase("work");
    phaseRef.current = "work";
    phaseStartRef.current = restEndsAtRef.current = 0;
    setRestRemaining(0);
    lastPhaseSwitchRef.current = -1;
    if (userId && timerId) clearStudyTimerSnapshot(userId, timerId);
    notifyStudyTimerChanged();
  }, [userId]);

  useEffect(() => {
    const loseLease = (event: Event) => {
      const detail = (event as StudyTimerLeaseLost).detail;
      if (!startedRef.current || savingRef.current || detail?.timerId !== timerIdRef.current) return;
      resetTimer();
      if (detail.saved && detail.saved.durationSeconds > 0) {
        toast.success(L.autoSaved, { description: `${fmt(detail.saved.durationSeconds)} · +${detail.saved.points} ${L.points}` });
        if (subjectRef.current) void loadBoard(subjectRef.current);
      } else {
        toast.info(studyActivityMessage("study_timer_expired", language));
      }
      void refreshActivity();
    };
    const syncTabs = (event: StorageEvent) => {
      if (event.key !== PERSIST_KEY || !userId || !startedRef.current || savingRef.current) return;
      try {
        const oldLease = readStudyTimerLease(JSON.parse(event.oldValue ?? "null"), userId);
        const newLease = readStudyTimerLease(JSON.parse(event.newValue ?? "null"), userId);
        if (oldLease?.id !== timerIdRef.current || newLease?.id === timerIdRef.current) return;
        resetTimer();
        void refreshActivity();
      } catch { /* Ignore malformed snapshots from another tab. */ }
    };
    window.addEventListener(STUDY_TIMER_LEASE_LOST, loseLease);
    window.addEventListener("storage", syncTabs);
    return () => {
      window.removeEventListener(STUDY_TIMER_LEASE_LOST, loseLease);
      window.removeEventListener("storage", syncTabs);
    };
  }, [L.autoSaved, L.points, language, loadBoard, refreshActivity, resetTimer, userId]);

  // A completed focus block automatically pauses study time and starts rest.
  useEffect(() => {
    if (!pomodoro || !started || phase !== "work" || hourPauseDue) return;
    const remaining = workSecondsRemaining(seconds, phaseStartRef.current, pomodoroWorkMin);
    if (remaining > 0 || lastPhaseSwitchRef.current === phaseStartRef.current) return;
    lastPhaseSwitchRef.current = phaseStartRef.current;
    const restEndsAt = Date.now() + pomodoroRestMin * 60_000;
    restEndsAtRef.current = restEndsAt;
    setRestRemaining(restSecondsRemaining(restEndsAt));
    phaseRef.current = "rest";
    setPhase("rest");
    pauseStudyClock();
    toast.success(L.workDone);
    playAlarm("work");
  }, [seconds, pomodoro, started, phase, hourPauseDue, pomodoroWorkMin, pomodoroRestMin, L.workDone, pauseStudyClock]);

  // Force a check-in pause after every full hour of studying.
  useEffect(() => {
    if (!hourPauseDue) return;
    pauseStudyClock();
    playAlarm("hour");
  }, [hourPauseDue, pauseStudyClock]);

  // Rest countdown is deadline-based, so throttled/background tabs do not add delay.
  useEffect(() => {
    if (!pomodoro || phase !== "rest" || !started) return;
    if (!restEndsAtRef.current) restEndsAtRef.current = Date.now() + pomodoroRestMin * 60_000;
    const tick = () => {
      if (phaseRef.current !== "rest") return;
      const left = restSecondsRemaining(restEndsAtRef.current);
      if (left <= 0) {
        setRestRemaining(0);
        restEndsAtRef.current = 0;
        phaseRef.current = "work";
        setPhase("work");
        phaseStartRef.current = secondsRef.current;
        lastPhaseSwitchRef.current = -1;
        beginStudyClock();
        toast.success(L.restDone);
        playAlarm("rest");
      } else {
        setRestRemaining(left);
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [phase, pomodoro, started, pomodoroRestMin, L.restDone, beginStudyClock]);

  // Restore once the session's owner is known.
  useEffect(() => {
    if (!userId || startedRef.current) return;
    try {
      const raw = readStudyTimerSnapshot();
      if (!raw) return;
      const s = JSON.parse(raw);
      if (!s?.subject || s.started === false) return;
      if (typeof s.userId === "string" && s.userId !== userId) return;
      const lease = readStudyTimerLease(s, userId);
      if (!lease) {
        localStorage.removeItem(PERSIST_KEY);
        notifyStudyTimerChanged();
        toast.info(language === "ar" ? "تحدّث نظام المؤقّت. ابدأ جلسة جديدة حتى ينحسب وقتك." : "The timer was updated. Start a new session to record study time.");
        return;
      }
      timerIdRef.current = lease.id;
      clockOffsetMs.current = lease.clockOffsetMs;
      const now = Date.now();
      const base = Math.max(0, Math.min(MAX_SECONDS, Math.floor(Number(s.accumulated)) || 0));
      const savedCheckIn = s.lastCheckInSeconds;
      // Older sessions only saved the elapsed time at their last pause or resume.
      setLastCheckInSeconds(Number.isInteger(savedCheckIn) && savedCheckIn >= 0 && savedCheckIn <= MAX_SECONDS
        ? savedCheckIn
        : base - base % STUDY_HOUR_SECONDS);
      const savedPreset = matchingPomodoroPreset(
        Number(s.pomodoroWorkMin ?? DEFAULT_WORK_MIN),
        Number(s.pomodoroRestMin ?? DEFAULT_REST_MIN),
      );
      const savedPomodoro = s.pomodoro === true;
      const savedPhase: PomodoroPhase = savedPomodoro && s.phase === "rest" ? "rest" : "work";
      const savedAnchor = s.running && savedPhase === "work" && Number.isSafeInteger(s.startedAt) &&
        s.startedAt > 0 && s.startedAt <= now ? Number(s.startedAt) : 0;
      const total = elapsedStudySeconds(base, savedAnchor, now);
      focusPeriodsRef.current = restoreFocusPeriods(s.focusPeriods, base, savedAnchor || now);
      let shouldRun = !!s.running && total < MAX_SECONDS;
      setSubject(s.subject);
      setMission(s.mission ?? "");
      setCompleted(!!s.completed);
      setStarted(true);
      setSeconds(total);
      setPomodoro(savedPomodoro);
      setPomodoroWorkMin(savedPreset.workMinutes);
      setPomodoroRestMin(savedPreset.restMinutes);
      phaseStartRef.current = Math.max(0, Number(s.phaseStartSeconds ?? 0));
      lastPhaseSwitchRef.current = -1;
      if (savedPhase === "rest") {
        const restEndsAt = Number(s.restEndsAt ?? 0);
        const restLeft = restSecondsRemaining(restEndsAt);
        if (restLeft > 0) {
          restEndsAtRef.current = restEndsAt;
          setRestRemaining(restLeft);
          phaseRef.current = "rest";
          setPhase("rest");
          shouldRun = false;
        } else {
          restEndsAtRef.current = 0;
          phaseStartRef.current = total;
          phaseRef.current = "work";
          setPhase("work");
          shouldRun = total < MAX_SECONDS;
        }
      } else {
        phaseRef.current = "work";
        setPhase("work");
      }
      runningRef.current = shouldRun;
      setRunning(shouldRun);
      secondsRef.current = total;
      if (!shouldRun) appendFocusRun(focusPeriodsRef.current, savedAnchor, total - base);
      accumulatedRef.current = shouldRun && savedAnchor ? base : total;
      resumeAtRef.current = shouldRun ? savedAnchor || now : 0;
      void refreshActivity();
    } catch {}
  }, [userId, language, refreshActivity]);

  // Restore pomodoro settings on mount
  useEffect(() => {
    try {
      const active = JSON.parse(readStudyTimerSnapshot() || "null");
      if (active?.subject && active.started !== false && typeof active.pomodoro === "boolean" &&
        (typeof active.userId !== "string" || active.userId === userId)) {
        return;
      }
      const raw = localStorage.getItem(POMODORO_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        const preset = matchingPomodoroPreset(Number(s.workMin), Number(s.restMin));
        setPomodoroWorkMin(preset.workMinutes);
        setPomodoroRestMin(preset.restMinutes);
        setPomodoro(s.enabled === true);
      }
    } catch {}
    finally { setPomodoroSettingsLoaded(true); }
  }, [userId]);

  // Retain the active run's anchor even when browser timers are throttled.
  useEffect(() => {
    persistTimer();
  }, [persistTimer, started, subject, mission, completed, running, seconds, lastCheckInSeconds, pomodoro, pomodoroWorkMin, pomodoroRestMin, phase]);

  // Flush the latest state before leaving the page or backgrounding the app.
  useEffect(() => {
    const flush = () => persistTimer();
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      flush();
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [persistTimer]);

  // Persist pomodoro settings
  useEffect(() => {
    if (!pomodoroSettingsLoaded) return;
    try {
      localStorage.setItem(POMODORO_KEY, JSON.stringify({
        enabled: pomodoro,
        workMin: pomodoroWorkMin,
        restMin: pomodoroRestMin,
      }));
    } catch { /* Settings remain usable for the current visit. */ }
  }, [pomodoroSettingsLoaded, pomodoro, pomodoroWorkMin, pomodoroRestMin]);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      const u = data.user;
      if (!u) return;
      setLoadedUserId(u.id);
      const { data: prof } = await supabase.from("profiles").select("display_name,gender,character").eq("user_id", u.id).maybeSingle();
      setFlightCharacter((prof?.character as Partial<CharacterTraits> | null) ?? null);
      setFlightGender(prof?.gender === "female" ? "female" : "male");
      if (prof?.display_name) setDisplayName(prof.display_name);
      else {
        const fallback = u.email?.split("@")[0] ?? "Student";
        setDisplayName(fallback);
        await supabase.from("profiles").insert({ user_id: u.id, display_name: fallback });
      }
    });
  }, []);

  useEffect(() => {
    if (subject) void loadBoard(subject);
  }, [loadBoard, subject]);

  useEffect(() => {
    if (entryMode !== null || !userId) return;
    void supabase.rpc("get_my_study_challenges").then(({ data }) => {
      const rows = Array.isArray(data) ? data as Array<{ myStatus?: string; status?: string; endsAt?: string; challengeType?: string }> : [];
      const pending = rows.filter((row) => row.myStatus === "pending" && row.status === "active" && new Date(row.endsAt ?? 0).getTime() > Date.now());
      setChallengeInviteCount(pending.filter((row) => row.challengeType !== "all_or_nothing").length);
      setAllOrNothingInviteCount(pending.filter((row) => row.challengeType === "all_or_nothing").length);
    });
  }, [entryMode, userId]);

  useEffect(() => {
    if (running) {
      sampleStudyClock();
      intervalRef.current = window.setInterval(sampleStudyClock, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, sampleStudyClock]);

  // Recompute elapsed when tab regains focus
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      sampleStudyClock();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    window.addEventListener("pageshow", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onVis);
      window.removeEventListener("pageshow", onVis);
    };
  }, [sampleStudyClock]);

  // Auto stop+save at max
  useEffect(() => {
    if (started && seconds >= MAX_SECONDS && running === false) {
      // fire once
      stopAndSave();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds, started]);

  // Music volume sync
  useEffect(() => { if (audioRef.current) audioRef.current.volume = volume; }, [volume]);

  const startSession = async () => {
    if (!userId || !subject || startingRef.current || startedRef.current || savingRef.current) return;
    void unlockTimerAudio();
    startingRef.current = true;
    setStarting(true);
    // Keep the same ID for a retry if the server committed before the response was lost.
    const timerId = timerIdRef.current ?? crypto.randomUUID();
    timerIdRef.current = timerId;
    try {
      const { data, error } = await studyActivityRpc("start_study_timer", { _timer_id: timerId });
      if (error) {
        const conflict = studyActivityMessage(error.message, language);
        if (conflict) timerIdRef.current = null;
        throw new Error(conflict ?? error.message);
      }
      if (!data || !Number.isFinite(Date.parse(data))) throw new Error(L.timerUnavailable);
      clockOffsetMs.current = Date.parse(data) - Date.now();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : L.timerUnavailable);
      return;
    } finally {
      startingRef.current = false;
      setStarting(false);
      void refreshActivity();
    }
    window.dispatchEvent(new Event(OPEN_FLOATING_STUDY_TIMER));
    if (pomodoro) {
      if (pomodoroWorkMin < 1) setPomodoroWorkMin(DEFAULT_WORK_MIN);
      if (pomodoroRestMin < 1) setPomodoroRestMin(DEFAULT_REST_MIN);
    }
    focusPeriodsRef.current = [];
    lastCheckInSecondsRef.current = 0;
    setLastCheckInSeconds(0);
    startedRef.current = true;
    setStarted(true);
    beginStudyClock();
    setPhase("work");
    phaseRef.current = "work";
    phaseStartRef.current = 0;
    restEndsAtRef.current = 0;
    setRestRemaining(0);
    lastPhaseSwitchRef.current = -1;
    persistTimer(subject);
  };

  const resumeSession = () => {
    if (!startedRef.current || secondsRef.current >= MAX_SECONDS || phaseRef.current === "rest") return;
    void unlockTimerAudio();
    beginStudyClock();
  };

  useEffect(() => {
    if (!userId) return;
    return registerFloatingTimerControl(userId, command => {
      if (!startedRef.current || savingRef.current || phaseRef.current === "rest") return false;
      if (command === "pause") { pauseStudyClock(); return true; }
      if (hourPauseDue || secondsRef.current >= MAX_SECONDS) return false;
      resumeSession();
      return true;
    });
  }, [userId, hourPauseDue, running, phase]);

  const skipPomodoroRest = () => {
    if (!pomodoro || phaseRef.current !== "rest") return;
    void unlockTimerAudio();
    restEndsAtRef.current = 0;
    setRestRemaining(0);
    phaseStartRef.current = secondsRef.current;
    lastPhaseSwitchRef.current = -1;
    phaseRef.current = "work";
    setPhase("work");
    beginStudyClock();
    toast.success(L.restDone);
  };

  const togglePomodoro = () => {
    if (started) return;
    const next = !pomodoro;
    if (next) void unlockTimerAudio();
    setPomodoro(next);
  };

  const selectPomodoroPreset = (workMinutes: number, restMinutes: number) => {
    if (started) return;
    void unlockTimerAudio();
    setPomodoroWorkMin(workMinutes);
    setPomodoroRestMin(restMinutes);
  };

  const continueAfterHour = () => {
    setLastCheckInSeconds(secondsRef.current);
    resumeSession();
  };

  const stopAndSave = async (adjustedDuration?: number) => {
    const timerId = timerIdRef.current;
    if (!userId || !subject || !timerId || savingRef.current) return;
    const pausedSeconds = pauseStudyClock();
    const durationSeconds = adjustedDuration ?? pausedSeconds;
    if (durationSeconds <= 0) {
      await discardSession(false);
      return;
    }
    savingRef.current = true;
    // Refresh an expiring token first, otherwise the saved session is rejected.
    await ensureFreshSession().catch(() => false);
    const periods = focusPeriodsMultirange(focusPeriodsRef.current, clockOffsetMs.current);
    let saved: StudyTimerReceipt | null = null;
    let lastErr: string = L.timerUnavailable;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const { data, error } = await studyActivityRpc("finish_study_timer", {
          _timer_id: timerId, _subject: subject, _mission: mission.trim(),
          _duration_seconds: durationSeconds, _mission_completed: completed, _periods: periods,
        });
        if (error?.message === "study_timer_expired") {
          resetTimer();
          void refreshActivity();
        }
        if (!error) { saved = data; break; }
        lastErr = studyActivityMessage(error.message, language) ?? error.message;
        if (!/fetch|network|timeout/i.test(error.message)) break;
      } catch (error) {
        lastErr = error instanceof Error ? error.message : L.timerUnavailable;
      }
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
    savingRef.current = false;
    if (!saved) {
      toast.error(lastErr);
      return;
    }
    const savedTitle = saved.endReason === "midnight" || saved.endReason === "inactive" ? L.autoSaved : L.saved;
    toast.success(`${savedTitle} (+${saved.points} ${L.points})`, {
      description: `${L.finalTime}: ${fmt(saved.durationSeconds)}`,
    });
    try { localStorage.setItem("session_completed_today_v1", new Date().toISOString().slice(0,10)); } catch {}
    resetTimer();
    void refreshActivity();
    loadBoard(subject);
    if (saved.durationSeconds > 0) notifyCompanionSessionSaved(userId, saved.durationSeconds, saved);
  };

  const requestSave = () => {
    if (savingRef.current) return;
    wasRunningBeforeSaveRef.current = runningRef.current;
    pauseStudyClock();
    setEditingSaveTime(false);
    setMinutesToRemove("");
    setSaveOpen(true);
  };

  const cancelSave = () => {
    setSaveOpen(false);
    setEditingSaveTime(false);
    setMinutesToRemove("");
    if (wasRunningBeforeSaveRef.current) beginStudyClock();
  };

  const confirmSave = async (removeMinutes = 0) => {
    // Freeze the adjusted value everywhere before the async insert starts.
    // This prevents a stale timer tick/localStorage flush from restoring or
    // saving the original duration while the edited session is in flight.
    const baseSeconds = secondsRef.current;
    const adjustedSeconds = Math.max(0, baseSeconds - Math.floor(removeMinutes * 60));
    trimFocusRuns(focusPeriodsRef.current, baseSeconds - adjustedSeconds);
    setSeconds(adjustedSeconds);
    secondsRef.current = adjustedSeconds;
    accumulatedRef.current = adjustedSeconds;
    resumeAtRef.current = 0;
    persistTimer();
    setSaveOpen(false);
    setEditingSaveTime(false);
    setMinutesToRemove("");
    await stopAndSave(adjustedSeconds);
  };

  const discardSession = async (showToast = true) => {
    const timerId = timerIdRef.current;
    if (!startedRef.current || !timerId || savingRef.current) return;
    pauseStudyClock();
    savingRef.current = true;
    try {
      const { error } = await studyActivityRpc("discard_study_timer", { _timer_id: timerId });
      if (error) throw new Error(error.message);
      resetTimer();
      void refreshActivity();
      setDiscardOpen(false);
      if (showToast) toast.success(L.discarded);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : L.timerUnavailable);
    } finally { savingRef.current = false; }
  };

  const toggleMusic = async () => {
    const a = audioRef.current;
    if (!a) return;
    if (musicPlaying) { a.pause(); setMusicPlaying(false); }
    else { try { await a.play(); setMusicPlaying(true); } catch {} }
  };
  const nextTrack = () => {
    setTrackIdx((i) => (i + 1) % TRACKS.length);
    setTimeout(() => { if (musicPlaying) audioRef.current?.play().catch(() => {}); }, 50);
  };

  const switchPlaylist = (p: "music" | "quran") => {
    if (p === playlist) return;
    setPlaylist(p);
    setTrackIdx(0);
    setTimeout(() => { if (musicPlaying) audioRef.current?.play().catch(() => {}); }, 50);
  };

  const mainTimer = studyTimerDisplay({
    elapsedSeconds: seconds, started, running, pomodoro, phase,
    phaseStartSeconds: phaseStartRef.current,
    workMinutes: pomodoroWorkMin, restRemaining,
  });
  useSessionStudyStatus(userId, !started ? "ready" : pomodoro && phase === "rest" ? "rest" : running ? "studying" : "paused");

  const flightActive = activity?.flightActive === true;
  const roomBlock = flightActive ? studyActivityMessage("study_flight_active", language) : undefined;
  const timerIsRemote = !started && activity?.hasTimer && !activity.ownsTimer;
  const timerBlock = roomBlock ?? (timerIsRemote ? L.timerOnAnotherDevice : undefined);
  const inRoom = activity ? activity.roomId !== null : joinedStudyRoom;
  const flightBlock = flightActive ? undefined : inRoom
    ? studyActivityMessage("study_room_active", language)
    : started || activity?.hasTimer ? studyActivityMessage("study_timer_active", language) : undefined;
  const invitationBlock = flightBlock ?? (flightActive
    ? (language === "ar" ? "كمّل رحلتك الحالية حتى تنضم لرحلة ثانية." : "Finish your current flight before joining another.")
    : undefined);
  const roomAccess = { activeRoomId: activity?.roomId, blockedReason: roomBlock, onActivityChanged: refreshActivity };
  const studyInRooms = () => {
    if (roomBlock) { toast.info(roomBlock); return; }
    setEntryMode("rooms");
  };

  if (entryMode === null) {
    const choices = language === "ar"
      ? {
          eyebrow: "الجلسات الدراسية",
          title: "شلون تريد تدرس اليوم؟",
          description: "اختار طريقتك وابدأ مباشرة. تگدر تدخل غرفة ويا الطلاب أو تحول وقت الدراسة إلى رحلة جوية.",
          roomsTitle: "الانضمام للغرف",
          roomsDescription: "ادرس ويا طلاب آخرين، شارك المؤقت، واختار جلستك الفردية إذا تحب.",
          roomsAction: "استعرض الغرف",
          flightTitle: "الدراسة أثناء الطيران",
          flightDescription: "اختار دولة، احصل على تذكرة، وواصل دراستك إلى أن توصل للوجهة.",
          flightAction: "ابدأ رحلة دراسية",
          challengeTitle: "تحدي الأصدقاء",
          challengeDescription: "حدد التحدي بالأيام، ادعُ صديق أو مجموعة، وتنافسون على أكثر وقت دراسة.",
          challengeAction: "أنشئ أو تابع تحدي",
          allOrNothingTitle: "الكل أو لا شيء",
          allOrNothingDescription: "ادخل غرفة مفتوحة أو سوِّ غرفتك، راهن من ١٠٠ إلى ١٠٠٠ نقطة، والفائز ياخذ مجموع الرهان.",
          allOrNothingAction: "ادخل غرف الكل أو لا شيء",
          back: "رجوع",
        }
      : {
          eyebrow: "Study sessions",
          title: "How do you want to study today?",
          description: "Choose a path and start right away. Join other students in a room or turn your study time into a flight.",
          roomsTitle: "Join study rooms",
          roomsDescription: "Study with other students, share the timer, or start a solo subject session.",
          roomsAction: "Browse rooms",
          flightTitle: "Study while flying",
          flightDescription: "Choose a country, get a ticket, and keep studying until you reach your destination.",
          flightAction: "Start a study trip",
          challengeTitle: "Challenge friends",
          challengeDescription: "Set a challenge in days, invite one friend or a group, and compete for the most study time.",
          challengeAction: "Create or view challenges",
          allOrNothingTitle: "All or Nothing",
          allOrNothingDescription: "Join an open room or create your own, stake 100 to 1,000 points, and let the winner take the full pot.",
          allOrNothingAction: "Enter All or Nothing rooms",
          back: "Back",
        };

    return (
      <main className="relative min-h-screen overflow-hidden px-4 py-6 md:py-12" dir={dir}>
        <div aria-hidden="true" className="pointer-events-none absolute -end-24 -top-24 h-80 w-80 rounded-full bg-primary/15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -start-24 h-80 w-80 rounded-full bg-cyan-400/15 blur-3xl" />
        <div className="relative mx-auto max-w-5xl">
          <button onClick={onBack} aria-label={choices.back} className="mb-6 inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card/85 px-3 text-sm font-semibold text-muted-foreground shadow-sm backdrop-blur transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ArrowLeft className={`h-4 w-4 ${dir === "rtl" ? "rotate-180" : ""}`} /> {choices.back}
          </button>

          <header className="mx-auto mb-8 max-w-3xl text-center md:mb-11">
            <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-black text-primary">
              <Sparkles className="h-3.5 w-3.5" /> {choices.eyebrow}
            </span>
            <h1 className="text-3xl font-black tracking-tight text-foreground md:text-5xl">{choices.title}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted-foreground md:text-base">{choices.description}</p>
          </header>

          {flightRepository && <div className="mb-6"><FlightInvitations repository={flightRepository} lang={language} blockedReason={invitationBlock} onAccepted={() => { setEntryMode("flight"); void refreshActivity(); }} /></div>}
          <section aria-label={choices.title} className="grid gap-4 md:grid-cols-2 md:gap-6">
            <button onClick={() => setEntryMode("challenge")} className="group relative min-h-[19rem] overflow-hidden rounded-[2rem] border border-violet-400/40 bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 p-6 text-start text-white shadow-[0_26px_80px_-42px_rgba(124,58,237,0.95)] transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-[0_30px_85px_-38px_rgba(124,58,237,0.9)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:p-8">
              <div aria-hidden="true" className="absolute -end-8 -top-16 h-52 w-52 rounded-full border-[34px] border-white/10" />
              {challengeInviteCount > 0 && <span className="absolute end-5 top-5 inline-flex min-w-7 items-center justify-center rounded-full bg-amber-400 px-2 py-1 text-xs font-black text-slate-950 shadow-lg">{challengeInviteCount}</span>}
              <span className="relative inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/20"><Swords className="h-7 w-7" /></span>
              <h2 className="relative mt-6 text-2xl font-black md:text-3xl">{choices.challengeTitle}</h2>
              <p className="relative mt-2 max-w-xl text-sm leading-7 text-white/80">{choices.challengeDescription}</p>
              <span className="relative mt-6 inline-flex items-center gap-2 text-sm font-black text-white">{choices.challengeAction}<ChevronRight className={`h-4 w-4 transition-transform ${dir === "rtl" ? "rotate-180 group-hover:-translate-x-1" : "group-hover:translate-x-1"}`} /></span>
            </button>

            <button onClick={() => setEntryMode("all_or_nothing")} className="group relative min-h-[19rem] overflow-hidden rounded-[2rem] border border-cyan-300/30 p-6 text-start text-white shadow-[0_26px_80px_-42px_rgba(14,116,205,0.95)] transition-[box-shadow,transform] hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_30px_85px_-38px_rgba(14,116,205,0.9)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:p-8" style={{ background: "linear-gradient(135deg, #071B45 0%, #123A78 52%, #087DB3 100%)" }}>
              <div aria-hidden="true" className="absolute -end-10 -top-12 h-44 w-44 rounded-full bg-cyan-300/20 blur-3xl transition-transform group-hover:scale-125" />
              {allOrNothingInviteCount > 0 && <span className="absolute end-5 top-5 inline-flex min-w-7 items-center justify-center rounded-full bg-amber-400 px-2 py-1 text-xs font-black text-slate-950 shadow-lg">{allOrNothingInviteCount}</span>}
              <span className="relative inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-300 via-sky-400 to-blue-600 text-white shadow-lg shadow-cyan-400/20 ring-1 ring-white/30">
                <Flame className="h-8 w-8" />
              </span>
              <h2 className="relative mt-8 text-2xl font-black md:text-3xl">{choices.allOrNothingTitle}</h2>
              <p className="relative mt-3 max-w-md text-sm leading-7 text-blue-100/85">{choices.allOrNothingDescription}</p>
              <span className="relative mt-8 inline-flex items-center gap-2 text-sm font-black text-cyan-100">
                {choices.allOrNothingAction}<ChevronRight className={`h-4 w-4 transition-transform ${dir === "rtl" ? "rotate-180 group-hover:-translate-x-1" : "group-hover:translate-x-1"}`} />
              </span>
            </button>

            <button disabled={!!roomBlock} onClick={studyInRooms} className="group relative min-h-[19rem] overflow-hidden rounded-[2rem] border border-border/80 bg-card p-6 text-start shadow-[0_22px_70px_-44px_rgba(0,0,0,0.65)] transition-[border-color,box-shadow] enabled:hover:border-primary/45 enabled:hover:shadow-[0_26px_80px_-40px_hsl(var(--primary)/0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-65 md:p-8">
              <div aria-hidden="true" className="absolute -end-12 -top-12 h-40 w-40 rounded-full bg-primary/10" />
              <span className="relative inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
                <UsersRound className="h-8 w-8" />
              </span>
              <h2 className="relative mt-8 text-2xl font-black md:text-3xl">{choices.roomsTitle}</h2>
              <p className="relative mt-3 max-w-md text-sm leading-7 text-muted-foreground">{choices.roomsDescription}</p>
              <span className="relative mt-8 inline-flex items-center gap-2 text-sm font-black text-primary">
                {roomBlock ?? choices.roomsAction}{!roomBlock && <ChevronRight className={`h-4 w-4 transition-transform ${dir === "rtl" ? "rotate-180 group-hover:-translate-x-1" : "group-hover:translate-x-1"}`} />}
              </span>
            </button>

            <button disabled={!!flightBlock} onClick={() => setEntryMode("flight")} className="group relative min-h-[19rem] overflow-hidden rounded-[2rem] border border-sky-300/70 bg-gradient-to-br from-sky-50 via-card to-cyan-100/70 p-6 text-start shadow-[0_22px_70px_-44px_rgba(14,116,144,0.7)] transition-[border-color,box-shadow] enabled:hover:border-sky-400 enabled:hover:shadow-[0_26px_80px_-40px_rgba(14,116,144,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-65 dark:from-sky-950/50 dark:to-cyan-950/35 md:p-8">
              <div aria-hidden="true" className="absolute -end-10 -top-10 h-44 w-44 rounded-full border-[28px] border-sky-400/15" />
              <span className="relative inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-500 text-white shadow-lg shadow-sky-500/20">
                <PlaneTakeoff className="h-8 w-8" />
              </span>
              <h2 className="relative mt-8 text-2xl font-black md:text-3xl">{choices.flightTitle}</h2>
              <p className="relative mt-3 max-w-md text-sm leading-7 text-muted-foreground">{choices.flightDescription}</p>
              <span className="relative mt-8 inline-flex items-center gap-2 text-sm font-black text-sky-700 dark:text-sky-300">
                {flightBlock ?? (flightActive ? (language === "ar" ? "تابع رحلتك" : "Resume your flight") : choices.flightAction)}{!flightBlock && <ChevronRight className={`h-4 w-4 transition-transform ${dir === "rtl" ? "rotate-180 group-hover:-translate-x-1" : "group-hover:translate-x-1"}`} />}
              </span>
            </button>
          </section>
        </div>
      </main>
    );
  }

  if (entryMode === "challenge") {
    return <StudyChallengeHub language={language} view="standard" onBack={() => setEntryMode(null)} onStudy={studyInRooms} />;
  }

  if (entryMode === "all_or_nothing") {
    return <StudyChallengeHub language={language} view="all_or_nothing" onBack={() => setEntryMode(null)} onStudy={studyInRooms} />;
  }

  if (entryMode === "flight") {
    return (
      <TripApp
        studentId={userId ?? "local-student"}
        key={userId ?? "local-student"}
        repository={flightRepository}
        studentName={displayName || (language === "ar" ? "طالب تميزك" : "Tamayzak Student")}
        studentGender={flightGender}
        studentCharacter={flightCharacter}
        language={language}
        startBlockedReason={flightBlock}
        onActivityChanged={refreshActivity}
        onExit={() => { setEntryMode(null); void refreshActivity(); }}
        onBackToStudying={() => { setEntryMode(null); void refreshActivity(); }}
      />
    );
  }

  if (!subject) {
    return (
    <main className="relative min-h-screen w-full min-w-0 overflow-x-clip px-4 py-6 md:py-12" dir={dir}>
        <div aria-hidden="true" className="pointer-events-none absolute -top-28 -end-20 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute top-[36rem] -start-24 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="relative mx-auto max-w-5xl">
          <button onClick={() => setEntryMode(null)} aria-label={language === "ar" ? "رجوع" : "Back"} className="mb-5 inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card/80 px-3 text-sm font-semibold text-muted-foreground backdrop-blur hover:text-foreground">
            <ArrowLeft className={`h-4 w-4 ${dir === "rtl" ? "rotate-180" : ""}`} /> {language === "ar" ? "رجوع" : "Back"}
          </button>
          <header className="relative mb-6 overflow-hidden rounded-[2rem] border border-primary/15 bg-gradient-to-br from-primary/15 via-card to-cyan-500/10 p-6 shadow-[0_24px_70px_-38px_hsl(var(--primary)/0.55)] md:p-9">
            <div aria-hidden="true" className="absolute -end-12 -top-16 h-48 w-48 rounded-full border-[30px] border-primary/10" />
            <div className="relative max-w-2xl">
              <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary"><Sparkles className="h-3.5 w-3.5" /> {language === "ar" ? "ركّز وأنجز" : "Focus and achieve"}</span>
              <h1 className="text-3xl font-black tracking-tight md:text-5xl">{L.title}</h1>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">{L.desc}</p>
            </div>
          </header>

          <PrivateStudyRooms {...roomAccess} language={language} onRoomMembershipChange={handleRoomMembershipChange} timerSeconds={mainTimer.seconds} timerRunning={running} timerDisplayRunning={mainTimer.isRunning} timerStarted={started} />
          <section className="mb-8">
            <h2 className="mb-3 text-sm font-semibold">{language === "ar" ? "جلسة فردية" : "Solo session"}</h2>
            {timerBlock && <p role="status" className="mb-3 text-sm text-muted-foreground">{timerBlock}</p>}
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map((s) => (
                <Button key={s.code} variant="outline" disabled={!!timerBlock} onClick={() => setSubject(s.code)} className="gap-2 rounded-lg">
                  <s.Icon className="h-4 w-4 text-primary" /> {language === "ar" ? s.ar : s.en}
                </Button>
              ))}
            </div>
          </section>

          <div className="mt-8"><SessionsHistory language={language} userId={userId} /></div>
        </div>
      </main>
    );
  }

  const subj = SUBJECTS.find((s) => s.code === subject) ?? { code: "general", ar: "الدراسة", en: "Study", Icon: BookOpen };
  const ActiveSubjectIcon = subj.Icon;
  const activeTint = SUBJECT_TINTS[subj.code] ?? { card: "border-primary/25 bg-primary/10", icon: "bg-primary/15 text-primary" };
  const nextHourProgress = Math.min(100, (secondsSinceCheckIn / STUDY_HOUR_SECONDS) * 100);
  const focusRemaining = workSecondsRemaining(seconds, phaseStartRef.current, pomodoroWorkMin);
  const pomodoroRemaining = phase === "rest" ? restRemaining : focusRemaining;
  const pomodoroPhaseSeconds = (phase === "rest" ? pomodoroRestMin : pomodoroWorkMin) * 60;
  const pomodoroProgress = pomodoroPhaseSeconds > 0
    ? Math.min(100, Math.max(0, ((pomodoroPhaseSeconds - pomodoroRemaining) / pomodoroPhaseSeconds) * 100))
    : 0;
  const removeMinutesNumber = Number.parseInt(minutesToRemove, 10);
  const maxRemovableMinutes = Math.max(0, Math.ceil(seconds / 60) - 1);
  const validRemoval = Number.isFinite(removeMinutesNumber) && removeMinutesNumber >= 1 && removeMinutesNumber <= maxRemovableMinutes;
  const adjustedPreviewSeconds = validRemoval ? seconds - removeMinutesNumber * 60 : seconds;

  return (
    <main className="relative min-h-screen w-full min-w-0 overflow-x-clip px-4 py-6 md:py-12" dir={dir}>
      <div aria-hidden="true" className="pointer-events-none absolute -top-28 -end-20 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
      <div className="relative mx-auto w-full min-w-0 max-w-4xl">
        <button onClick={onBack} className="mb-5 inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card/80 px-3 text-sm font-semibold text-muted-foreground backdrop-blur hover:text-foreground">
          <ArrowLeft className={`h-4 w-4 ${dir === "rtl" ? "rotate-180" : ""}`} /> {language === "ar" ? "رجوع" : "Back"}
        </button>
        <header className={`mb-6 rounded-[2rem] border p-5 shadow-sm ${activeTint.card}`}>
          <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${activeTint.icon}`}><ActiveSubjectIcon className="h-6 w-6" /></span>
            <div className="min-w-0 flex-1"><h1 className="text-2xl font-black [overflow-wrap:anywhere] md:text-3xl">{joinedRoomName ?? (language === "ar" ? subj.ar : subj.en)}</h1><p className="mt-0.5 text-sm text-muted-foreground [overflow-wrap:anywhere]">{displayName}</p>{mission.trim() && <p className="mt-1 truncate text-xs font-medium text-primary">{mission}</p>}</div>
            {started && <span className={`col-span-2 inline-flex max-w-full items-center justify-self-start sm:col-span-1 gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${phase === "rest" ? "bg-sky-500/15 text-sky-600 dark:text-sky-300" : running ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "bg-amber-500/15 text-amber-600 dark:text-amber-300"}`}><span className={`h-2 w-2 rounded-full ${phase === "rest" ? "animate-pulse bg-sky-500" : running ? "animate-pulse bg-emerald-500" : "bg-amber-500"}`} />{phase === "rest" ? L.restPhase : running ? (language === "ar" ? "يدرس الآن" : "Focusing") : (language === "ar" ? "متوقف مؤقتاً" : "Paused")}</span>}
          </div>
        </header>

        {userId && roomCode === SESSION_ROOM_CODE && <SessionRoyalePanel key={userId} language={language} />}
        {/* Keep the timer primary; optional session tools stay behind one menu. */}
        <PrivateStudyRooms {...roomAccess} language={language} subject={subject === "general" ? null : subject} onRoomMembershipChange={handleRoomMembershipChange} timerSeconds={mainTimer.seconds} timerRunning={running} timerDisplayRunning={mainTimer.isRunning} timerStarted={started}>
        <div className="min-w-0 space-y-5 rounded-[2rem] border border-border/70 bg-card/95 p-3 sm:p-5 shadow-[0_20px_60px_-38px_rgba(0,0,0,0.55)] md:p-8">
          <div className="min-w-0 py-5 text-center [container-type:inline-size]">
            <p className={`mb-2 text-xs font-bold uppercase tracking-[0.18em] ${phase === "rest" ? "text-sky-600 dark:text-sky-300" : "text-muted-foreground"}`}>{started ? (pomodoro ? (phase === "rest" ? L.restPhase : running ? L.workPhase : L.pause) : running ? L.workPhase : L.pause) : (language === "ar" ? "جاهز للبدء" : "Ready to focus")}</p>
            <div role="timer" aria-label={language === "ar" ? "وقت الجلسة" : "Session timer"} dir="ltr" className="max-w-full whitespace-nowrap font-mono text-[min(4.5rem,15cqw)] font-black tabular-nums tracking-tight text-foreground">{fmt(mainTimer.seconds)}</div>
            <div className="mx-auto mt-5 max-w-md"><div className="mb-1.5 flex justify-between text-[10px] text-muted-foreground"><span>{started && pomodoro ? (phase === "rest" ? L.restPhase : L.workPhase) : (language === "ar" ? "التقدم نحو الساعة القادمة" : "Progress to next hour")}</span><span>{Math.floor(started && pomodoro ? pomodoroProgress : nextHourProgress)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-foreground/10"><div className={`h-full rounded-full transition-all ${phase === "rest" && pomodoro ? "bg-gradient-to-r from-sky-500 to-cyan-300" : "bg-gradient-to-r from-primary to-cyan-400"}`} style={{ width: `${started && pomodoro ? pomodoroProgress : nextHourProgress}%` }} /></div></div>
          </div>

          {!started && timerBlock && <p role="status" className="text-center text-sm text-muted-foreground">{timerBlock}</p>}
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:justify-center">
            {!started ? (
              <Button size="lg" disabled={!userId || starting || !!timerBlock} aria-busy={starting} onClick={() => void startSession()} className="h-auto min-h-12 w-full min-w-0 gap-2 whitespace-normal rounded-xl py-3 text-base shadow-lg shadow-primary/20 sm:w-auto"><Play className="w-5 h-5" /> {L.start}</Button>
            ) : (
              <>
                {phase === "rest" && pomodoro ? (
                  <Button size="lg" variant="secondary" onClick={skipPomodoroRest} className="h-auto min-h-12 w-full min-w-0 gap-2 whitespace-normal py-3 sm:w-auto"><SkipForward className="w-4 h-4" /> {L.skipBreak}</Button>
                ) : running ? (
                  <Button size="lg" variant="secondary" onClick={() => pauseStudyClock()} className="h-auto min-h-12 w-full min-w-0 gap-2 whitespace-normal py-3 sm:w-auto"><Pause className="w-4 h-4" /> {L.pause}</Button>
                ) : (
                  <Button size="lg" onClick={resumeSession} className="h-auto min-h-12 w-full min-w-0 gap-2 whitespace-normal py-3 sm:w-auto"><Play className="w-4 h-4" /> {L.resume}</Button>
                )}
                <Button size="lg" variant="destructive" onClick={requestSave} className="h-auto min-h-12 w-full min-w-0 gap-2 whitespace-normal py-3 sm:w-auto"><Square className="w-4 h-4" /> {L.stop}</Button>
                <Button size="lg" variant="outline" onClick={() => setDiscardOpen(true)} className="h-auto min-h-12 w-full min-w-0 gap-2 whitespace-normal py-3 sm:w-auto"><Trash2 className="w-4 h-4" /> {L.discard}</Button>
              </>
            )}
          </div>

          {!started && (
            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-sm text-muted-foreground"><Target className="h-4 w-4" /> {L.mission}</span>
              <Input value={mission} onChange={(event) => setMission(event.target.value)} placeholder={L.missionPh} maxLength={200} />
            </label>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={togglePomodoro}
              disabled={started}
              aria-pressed={pomodoro}
              className={`flex min-h-12 min-w-0 flex-wrap items-center justify-center gap-2 py-3 rounded-xl border px-4 text-sm font-bold text-white shadow-sm transition ${pomodoro ? "border-red-500 bg-red-600 hover:bg-red-700" : "border-slate-500 bg-slate-600 hover:bg-slate-700"} ${started ? "cursor-not-allowed opacity-80" : ""}`}
            >
              <Coffee className="h-4 w-4" />
              <span>{L.pomodoro}</span>
              <span className="text-xs">· {pomodoro ? L.pomodoroOn : L.pomodoroOff}</span>
            </button>
            <button
              type="button"
              onClick={() => setSessionMenuOpen((value) => !value)}
              aria-expanded={sessionMenuOpen}
              className="flex min-h-12 min-w-0 flex-wrap items-center justify-center gap-2 rounded-xl border border-primary/30 py-3 bg-primary/10 px-4 text-sm font-bold text-primary transition hover:bg-primary/15"
            >
              <Menu className="h-4 w-4" />
              {sessionMenuOpen ? L.hideMenu : L.sessionMenu}
              <ChevronDown className={`h-4 w-4 transition-transform ${sessionMenuOpen ? "rotate-180" : ""}`} />
            </button>
          </div>

          {!started && pomodoro && (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-black text-foreground">{L.chooseCycle}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{L.soundReady}</p>
                </div>
                <Coffee className="h-5 w-5 shrink-0 text-red-500" />
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {POMODORO_PRESETS.map((preset) => {
                  const selected = preset.workMinutes === pomodoroWorkMin && preset.restMinutes === pomodoroRestMin;
                  const focusLabel = preset.workMinutes === 60
                    ? (language === "ar" ? "1 ساعة" : "1 hour")
                    : `${preset.workMinutes} ${L.minutes}`;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => selectPomodoroPreset(preset.workMinutes, preset.restMinutes)}
                      aria-pressed={selected}
                      className={`rounded-xl border p-3 text-start transition ${selected ? "border-red-500 bg-red-500 text-white shadow-md" : "border-red-500/20 bg-background hover:border-red-500/60"}`}
                    >
                      <span className="block text-sm font-black">{L.focusFor}: {focusLabel}</span>
                      <span className={`mt-1 block text-xs ${selected ? "text-white/85" : "text-muted-foreground"}`}>{L.restFor}: {preset.restMinutes} {L.minutes}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {sessionMenuOpen && (
            <div className="space-y-4 rounded-2xl border border-border/70 bg-background/45 p-4">
              <SessionTodos
                language={language}
                onPick={(text) => { if (!started) setMission(text.slice(0, 200)); }}
                selectedText={mission}
                pickDisabled={started}
              />

              {started && mission.trim() && (
                <label className="flex items-center justify-center gap-2 text-sm">
                  <input type="checkbox" checked={completed} onChange={(event) => setCompleted(event.target.checked)} />
                  <span>{L.completed}</span>
                </label>
              )}

              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-card/95 p-4">
                <Music className="h-5 w-5 text-primary" />
                <div className="flex overflow-hidden rounded-full border border-white/10 text-xs">
                  <button onClick={() => switchPlaylist("music")} className={`px-3 py-1 ${playlist === "music" ? "bg-primary text-primary-foreground" : "bg-transparent text-muted-foreground"}`}>{language === "ar" ? "موسيقى" : "Music"}</button>
                  <button onClick={() => switchPlaylist("quran")} className={`px-3 py-1 ${playlist === "quran" ? "bg-primary text-primary-foreground" : "bg-transparent text-muted-foreground"}`}>{language === "ar" ? "سور القرآن الكريم" : "Quran Surahs"}</button>
                </div>
                <span className="text-sm font-medium">
                  {playlist === "quran"
                    ? QURAN_TRACK_LABELS[language][trackIdx]
                    : language === "ar" ? `المقطع ${trackIdx + 1}/${TRACKS.length}` : `Track ${trackIdx + 1}/${TRACKS.length}`}
                </span>
                <Button size="sm" variant="secondary" onClick={toggleMusic} className="gap-2">{musicPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</Button>
                <Button aria-label={language === "ar" ? "المقطع التالي" : "Next track"} size="sm" variant="ghost" onClick={nextTrack} className="gap-2"><SkipForward className="h-4 w-4" /></Button>
                <div className="ms-auto flex items-center gap-2">
                  {volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(event) => setVolume(parseFloat(event.target.value))} className="w-28" />
                </div>
                <audio ref={audioRef} src={TRACKS[trackIdx]} loop preload="none" />
              </div>

              <SpotifyPlayerBlock language={language} />
            </div>
          )}

          {started && (
            <div className="flex justify-center">
              <button
                onClick={() => {
                  // Pause the timer and return to the room picker.
                  // The session (time, mission, completion) is preserved and will
                  // continue under whichever room the user enters next.
                  pauseStudyClock();
                  setSubject(null);
                }}
                className="text-xs text-primary underline underline-offset-4 hover:text-primary/80"
              >
                {L.switchRoom}
              </button>
            </div>
          )}
        </div>

        </PrivateStudyRooms>

        {!joinedStudyRoom && <section className="mt-8 rounded-[2rem] border border-border/70 bg-card/95 p-4 shadow-sm md:p-5">
          <div className="mb-4 flex items-center gap-2"><span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Timer className="h-4 w-4" /></span><div><h2 className="font-extrabold">{language === "ar" ? "غرفة الدراسة المباشرة" : "Live study room"}</h2><p className="text-xs text-muted-foreground">{language === "ar" ? "شوف الطلاب اللي يدرسون نفس المادة وياك." : "See students focusing on the same subject."}</p></div></div>
          <StudyRoom language={language} subject={subject} currentUserId={userId} timerSeconds={mainTimer.seconds} timerRunning={running} timerDisplayRunning={mainTimer.isRunning} timerStarted={started} />
        </section>}

        <section className="mt-8 overflow-hidden rounded-2xl border border-amber-500/25 bg-card/95">
          <button type="button" onClick={() => setLeaderboardOpen((value) => !value)} aria-expanded={leaderboardOpen} className="flex w-full items-center gap-3 p-3.5 text-start hover:bg-amber-500/10">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300"><Trophy className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{L.leaderboard}</span><span className="block truncate text-xs text-muted-foreground">{board.length > 0 ? `${board.length} ${language === "ar" ? "طالب" : "students"}${board[0] ? ` · #1 ${board[0].name}` : ""}` : L.noOne}</span></span>
            <ChevronDown className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${leaderboardOpen ? "rotate-180" : ""}`} />
          </button>
          {leaderboardOpen && (
            <div className="border-t border-amber-500/15 p-3">
              {board.length === 0 ? (
                <p className="py-5 text-center text-sm text-muted-foreground">{L.noOne}</p>
              ) : (
                <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border/70 bg-card/70">
                  {board.map((r, i) => (
                    <li key={i} className="flex items-center justify-between px-4 py-3">
                      <div className="flex items-center gap-3"><span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${i < 3 ? "bg-amber-500 text-slate-950" : "bg-muted text-muted-foreground"}`}>{i + 1}</span><span>{r.name}</span></div>
                      <span className="font-semibold text-amber-600 dark:text-amber-300">{r.points} {L.points}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </section>
      </div>
      <AlertDialog open={saveOpen} onOpenChange={(open) => { if (!open) cancelSave(); }}>
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>{L.saveTitle}</AlertDialogTitle>
            <AlertDialogDescription>{L.saveQuestion}</AlertDialogDescription>
          </AlertDialogHeader>

          <div className="rounded-2xl border border-border bg-muted/25 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">{L.finalTime}</span>
              <span className="font-mono text-2xl font-black text-foreground">{fmt(adjustedPreviewSeconds)}</span>
            </div>
          </div>

          {editingSaveTime && (
            <label className="block space-y-2">
              <span className="text-sm font-semibold">{L.minutesToRemove}</span>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={maxRemovableMinutes}
                step={1}
                autoFocus
                value={minutesToRemove}
                onChange={(event) => setMinutesToRemove(event.target.value.replace(/\D/g, ""))}
                placeholder={`1 – ${maxRemovableMinutes}`}
                className="h-12 text-center font-mono text-lg"
              />
              {minutesToRemove && !validRemoval && <p className="text-xs text-destructive">{L.invalidRemove}</p>}
            </label>
          )}

          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel>{L.discardCancel}</AlertDialogCancel>
            {!editingSaveTime ? (
              <>
                <Button type="button" variant="outline" onClick={() => setEditingSaveTime(true)} disabled={maxRemovableMinutes < 1}>{L.editTime}</Button>
                <Button type="button" onClick={() => void confirmSave(0)}>{L.saveWithoutEdit}</Button>
              </>
            ) : (
              <Button type="button" disabled={!validRemoval} onClick={() => void confirmSave(removeMinutesNumber)}>{L.saveAdjusted}</Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>{L.discardTitle}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm">
                <p>{L.discardIntro}</p>
                <ul className="list-disc ps-5 space-y-1 text-foreground">
                  <li>{L.discardBullet1} <span className="text-primary font-mono">({fmt(seconds)})</span></li>
                  <li>{L.discardBullet2}</li>
                  <li>{L.discardBullet3}</li>
                </ul>
                <p className="text-muted-foreground">{L.discardNote}</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{L.discardCancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void discardSession()} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {L.discardConfirmBtn}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={hourPauseDue}>
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>{L.hourTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="block text-sm">{L.hourDesc}</span>
              <span className="block mt-3 text-2xl font-mono text-primary">{fmt(seconds)}</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={continueAfterHour}>
              {L.hourContinue}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
};

export default Sessions;
