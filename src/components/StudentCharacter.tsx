import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useId, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { hasWinterBundle, useWinterGifts } from "@/lib/christmasGifts";
import { Snowflake, BookOpen, Check, Coffee, Heart, Loader2, Pause, Sparkles, Clock3, Brain, MessageCircle, CalendarCheck, ChartNoAxesColumnIncreasing, Shirt, X, Bell, BellOff, RotateCcw } from "lucide-react";
import { CharacterAvatar, getSelectableCharacterOptions, SKIN_COLORS, getAvatarStyle, type Gender, type CharacterVariant } from "./CharacterAvatar";
import type { AppLanguage } from "./LanguageGate";
import UsageIntroGate from "./UsageIntroGate";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { STUDY_ROOM_CHEER_RECEIVED, type StudyRoomCheerEvent } from "@/hooks/useStudyRoomActivity";
import { CHARACTER_ANSWER_EVENT, useIsCharacterPracticing } from "@/hooks/useCharacterPractice";
import { COMPANION_SESSION_SAVED, takePendingCompanionAutoSave, useCompanionStudy, type CompanionReviewMode, type CompanionSessionSave } from "@/lib/studyCompanion";
import { getQuickStudyChapters } from "@/lib/quickStudySources";
import { Button } from "./ui/button";
import { useStudyStatus } from "@/hooks/useStudyStatus";
import { getCharacterPenGrip, getCharacterSighPosition } from "@/lib/characterAccessoryFit";
import { saveInitialProfileCharacter, type ProfileCharacter } from "@/lib/profileCharacter";
import { profileCharacterKey, useProfileCharacter } from "@/hooks/useProfileCharacter";
import { cn } from "@/lib/utils";
import { useStudentCharacterShown } from "@/lib/studentCharacterVisibility";
import { STUDY_SESSION_STORAGE_KEY, timerDisplayFromPersistedSession, formatStudyTimer } from "@/lib/studyTimerDisplay";
import { useTodos } from "@/lib/todoTopicProgress";
import { getStudyWeek, getTodoDay } from "@/lib/todoSchedule";
import { usePartnerUsage, usePartnerMood, type PartnerMood } from "@/lib/partnerMood";
import { chooseHomeCompanionPlacement, companionAvatarSize, type HomeCompanionPlacement } from "@/lib/homeCompanionPlacement";
import "./StudentCharacter.css";

const moods: Record<Exclude<PartnerMood,"normal">, Record<AppLanguage,{title:string;message:string}>> = {
  longBreak: {ar:{title:"استراحة طويلة",message:"ها بطل، طولنا بالاستراحة! إذا جاهز يلا نكمل."},en:{title:"Long break",message:"That was quite a break! Ready to get back to it?"}},
  veryLongBreak: {ar:{title:"متململ",message:"هاا، بعدنا بالاستراحة؟ خل نبدأ بخمس دقايق إذا عندك مجال."},en:{title:"Getting restless",message:"Still on a break? How about five minutes when you’re ready?"}},
  quietDay: {ar:{title:"اليوم هادئ",message:"اليوم هادئين كلش! شرايك نراجع شوية إذا عندك وقت؟"},en:{title:"Quiet day",message:"It’s been a quiet day. Fancy a quick review if you have time?"}},
  missedYou: {ar:{title:"مشتاق",message:"هلا بالرجعة! صارلنا فترة ما درسنا سوا. شنو نبدأ؟"},en:{title:"Welcome back",message:"Good to see you again! What shall we study?"}},
  longAbsence: {ar:{title:"زعلان شوي",message:"هاا وين هالغيبة؟ اشتقت للدراسة وياك! نرجع على راحتنا."},en:{title:"A little blue",message:"Long time no see! Let’s get back into studying at your pace."}},
};

export type PartnerAction = "study" | "quiz" | "chat" | "plan" | "progress" | "customize";

const copy = {
  ar: {
    title: "اختار شخصيتك", description: "هاي الشخصية راح تمثّلك بتميّزك. تگدر تغيّر شكلها من حسابك.",
    male: "ولد", female: "بنية", options: "أشكال الشخصيات", choice: "الشخصية",
    save: "اختار هاي الشخصية", saving: "جاري الحفظ…", later: "لاحقاً", error: "تعذّر حفظ الشخصية. جرّب مرة ثانية.",
    toggle: "حالة دراستك", ready: "جاهز للدراسة", studying: "دا أدرس هسه", paused: "موقّف الدراسة مؤقتاً", rest: "دا آخذ استراحة",
    bored: "ملّيت شوي…", solving: "دا أحل أسئلة",
    continueReview: "نكمّل من هناك", fiveMinuteReview: "مراجعة ٥ دقايق", fiveMinutePrompt: "عندك ٥ دقايق؟ يلا نراجع سوا.", saved: "انحفظت الجلسة",
    speech: {
      ready: "يلا ندرس سوا! شنو نبدأ اليوم؟",
      studying: "دا أدرس وياك، خل نكمّل سوا.",
      solving: "فكّر بهدوء، سؤال سؤال!",
      rest: "استراحة صغيرة ونرجع بنشاط.",
      paused: "من تصير جاهز، نكمّل سوا.",
      bored: "شنو رأيك نراجع كم بطاقة؟",
      cheer: "وصلنا تشجيع! يلا نكمل.",
      correct: "عاشت إيدك! جواب صحيح، استمر!",
      incorrect: "عادي، نتعلم من الخطأ. راجع الجواب ونكمل!",
    },
  },
  en: {
    title: "Choose your character", description: "This character represents you on Tamayzak. You can customize it in your account.",
    male: "Boy", female: "Girl", options: "Character styles", choice: "Character",
    save: "Use this character", saving: "Saving…", later: "Later", error: "Could not save your character. Please try again.",
    toggle: "Your study status", ready: "Ready to study", studying: "Studying now", paused: "Study paused", rest: "On a break",
    bored: "Getting a little bored…", solving: "Solving questions",
    continueReview: "Resume review", fiveMinuteReview: "5-minute review", fiveMinutePrompt: "Got five minutes? Let’s review together.", saved: "Session saved",
    speech: {
      ready: "Let’s study! What shall we start with?",
      studying: "I’m studying with you. Let’s keep going.",
      solving: "Take it one question at a time!",
      rest: "A little break, then back to it.",
      paused: "Ready when you are. Let’s keep going.",
      bored: "How about reviewing a few flashcards?",
      cheer: "We got a cheer! Let’s keep going.",
      correct: "You got it! Great work, keep going!",
      incorrect: "Mistakes help us learn. Review the answer and keep going!",
    },
  },
} as const;

const CHEER_REACTION_MS = 900;
const BORED_AFTER_MS = 60_000;
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "scroll"] as const;

function useBoredCharacter(enabled: boolean) {
  const [bored, setBored] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setBored(false);
      return;
    }

    let lastActivity = performance.now();
    let timeout: number | undefined;
    const checkActivity = () => {
      const remaining = BORED_AFTER_MS - (performance.now() - lastActivity);
      if (remaining > 0) {
        timeout = window.setTimeout(checkActivity, remaining);
      } else {
        timeout = undefined;
        setBored(true);
      }
    };
    const onActivity = () => {
      if (document.hidden) return;
      lastActivity = performance.now();
      if (timeout === undefined) {
        setBored(false);
        timeout = window.setTimeout(checkActivity, BORED_AFTER_MS);
      }
    };
    const onVisibilityChange = () => {
      window.clearTimeout(timeout);
      timeout = undefined;
      setBored(false);
      onActivity();
    };

    onActivity();
    for (const event of ACTIVITY_EVENTS) window.addEventListener(event, onActivity, { passive: true, capture: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearTimeout(timeout);
      for (const event of ACTIVITY_EVENTS) window.removeEventListener(event, onActivity, true);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled]);

  return enabled && bored;
}

function savedSessionMessage(seconds: number, language: AppLanguage, reason?: CompanionSessionSave["reason"]) {
  const format = (duration: number, unit: "minute" | "second") =>
    new Intl.NumberFormat(language === "ar" ? "ar-IQ" : "en", { style: "unit", unit, unitDisplay: "long" }).format(duration);
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  const time = [minutes && format(minutes, "minute"), remainder && format(remainder, "second")]
    .filter(Boolean).join(language === "ar" ? " و" : " and ");
  if (reason === "midnight") return language === "ar"
    ? `بقى المؤقّت مفتوح لنص الليل. حفظتلك ${time} من دراستك.`
    : `The timer stayed open until midnight. I saved ${time} of your study time.`;
  if (reason === "inactive") return language === "ar"
    ? `خلّيت المؤقّت مفتوح ورحت. حفظتلك ${time} من دراستك.`
    : `You left the timer open. I saved ${time} of your study time.`;
  return language === "ar" ? `درست ${time} بهالجلسة. خوش شغل!` : `You studied for ${time}. Great work!`;
}

function CharacterStatus({ userId, character, language, onReview, onAction, usage, homeSlot }: {
  homeSlot?: HTMLDivElement | null;
  userId: string; character: ProfileCharacter; language: AppLanguage; onReview?: (mode: CompanionReviewMode) => void; onAction?: (action: PartnerAction) => void; usage: ReturnType<typeof usePartnerUsage>;
}) {
  const snowPin = hasWinterBundle(useWinterGifts(userId));
  const key = "tmz-partner-position:" + userId;
  const quietKey = "tmz-partner-quiet:" + userId;
  const [position, setPosition] = useState<{x:number;y:number}|null>(() => {
    try { const p=JSON.parse(localStorage.getItem(key)??"null"); return p && Number.isFinite(p.x)&&Number.isFinite(p.y) ? {x:Math.max(0,Math.min(1,p.x)),y:Math.max(0,Math.min(1,p.y))} : null; } catch {return null;}
  });
  const [quiet,setQuiet]=useState(()=>{try{return localStorage.getItem(quietKey)==="1"}catch{return false}});
  const [menu,setMenu]=useState(false);
  const [open, setOpen] = useState(true);
  const pet = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const reservedDock = useRef<HTMLElement | null>(null);
  const [safeLayout, setSafeLayout] = useState<HomeCompanionPlacement | null>(null);
  const [dragSize, setDragSize] = useState<number | null>(null);
  const [dragEpoch, setDragEpoch] = useState(0);
  const drag = useRef<{id:number;x:number;y:number;left:number;top:number;moved:boolean;last:{x:number;y:number}|null}|null>(null);
  const skipClick=useRef(false);
  const [wrongStreak,setWrongStreak]=useState(0);
  const [clock,setClock]=useState<string|null>(null);
  const ar=language==="ar";
  const todos=useTodos();
  const today=getStudyWeek().find(d=>d.isToday)?.key;
  const tasks=Array.isArray(todos)?todos.filter(t=>t&&typeof t.text==="string"&&getTodoDay(t.day)===today):[];
  const nextTask=tasks.find(t=>!t.done);
  const doneCount=tasks.filter(t=>t.done).length;
  const notify=()=>{if(!quiet)setOpen(true)};
  const toggleQuiet=()=>{setQuiet(v=>{const next=!v;try{localStorage.setItem(quietKey,next?"1":"0")}catch{}return next});setOpen(false);};
  const resetPosition=()=>{setPosition(null);try{localStorage.removeItem(key)}catch{}};
  const handleDown=(event:ReactPointerEvent<HTMLButtonElement>)=>{
    if(!event.isPrimary||event.button!==0)return;
    const rect=event.currentTarget.getBoundingClientRect();
    skipClick.current=false;
    drag.current={id:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top,moved:false,last:null};
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handleMove=(event:ReactPointerEvent<HTMLButtonElement>)=>{
    const d=drag.current;if(!d||d.id!==event.pointerId)return;
    const dx=event.clientX-d.x,dy=event.clientY-d.y;
    if(!d.moved&&Math.hypot(dx,dy)<7)return;
    if (!d.moved) { setDragSize(event.currentTarget.offsetWidth || null); setSafeLayout(null); }
    d.moved=true;skipClick.current=true;setMenu(false);setOpen(false);
    const rect=event.currentTarget.getBoundingClientRect();
    const xMax=Math.max(1,window.innerWidth-rect.width-16),yMax=Math.max(1,window.innerHeight-rect.height-100);
    const next={x:Math.max(0,Math.min(1,(d.left+dx-8)/xMax)),y:Math.max(0,Math.min(1,(d.top+dy-8)/yMax))};
    d.last=next;setPosition(next);
  };
  const handleEnd=(event:ReactPointerEvent<HTMLButtonElement>)=>{
    const d=drag.current;if(!d||d.id!==event.pointerId)return;
    if(d.moved&&d.last){try{localStorage.setItem(key,JSON.stringify(d.last))}catch{}}
    drag.current=null;
    setDragSize(null);
    if(d.moved)setDragEpoch(value=>value+1);
  };
  const go=(action:PartnerAction)=>{setMenu(false);setOpen(false);onAction?.(action)};

  const [cheer, setCheer] = useState(0);
  const [tap, setTap] = useState(0);
  const [saved, setSaved] = useState<{ seconds: number; id: number; reason?: CompanionSessionSave["reason"] } | null>(null);
  const savedSequence = useRef(0);
  useEffect(() => {
    const showSaved = (detail: CompanionSessionSave | null) => {
      if (detail?.userId !== userId || !Number.isFinite(detail.durationSeconds) || detail.durationSeconds < 1) return;
      setSaved({ seconds: detail.durationSeconds, id: ++savedSequence.current, reason: detail.reason });
      if (!quiet) setOpen(true);
    };
    const onSaved = (event: Event) => {
      const detail = (event as CustomEvent<CompanionSessionSave>).detail;
      if (detail?.userId === userId && detail.reason) takePendingCompanionAutoSave(userId);
      showSaved(detail);
    };
    window.addEventListener(COMPANION_SESSION_SAVED, onSaved);
    showSaved(takePendingCompanionAutoSave(userId));
    return () => window.removeEventListener(COMPANION_SESSION_SAVED, onSaved);
  }, [userId, quiet]);
  useEffect(() => {
    if (!saved) return;
    const timeout = window.setTimeout(() => setSaved(null), saved.reason ? 8500 : 4800);
    return () => window.clearTimeout(timeout);
  }, [saved]);
  const [answer, setAnswer] = useState<{ kind: "correct" | "incorrect"; id: number } | null>(null);
  const answerSequence = useRef(0);
  useEffect(() => {
    let timeout: number | undefined;
    const onAnswer = (event: Event) => {
      const correct = (event as CustomEvent<{ correct?: unknown }>).detail?.correct;
      if (typeof correct !== "boolean") return;
      window.clearTimeout(timeout);
      setAnswer({ kind: correct ? "correct" : "incorrect", id: ++answerSequence.current });
      setWrongStreak(value => correct ? 0 : value + 1);
      notify();
      timeout = window.setTimeout(() => setAnswer(null), 2400);
    };
    window.addEventListener(CHARACTER_ANSWER_EVENT, onAnswer);
    return () => { window.clearTimeout(timeout); window.removeEventListener(CHARACTER_ANSWER_EVENT, onAnswer); };
  }, [quiet]);
  const tapSequence = useRef(0);
  const tapTimeout = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(tapTimeout.current), []);
  const onTap = () => {
    if (skipClick.current) { skipClick.current=false; return; }
    setMenu(value => !value);
    setOpen(true);
    setTap(++tapSequence.current);
    window.clearTimeout(tapTimeout.current);
    tapTimeout.current = window.setTimeout(() => setTap(0), 850);
  };
  const messageId = useId();
  const studyStatus = useStudyStatus(userId);
  const practicing = useIsCharacterPracticing();
  const bored = useBoredCharacter(studyStatus === "ready" && !practicing);
  const status = practicing ? "solving" : bored ? "bored" : studyStatus;
  const detectedMood=usePartnerMood(userId,studyStatus,practicing,usage,tasks.length>0&&doneCount===tasks.length);
  const automaticSave = !!saved?.reason;
  const mood=quiet?"normal":automaticSave?"longAbsence":detectedMood;
  const moodCopy=mood==="normal"?null:moods[mood][language];
  useEffect(()=>{if(mood!=="normal"&&!quiet)setOpen(true)},[mood,quiet]);
  // A newly entered state speaks automatically, even if the previous bubble
  // was dismissed. Tapping the pet still toggles the current bubble.
  // Keep the chat bubble visible until dismissed, muted, or an action is opened.
  useEffect(() => { if (!quiet) setOpen(true); }, [status,quiet]);
  useEffect(()=>{
    if(studyStatus==="ready"){setClock(null);return;}
    const tick=()=>{try{const raw=JSON.parse(localStorage.getItem(STUDY_SESSION_STORAGE_KEY)??"null");const timer=raw?.userId===userId?timerDisplayFromPersistedSession(raw):null;setClock(timer?formatStudyTimer(timer.seconds):null)}catch{setClock(null)}};
    tick();const interval=window.setInterval(tick,1000);return()=>window.clearInterval(interval);
  },[studyStatus,userId]);
  useEffect(()=>{
    if(!menu)return;
    const close=(e:KeyboardEvent)=>{if(e.key==="Escape")setMenu(false)};
    window.addEventListener("keydown",close);
    return()=>window.removeEventListener("keydown",close);
  },[menu]);
  // A full-size screen companion, rather than a small circular avatar badge.
  const avatarSize = 112;
  const handStyle = { "--student-character-hand": character.traits?.skin ?? SKIN_COLORS[0] } as CSSProperties;
  const t = copy[language];
  const { selection, canResume } = useCompanionStudy(userId, language);
  const chapterTitle = selection ? getQuickStudyChapters(selection.subject).find(chapter => chapter.key === selection.chapter)?.[language] : null;
  const resumeReview = Boolean(canResume && chapterTitle);
  const offerReview = onReview && studyStatus === "ready" && !practicing && !saved && !answer && cheer === 0;
  const reviewPrompt = !chapterTitle ? t.fiveMinutePrompt : language === "ar"
    ? (resumeReview ? `هلا رجعت! آخر مرة كنت تراجع «${chapterTitle}». نكمّل؟` : `عندك ٥ دقايق نراجع «${chapterTitle}»؟`)
    : (resumeReview ? `Welcome back! Ready to pick up your review of ${chapterTitle}?` : `Got five minutes to review ${chapterTitle}?`);
  const speech = saved ? savedSessionMessage(saved.seconds, language, saved.reason) :
    answer ? (answer.kind==="incorrect" && wrongStreak>=2 ? (ar?"خل نراجع الأخطاء سوا، سؤال سؤال.":"Let’s review the mistakes together, one at a time.") : t.speech[answer.kind]) : cheer > 0 ? t.speech.cheer : moodCopy ? moodCopy.message : (status==="ready" || status==="bored") && nextTask ? (ar?"نكمّل مهمتنا الجاية؟ "+nextTask.text:"Ready for our next task? "+nextTask.text) : offerReview ? reviewPrompt : t.speech[status];
  useEffect(()=>{
    if(quiet||status!=="ready"||!onAction||!nextTask||!today)return;
    const promptKey="tmz-partner-plan-prompt:"+userId+":"+today;
    try{if(localStorage.getItem(promptKey))return;}catch{return;}
    const timer=window.setTimeout(()=>{try{if(localStorage.getItem(promptKey))return;localStorage.setItem(promptKey,"1")}catch{return}setOpen(true)},2500);
    return()=>window.clearTimeout(timer);
  },[quiet,status,onAction,nextTask?.id,today,userId]);

  useEffect(() => {
    let reset: number | undefined;
    const onCheer = (event: Event) => {
      if ((event as StudyRoomCheerEvent).detail?.recipient !== userId) return;
      setCheer(previous => previous + 1);
      notify();
      window.clearTimeout(reset);
      reset = window.setTimeout(() => setCheer(0), CHEER_REACTION_MS);
    };
    window.addEventListener(STUDY_ROOM_CHEER_RECEIVED, onCheer);
    return () => {
      window.removeEventListener(STUDY_ROOM_CHEER_RECEIVED, onCheer);
      window.clearTimeout(reset);
    };
  }, [userId, quiet]);


  // Observe the real Home hit rectangles, including sticky navigation and any
  // content revealed by scrolling. Automatic relocation is never written to
  // the stored drag preference. A deliberately opened menu stays anchored.
  useLayoutEffect(() => {
    let frame: number | undefined;
    let observedHome: Element | null = null;
    let observedBubble: Element | null = null;
    let observer: ResizeObserver | undefined;
    const releaseDock = () => {
      reservedDock.current?.removeAttribute("data-companion-dock-active");
      reservedDock.current = null;
    };
    const update = (next: HomeCompanionPlacement | null) => {
      setSafeLayout(old => old === next || (old && next && old.x === next.x && old.y === next.y
        && old.size === next.size && old.bubble === next.bubble && old.bubbleBelow === next.bubbleBelow
        && old.mode === next.mode) ? old : next);
    };
    const measure = () => {
      frame = undefined;
      if (drag.current?.moved) { releaseDock(); return; }
      const home = document.querySelector<HTMLElement>(".tmz-home");
      const dashboard = home?.querySelector(".home-dashboard");
      if (!home || !dashboard || !home.getClientRects().length || !dashboard.getClientRects().length) {
        releaseDock(); update(null); return;
      }
      if (observedHome !== home || observedBubble !== bubbleRef.current) {
        observer?.disconnect();
        if (typeof ResizeObserver !== "undefined") {
          observer = new ResizeObserver(schedule);
          observer.observe(home);
          observer.observe(dashboard);
          const header = home.querySelector("header");
          if (header) observer.observe(header);
          if (bubbleRef.current) observer.observe(bubbleRef.current);
        }
        observedHome = home; observedBubble = bubbleRef.current;
      }
      // Avoid moving the tappable anchor while the user deliberately interacts
      // with its menu. Escape remains available; closing it rechecks the layout.
      if (menu && safeLayout) return;
      const dock = home.querySelector<HTMLElement>("[data-student-companion-home-dock]");
      // Keep the reserved column in the obstacle set until a new placement is
      // accepted. Removing it and adding it every scroll frame causes jitter.
      if (reservedDock.current && reservedDock.current !== dock) releaseDock();
      const width = document.documentElement.clientWidth || window.innerWidth;
      const height = window.innerHeight;
      if (width < 1 || height < 1) return;
      const nav = document.querySelector<HTMLElement>('[aria-label="التنقل الرئيسي"], [aria-label="Main navigation"]');
      const navRect = nav?.getBoundingClientRect();
      const navTop = navRect && navRect.height > 0 && navRect.top > height / 2 ? navRect.top : Math.max(8, height - 80);
      const targetSelector = 'button, a[href], [role="button"], input, select, textarea, label, h1, h2, h3, p, img, [role="status"]';
      const obstacles = [...home.querySelectorAll<HTMLElement>(targetSelector)].flatMap(element => {
        if (element.closest(".student-character") || element.getAttribute("aria-hidden") === "true" || !element.getClientRects().length) return [];
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0
          ? [{ left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }] : [];
      });
      // Protect the sticky header's reserved slot itself while evaluating;
      // the dock is a separately reserved region, not an overlap exception.
      if (reservedDock.current) {
        const r = reservedDock.current.getBoundingClientRect();
        if (r.width && r.height) obstacles.push({left:r.left, top:r.top, right:r.right, bottom:r.bottom});
      }
      const bubble = open && !quiet && !menu && bubbleRef.current
        ? { width: Math.min(196, width - 24), height: Math.max(1, bubbleRef.current.offsetHeight) }
        : undefined;
      const layout = chooseHomeCompanionPlacement({ width, height, size: companionAvatarSize(width, height),
        preferred: position, navTop, obstacles, bubble });
      if (layout) {
        releaseDock(); update(layout); return;
      }
      // Dense phone screens sometimes have no safe floating rectangle. Use a
      // real 48px flex slot beside the brand, never a cover over study controls.
      if (dock) {
        dock.setAttribute("data-companion-dock-active", "");
        reservedDock.current = dock;
        const rect = dock.getBoundingClientRect();
        if (rect.width >= 44 && rect.height >= 44) {
          update({x:rect.left, y:rect.top, size:48, bubble:false, bubbleBelow:true, mode:"dock"});
          return;
        }
      }
      // An unmounted/transitional header is checked again on the next mutation.
      releaseDock(); update(null);
    };
    function schedule() {
      if (frame === undefined) frame = window.requestAnimationFrame(measure);
    }
    measure();
    const mutations = typeof MutationObserver !== "undefined" ? new MutationObserver(records => {
      if (records.some(record => !(record.target instanceof Element && record.target.closest(".student-character")))) schedule();
    }) : undefined;
    mutations?.observe(document.body, {childList:true, subtree:true});
    window.addEventListener("scroll", schedule, {passive:true, capture:true});
    window.addEventListener("resize", schedule, {passive:true});
    window.visualViewport?.addEventListener("resize", schedule);
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      mutations?.disconnect(); observer?.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, [position, menu, open, quiet, speech, language, dragEpoch]);
  useEffect(() => () => {
    reservedDock.current?.removeAttribute("data-companion-dock-active");
  }, []);

  // A fixed overlay obscures review actions. Keep one portal target during a
  // drag so the button retains pointer capture as it switches to free positioning.
  const docked = !!homeSlot && !position;
  const automaticLayout = dragSize == null ? safeLayout : null;
  const suppressedBubble = !!automaticLayout && !automaticLayout.bubble && open && !quiet;
  const partner = (
    <aside data-home-docked={docked || undefined} data-partner-mood={mood} data-study-status={status} data-answer-reaction={answer?.kind} data-answer-cycle={answer ? answer.id % 2 : undefined} data-session-saved={saved && !automaticSave ? saved.id % 2 : undefined} className="student-character student-character--partner pointer-events-none fixed bottom-[calc(var(--nav-safe)+.5rem)] left-[max(.625rem,env(safe-area-inset-left))] z-[34] flex max-w-[75vw] items-end gap-2" dir="ltr" data-right={automaticLayout ? automaticLayout.x > window.innerWidth / 2 : !!position&&position.x>.5}
      data-top={automaticLayout ? automaticLayout.bubbleBelow : !!position&&position.y<.48}
      data-safe-home={automaticLayout ? automaticLayout.mode : undefined} data-bubble-suppressed={suppressedBubble || undefined}
      style={automaticLayout ? ({"--partner-left":automaticLayout.x+"px", "--pet-size":automaticLayout.size+"px", "--pet-scale":automaticLayout.size/112,
        "--companion-viewport-width":(document.documentElement.clientWidth || window.innerWidth)+"px",
        left:"var(--partner-left)",top:automaticLayout.y+"px",bottom:"auto"} as CSSProperties)
        : position ? ({"--partner-left":"calc(8px + "+position.x+" * (100vw - var(--pet-size) - 16px))",left:"var(--partner-left)",top:"calc(8px + "+position.y+" * (100dvh - var(--pet-size) - 100px))",bottom:"auto",
          ...(dragSize ? {"--pet-size":dragSize+"px","--pet-scale":dragSize/112} : {})} as CSSProperties) : undefined}>
      <button ref={pet} type="button" onClick={onTap} onPointerDown={handleDown} onPointerMove={handleMove} onPointerUp={handleEnd} onPointerCancel={handleEnd} onLostPointerCapture={handleEnd} data-tapped={tap > 0 || undefined} aria-label={ar?"رفيق الدراسة؛ اضغط للقائمة أو اسحب لتغيير المكان":"Study partner; tap for menu or drag to move"} aria-expanded={menu} aria-controls={menu ? messageId+"-menu" : undefined}
        aria-description={suppressedBubble ? (ar ? "رسالة جديدة؛ افتح القائمة لقراءتها" : "Message available; open the menu to read it") : undefined}
        className="student-character__button pointer-events-auto relative grid shrink-0 place-items-center rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <span className="student-character__pet-scale">
        <span aria-hidden="true" className="student-character__reaction" data-cheering={cheer > 0 || undefined}>
          <span className="student-character__sprite">
            <CharacterAvatar gender={character.gender} traits={character.traits} size={avatarSize} reading={status === "studying"} />
            {snowPin && <span className="absolute bottom-[15%] right-[12%] z-[5] grid aspect-square w-[24%] place-items-center rounded-full border border-amber-200 bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-800 text-white shadow-md" data-avatar-accessory="snowflake" aria-hidden="true">
              <Snowflake className="h-auto w-4/5" strokeWidth={2.6} />
            </span>}
            {status === "solving" && (
              <span className="student-character__writing" style={{ ...handStyle, ...getCharacterPenGrip(character.gender, character.traits?.variant) }}>
                <span className="student-character__notepad" />
                <span className="student-character__pen" />
                <span className="student-character__grip" />
              </span>
            )}
            {status === "bored" && <span className="student-character__sigh" style={getCharacterSighPosition(character.gender, character.traits?.variant)} />}
          </span>
          {status === "solving" && <span className="student-character__thought student-character__thought--question">{language === "ar" ? "؟" : "?"}</span>}
          {status === "bored" && <span className="student-character__thought student-character__thought--bored">…</span>}
          {status === "rest" && <span className="student-character__extra student-character__extra--rest"><Coffee size={13} strokeWidth={2.4} /><i /><i /></span>}
          {status === "paused" && <span className="student-character__extra student-character__extra--paused"><Pause size={11} fill="currentColor" /></span>}
          {status === "studying" && <span className="student-character__focus-glint" />}
          {mood!=="normal"&&!answer&&(!saved||automaticSave)&&<span aria-hidden="true" className="student-character__mood-mark">{mood==="longAbsence"?"…":mood==="veryLongBreak"||mood==="longBreak"?"!":"…"}</span>}
          {status === "ready" && <span className="student-character__ready-glint" />}
        </span>
        {answer && <span key={`answer-${answer.id}`} className="student-character__answer-fx" data-kind={answer.kind} aria-hidden="true">
          <span className="student-character__answer-motion"><i/><i/><i/><i/><i/><i/></span>
          <span className="student-character__answer-badge">{answer.kind === "correct" ? <Check size={20} strokeWidth={3}/> : <Heart size={18} strokeWidth={2.5}/>}</span>
        </span>}
        {saved && !automaticSave && <span key={`saved-${saved.id}`} className="student-character__answer-fx" data-kind="correct" aria-hidden="true">
          <span className="student-character__answer-motion"><i/><i/><i/><i/><i/><i/></span>
          <span className="student-character__answer-badge"><Sparkles size={18} strokeWidth={2.5} /></span>
        </span>}
        {tap > 0 && <span key={`tap-${tap}`} aria-hidden="true" className="student-character__tap-fx"><i/><i/><i/><Sparkles size={13} /></span>}
        {cheer > 0 && <span key={cheer} aria-hidden="true" className="student-character__cheer"><Heart fill="currentColor" className="size-2.5" /></span>}
        </span>
      </button>
      {docked && !menu && (!open || quiet) && (
        <button type="button" className="pointer-events-auto min-h-11 px-2 text-sm font-bold text-primary" onClick={onTap}>
          {ar ? "رفيق الدراسة" : "Study partner"}
        </button>
      )}
      {clock && <span className="student-character__timer" aria-label={ar?"مؤقت الدراسة":"Study timer"}>{clock}</span>}
      {open && !menu && !quiet && <div key={saved ? `saved:${saved.id}` : answer ? `answer:${answer.id}` : offerReview ? "review" : cheer > 0 ? "cheer" : status}
        ref={bubbleRef} aria-hidden={suppressedBubble || undefined} id={messageId} dir={language === "ar" ? "rtl" : "ltr"} className="student-character__message student-character__speech-bubble">
        <button type="button" aria-label={ar?"إخفاء فقاعة الكلام":"Dismiss chat bubble"} className="student-character__bubble-close pointer-events-auto" onClick={()=>setOpen(false)}><X className="size-3.5" aria-hidden="true"/></button>
        <div role="status" aria-live="polite" aria-atomic="true">
          <span className="student-character__speech-status">{saved && !automaticSave ? t.saved : !answer&&!cheer&&moodCopy ? moodCopy.title : t[status]}</span>
          {speech && <span className="student-character__speech-text">{speech}</span>}
        </div>
        {answer?.kind==="incorrect" && wrongStreak>=2 && onAction && <Button type="button" size="sm" variant="outline" className="pointer-events-auto mt-1 w-full text-xs" onClick={()=>go("chat")}>{ar?"اشرحلي":"Get help"}</Button>}
        {moodCopy && onAction && !saved && !answer && !cheer && <Button type="button" size="sm" variant="outline" className="pointer-events-auto mt-1 w-full text-xs" onClick={()=>go("study")}>{ar?"يلا ندرس":"Let’s study"}</Button>}
        {!moodCopy && nextTask && onAction && !saved && !answer && !cheer && (status==="ready"||status==="bored") && <Button type="button" size="sm" variant="outline" className="pointer-events-auto mt-1 w-full text-xs" onClick={()=>go("plan")}>{ar?"افتح خطة اليوم":"Open today’s plan"}</Button>}
        {offerReview && !nextTask && !moodCopy && <Button type="button" size="sm" variant="outline" className="pointer-events-auto mt-2 min-h-11 w-full rounded-lg px-2 text-xs font-bold"
          onClick={() => onReview(resumeReview ? "resume" : "five")}>
          <BookOpen aria-hidden="true" className="size-4" />
          {resumeReview ? t.continueReview : t.fiveMinuteReview}
        </Button>}
      </div>}
      {menu && <section id={messageId+"-menu"} dir={ar?"rtl":"ltr"} aria-label={ar?"رفيق الدراسة":"Study partner"} className="student-character__partner-menu pointer-events-auto">
        <header className="flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><Heart className="size-5"/></span><div className="min-w-0 flex-1"><h3 className="text-sm font-black">{ar?"رفيق الدراسة":"Study partner"}</h3><p className="text-[10px] text-muted-foreground">{t[status]}{clock?" · "+clock:""}</p></div><button type="button" aria-label={ar?"إغلاق":"Close"} onClick={()=>setMenu(false)} className="grid size-8 place-items-center rounded-lg hover:bg-muted"><X className="size-4"/></button></header>
        {suppressedBubble && <div role="status" className="student-character__recovered-message">
          <p>{speech}</p>
          <button type="button" className="student-character__partner-action mt-1 w-full" onClick={()=>setOpen(false)}>{ar?"إخفاء الرسالة":"Dismiss message"}</button>
        </div>}
        {tasks.length>0&&<div className="mt-2 rounded-lg bg-muted/70 p-2 text-[11px]"><p className="font-bold">{ar?"خطة اليوم":"Today’s plan"} · {doneCount}/{tasks.length}</p><progress className="mt-1 h-1.5 w-full accent-primary" value={doneCount} max={tasks.length} aria-label={ar?"تقدم خطة اليوم":"Daily plan progress"}/>{nextTask&&<p className="mt-1 line-clamp-2 text-muted-foreground">{nextTask.text}</p>}</div>}
        {chapterTitle&&<p className="mt-2 rounded-lg bg-muted/70 p-2 text-[11px]">{ar?"آخر مراجعة: ":"Last review: "}{chapterTitle}</p>}
        <div className="mt-2 grid grid-cols-2 gap-1.5">
        {onAction&&([{id:"study",Icon:Clock3,ar:"ادرس وياي",en:"Study with me"},{id:"quiz",Icon:Brain,ar:"اختبرني",en:"Quiz me"},{id:"chat",Icon:MessageCircle,ar:"احچي وياي",en:"Chat with me"},{id:"plan",Icon:CalendarCheck,ar:"رتّب يومي",en:"Plan my day"},{id:"progress",Icon:ChartNoAxesColumnIncreasing,ar:"قيّم مستواي",en:"My progress"},{id:"customize",Icon:Shirt,ar:"غيّر ملابسي",en:"Customize"}] as const).map(({id,Icon,...label})=><button key={id} type="button" onClick={()=>go(id)} className="student-character__partner-action"><Icon className="size-4 text-primary"/>{label[language]}</button>)}
        </div>
        {onReview&&<button type="button" onClick={()=>{setMenu(false);onReview(resumeReview?"resume":"five")}} className="student-character__partner-action mt-2 w-full"><BookOpen className="size-4 text-primary"/>{resumeReview?t.continueReview:t.fiveMinuteReview}</button>}
        <div className="mt-2 flex flex-wrap gap-1 border-t border-border pt-2"><button type="button" aria-pressed={quiet} onClick={toggleQuiet} className="student-character__partner-action flex-1">{quiet?<BellOff className="size-4"/>:<Bell className="size-4"/>}{quiet?(ar?"صامت":"Quiet"):(ar?"التنبيهات":"Prompts")}</button><button type="button" onClick={resetPosition} className="student-character__partner-action flex-1"><RotateCcw className="size-4"/>{ar?"إعادة المكان":"Reset position"}</button></div>
      </section>}
    </aside>
  );
  return homeSlot ? createPortal(partner, homeSlot) : partner;
}

export default function StudentCharacter({ userId, language, visible, onNeedHelp, onReview, onAction, homeSlot }: {
  homeSlot?: HTMLDivElement | null;
  userId: string; language: AppLanguage; visible: boolean; onNeedHelp?: () => void; onReview?: (mode: CompanionReviewMode) => void; onAction?: (action: PartnerAction) => void;
}) {
  const t = copy[language];
  const shown = useStudentCharacterShown(userId);
  const usage=usePartnerUsage(userId);
  const queryClient = useQueryClient();
  const queryKey = profileCharacterKey(userId);
  const profile = useProfileCharacter(userId);
  const [skipped, setSkipped] = useState(false);
  const [gender, setGender] = useState<Gender>("male");
  const [variant, setVariant] = useState<CharacterVariant | null>(null);
  const variants = getSelectableCharacterOptions(gender);
  const save = useMutation({
    mutationFn: (selected: CharacterVariant) => saveInitialProfileCharacter(userId, gender, { ...getAvatarStyle(userId, gender), variant: selected }),
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: character => queryClient.setQueryData(queryKey, character),
  });

  if (!visible) return null;
  if (profile.data) return <>
    {shown && <CharacterStatus userId={userId} character={profile.data} language={language} onReview={onReview} onAction={onAction} usage={usage} homeSlot={homeSlot} />}
    {onNeedHelp && <UsageIntroGate language={language} onNeedHelp={onNeedHelp} />}
  </>;
  if (!shown || !profile.isSuccess) return null;

  return (
    <Dialog open={!skipped} onOpenChange={open => { if (!open && !save.isPending) setSkipped(true); }}>
      <DialogContent dir={language === "ar" ? "rtl" : "ltr"} onPointerDownOutside={event => event.preventDefault()}
        className="max-w-md rounded-3xl border-primary/25 p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-black">{t.title}</DialogTitle>
          <DialogDescription className="leading-6">{t.description}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-muted/60 p-1" role="group" aria-label={t.options}>
          {(["male", "female"] as const).map(style => (
            <button key={style} type="button" aria-pressed={gender === style} disabled={save.isPending}
              onClick={() => { setGender(style); setVariant(null); save.reset(); }}
              className="min-h-11 rounded-lg text-sm font-bold text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm">
              {t[style]}
            </button>
          ))}
        </div>
        <div className="grid max-h-[40dvh] grid-cols-3 gap-2 overflow-y-auto p-1 sm:grid-cols-4">
          {variants.map(({ src, variant: option }) => {
            return <button key={option} type="button" aria-label={`${t.choice} ${option}`} aria-pressed={variant === option} disabled={save.isPending}
              className={cn("relative grid min-h-[4.5rem] place-items-center rounded-xl border bg-muted/30 transition-colors hover:border-primary", variant === option ? "border-primary bg-primary/10" : "border-border")}
              onClick={() => { setVariant(option); save.reset(); }}>
              <img src={src} alt="" width={60} height={60} loading="lazy" className="size-[3.75rem] object-contain" />
              {variant === option && <Check aria-hidden="true" className="absolute end-1.5 top-1.5 size-4 rounded-full bg-primary p-0.5 text-primary-foreground" />}
            </button>;
          })}
        </div>
        {save.isError && <p role="alert" className="text-sm font-medium text-destructive">{t.error}</p>}
        <div className="flex gap-2">
          <button type="button" disabled={!variant || save.isPending} onClick={() => { if (variant) save.mutate(variant); }}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-bold text-primary-foreground disabled:opacity-50">
            {save.isPending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}{save.isPending ? t.saving : t.save}
          </button>
          <button type="button" disabled={save.isPending} onClick={() => setSkipped(true)} className="min-h-11 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-secondary">{t.later}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
