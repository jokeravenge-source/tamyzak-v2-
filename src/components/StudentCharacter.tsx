import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Check, Coffee, Heart, Loader2, Pause, Sparkles } from "lucide-react";
import { CharacterAvatar, FEMALE_VARIANTS, MALE_VARIANTS, SKIN_COLORS, getAvatarStyle, type Gender, type CharacterVariant } from "./CharacterAvatar";
import type { AppLanguage } from "./LanguageGate";
import UsageIntroGate from "./UsageIntroGate";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { STUDY_ROOM_CHEER_RECEIVED, type StudyRoomCheerEvent } from "@/hooks/useStudyRoomActivity";
import { CHARACTER_ANSWER_EVENT, useIsCharacterPracticing } from "@/hooks/useCharacterPractice";
import { COMPANION_SESSION_SAVED, useCompanionStudy, type CompanionReviewMode } from "@/lib/studyCompanion";
import { getQuickStudyChapters } from "@/lib/quickStudySources";
import { Button } from "./ui/button";
import { useStudyStatus } from "@/hooks/useStudyStatus";
import { getCharacterPenGrip, getCharacterSighPosition } from "@/lib/characterAccessoryFit";
import { PROFILE_CHARACTER_CHANGED, loadProfileCharacter, saveInitialProfileCharacter, type ProfileCharacter } from "@/lib/profileCharacter";
import { cn } from "@/lib/utils";
import { useStudentCharacterShown } from "@/lib/studentCharacterVisibility";
import "./StudentCharacter.css";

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
      studying: "",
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
      studying: "",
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

function savedSessionMessage(seconds: number, language: AppLanguage) {
  const format = (duration: number, unit: "minute" | "second") =>
    new Intl.NumberFormat(language === "ar" ? "ar-IQ" : "en", { style: "unit", unit, unitDisplay: "long" }).format(duration);
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);
  const time = [minutes && format(minutes, "minute"), remainder && format(remainder, "second")]
    .filter(Boolean).join(language === "ar" ? " و" : " and ");
  return language === "ar" ? `درست ${time} بهالجلسة. خوش شغل!` : `You studied for ${time}. Great work!`;
}

function CharacterStatus({ userId, character, language, onReview }: {
  userId: string; character: ProfileCharacter; language: AppLanguage; onReview?: (mode: CompanionReviewMode) => void;
}) {
  const [open, setOpen] = useState(true);
  const [cheer, setCheer] = useState(0);
  const [tap, setTap] = useState(0);
  const [saved, setSaved] = useState<{ seconds: number; id: number } | null>(null);
  const savedSequence = useRef(0);
  useEffect(() => {
    let timeout: number | undefined;
    const onSaved = (event: Event) => {
      const detail = (event as CustomEvent<{ userId: string; durationSeconds: number }>).detail;
      if (detail?.userId !== userId || !Number.isFinite(detail.durationSeconds) || detail.durationSeconds < 1) return;
      setSaved({ seconds: detail.durationSeconds, id: ++savedSequence.current });
      setOpen(true);
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setSaved(null), 4800);
    };
    window.addEventListener(COMPANION_SESSION_SAVED, onSaved);
    return () => {
      window.removeEventListener(COMPANION_SESSION_SAVED, onSaved);
      window.clearTimeout(timeout);
    };
  }, [userId]);
  const [answer, setAnswer] = useState<{ kind: "correct" | "incorrect"; id: number } | null>(null);
  const answerSequence = useRef(0);
  useEffect(() => {
    let timeout: number | undefined;
    const onAnswer = (event: Event) => {
      const correct = (event as CustomEvent<{ correct?: unknown }>).detail?.correct;
      if (typeof correct !== "boolean") return;
      window.clearTimeout(timeout);
      setAnswer({ kind: correct ? "correct" : "incorrect", id: ++answerSequence.current });
      setOpen(true);
      timeout = window.setTimeout(() => setAnswer(null), 2400);
    };
    window.addEventListener(CHARACTER_ANSWER_EVENT, onAnswer);
    return () => { window.clearTimeout(timeout); window.removeEventListener(CHARACTER_ANSWER_EVENT, onAnswer); };
  }, []);
  const tapSequence = useRef(0);
  const tapTimeout = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(tapTimeout.current), []);
  const onTap = () => {
    setOpen(value => !value);
    setTap(++tapSequence.current);
    window.clearTimeout(tapTimeout.current);
    tapTimeout.current = window.setTimeout(() => setTap(0), 850);
  };
  const messageId = useId();
  const studyStatus = useStudyStatus(userId);
  const practicing = useIsCharacterPracticing();
  const bored = useBoredCharacter(studyStatus === "ready" && !practicing);
  const status = practicing ? "solving" : bored ? "bored" : studyStatus;
  // A newly entered state speaks automatically, even if the previous bubble
  // was dismissed. Tapping the pet still toggles the current bubble.
  useEffect(() => { setOpen(true); }, [status]);
  // A full-size screen companion, rather than a small circular avatar badge.
  const avatarSize = 112;
  const handStyle = { "--student-character-hand": character.traits?.skin ?? SKIN_COLORS[0] } as CSSProperties;
  const t = copy[language];
  const { selection, canResume } = useCompanionStudy(onReview ? userId : null, language);
  const chapterTitle = selection ? getQuickStudyChapters(selection.subject).find(chapter => chapter.key === selection.chapter)?.[language] : null;
  const resumeReview = Boolean(canResume && chapterTitle);
  const offerReview = onReview && studyStatus === "ready" && !practicing && !saved && !answer && cheer === 0;
  const reviewPrompt = !chapterTitle ? t.fiveMinutePrompt : language === "ar"
    ? (resumeReview ? `هلا رجعت! آخر مرة كنت تراجع «${chapterTitle}». نكمّل؟` : `عندك ٥ دقايق نراجع «${chapterTitle}»؟`)
    : (resumeReview ? `Welcome back! Ready to pick up your review of ${chapterTitle}?` : `Got five minutes to review ${chapterTitle}?`);
  const speech = saved ? savedSessionMessage(saved.seconds, language) :
    answer ? t.speech[answer.kind] : cheer > 0 ? t.speech.cheer : offerReview ? reviewPrompt : t.speech[status];

  useEffect(() => {
    let reset: number | undefined;
    const onCheer = (event: Event) => {
      if ((event as StudyRoomCheerEvent).detail?.recipient !== userId) return;
      setCheer(previous => previous + 1);
      setOpen(true);
      window.clearTimeout(reset);
      reset = window.setTimeout(() => setCheer(0), CHEER_REACTION_MS);
    };
    window.addEventListener(STUDY_ROOM_CHEER_RECEIVED, onCheer);
    return () => {
      window.removeEventListener(STUDY_ROOM_CHEER_RECEIVED, onCheer);
      window.clearTimeout(reset);
    };
  }, [userId]);

  return (
    <aside data-study-status={status} data-answer-reaction={answer?.kind} data-answer-cycle={answer ? answer.id % 2 : undefined} data-session-saved={saved ? saved.id % 2 : undefined} className="student-character pointer-events-none fixed bottom-[calc(var(--nav-safe)+.5rem)] left-[max(.625rem,env(safe-area-inset-left))] z-[34] flex max-w-[75vw] items-end gap-2" dir="ltr">
      <button type="button" onClick={onTap} data-tapped={tap > 0 || undefined} aria-label={t.toggle} aria-expanded={open} aria-controls={open ? messageId : undefined}
        className="student-character__button pointer-events-auto relative grid shrink-0 place-items-center rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <span className="student-character__pet-scale">
        <span aria-hidden="true" className="student-character__reaction" data-cheering={cheer > 0 || undefined}>
          <span className="student-character__sprite">
            <CharacterAvatar gender={character.gender} traits={character.traits} size={avatarSize} reading={status === "studying"} />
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
          {status === "ready" && <span className="student-character__ready-glint" />}
        </span>
        {answer && <span key={`answer-${answer.id}`} className="student-character__answer-fx" data-kind={answer.kind} aria-hidden="true">
          <span className="student-character__answer-motion"><i/><i/><i/><i/><i/><i/></span>
          <span className="student-character__answer-badge">{answer.kind === "correct" ? <Check size={20} strokeWidth={3}/> : <Heart size={18} strokeWidth={2.5}/>}</span>
        </span>}
        {saved && <span key={`saved-${saved.id}`} className="student-character__answer-fx" data-kind="correct" aria-hidden="true">
          <span className="student-character__answer-motion"><i/><i/><i/><i/><i/><i/></span>
          <span className="student-character__answer-badge"><Sparkles size={18} strokeWidth={2.5} /></span>
        </span>}
        {tap > 0 && <span key={`tap-${tap}`} aria-hidden="true" className="student-character__tap-fx"><i/><i/><i/><Sparkles size={13} /></span>}
        {cheer > 0 && <span key={cheer} aria-hidden="true" className="student-character__cheer"><Heart fill="currentColor" className="size-2.5" /></span>}
        </span>
      </button>
      {open && <div key={saved ? `saved:${saved.id}` : answer ? `answer:${answer.id}` : offerReview ? "review" : cheer > 0 ? "cheer" : status}
        id={messageId} dir={language === "ar" ? "rtl" : "ltr"} className="student-character__message student-character__speech-bubble">
        <div role="status" aria-live="polite" aria-atomic="true">
          <span className="student-character__speech-status">{saved ? t.saved : t[status]}</span>
          {speech && <span className="student-character__speech-text">{speech}</span>}
        </div>
        {offerReview && <Button type="button" size="sm" variant="outline" className="pointer-events-auto mt-2 min-h-11 w-full rounded-lg px-2 text-xs font-bold"
          onClick={() => onReview(resumeReview ? "resume" : "five")}>
          <BookOpen aria-hidden="true" className="size-4" />
          {resumeReview ? t.continueReview : t.fiveMinuteReview}
        </Button>}
      </div>}
    </aside>
  );
}

export default function StudentCharacter({ userId, language, visible, onNeedHelp, onReview }: {
  userId: string; language: AppLanguage; visible: boolean; onNeedHelp?: () => void; onReview?: (mode: CompanionReviewMode) => void;
}) {
  const t = copy[language];
  const shown = useStudentCharacterShown(userId);
  const queryClient = useQueryClient();
  const queryKey = ["profile-character", userId];
  const profile = useQuery({ queryKey, queryFn: () => loadProfileCharacter(userId) });
  const [skipped, setSkipped] = useState(false);
  const [gender, setGender] = useState<Gender>("male");
  const [variant, setVariant] = useState<CharacterVariant | null>(null);
  const variants = gender === "male" ? MALE_VARIANTS : FEMALE_VARIANTS;
  const save = useMutation({
    mutationFn: (selected: CharacterVariant) => saveInitialProfileCharacter(userId, gender, { ...getAvatarStyle(userId, gender), variant: selected }),
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: character => queryClient.setQueryData(queryKey, character),
  });

  useEffect(() => {
    const refresh = (event: Event) => {
      if ((event as CustomEvent<string>).detail === userId) void queryClient.invalidateQueries({ queryKey: ["profile-character", userId] });
    };
    window.addEventListener(PROFILE_CHARACTER_CHANGED, refresh);
    return () => window.removeEventListener(PROFILE_CHARACTER_CHANGED, refresh);
  }, [queryClient, userId]);

  if (!visible) return null;
  if (profile.data) return <>
    {shown && <CharacterStatus userId={userId} character={profile.data} language={language} onReview={onReview} />}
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
          {variants.map((src, index) => {
            const option = (index + 1) as CharacterVariant;
            return <button key={src} type="button" aria-label={`${t.choice} ${option}`} aria-pressed={variant === option} disabled={save.isPending}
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
