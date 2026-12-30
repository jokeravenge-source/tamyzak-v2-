import { useEffect, useState, type CSSProperties } from "react";
import {
  ArrowDownRight, ArrowUpRight, BookOpenCheck, Check, ClipboardCheck, Coffee, Coins, ListPlus,
  LockKeyhole, Pause, Play, RotateCcw, SkipForward, Swords, Timer, Trash2, Trophy,
  Users, X, type LucideIcon,
} from "lucide-react";
import { CHARACTER_ANSWER_EVENT } from "@/hooks/useCharacterPractice";
import { STUDY_FEEDBACK, type Feedback, type FeedbackEvent } from "@/lib/studyFeedback";
import FeatureIcon3D from "./ui/FeatureIcon3D";
import "./StudyFeedback.css";

const styles = {
  start: [Timer, "continue", "Timer started", "بدأ المؤقّت"],
  pause: [Pause, "points", "Timer paused", "توقّف المؤقّت مؤقتاً"],
  resume: [Play, "quick-study", "Timer resumed", "رجعنا للدراسة"],
  break: [Coffee, "challenge", "Time for a break", "وقت الاستراحة"],
  back: [SkipForward, "quick-study", "Back to focus", "خلصت الاستراحة، يلا نكمّل"],
  checkIn: [Pause, "points", "Paused for check-in", "توقّف المؤقّت بانتظار تأكيدك"],
  discard: [Trash2, "more", "Session discarded", "انلغت الجلسة"],
  saved: [BookOpenCheck, "quick-study", "Study time auto-saved", "انحفظ وقتك تلقائياً"],
  correct: [Check, "quick-study", "Correct", "إجابة صحيحة"],
  incorrect: [X, "premium", "Incorrect", "إجابة غير صحيحة"],
  created: [ListPlus, "continue", "Task added", "انضافت مهمة"],
  completed: [ClipboardCheck, "quick-study", "Task complete", "كمّلت المهمة"],
  reopened: [RotateCcw, "schedule", "Task reopened", "رجعت المهمة للقائمة"],
  joined: [Users, "challenge", "Challenge joined", "انضمّيت للتحدي"],
  challenge: [Swords, "challenge", "Challenge started", "بدأ التحدي"],
  spent: [Coins, "points", "Points redeemed", "استبدلت نقاطك"],
  held: [LockKeyhole, "points", "Points reserved", "انحجزت نقاط التحدي"],
  refund: [ArrowUpRight, "quick-study", "Points returned", "رجعت نقاطك"],
  won: [Trophy, "points", "Challenge won", "فزت بالتحدي"],
  lost: [ArrowDownRight, "premium", "Challenge lost", "خسرت التحدي"],
  deduction: [ArrowDownRight, "premium", "Points deducted", "انخصمت نقاط"],
} satisfies Record<Feedback["kind"], [LucideIcon, string, string, string]>;

type Moment = { feedback: Feedback; id: number; duration: number };

// Ephemeral controls should match the current action, never a backlog of
// earlier pauses or answers. Confirmed point changes have their own queue.
export default function StudyFeedback({ userId, language }: { userId: string; language: "ar" | "en" }) {
  const [moment, setMoment] = useState<Moment | null>(null);
  const [points, setPoints] = useState<Moment | null>(null);
  useEffect(() => {
    let id = 0;
    let timer: number | undefined;
    let pointsTimer: number | undefined;
    const pending: Feedback[] = [];
    function nextPoints() {
      const feedback = pending.shift();
      if (!feedback || document.hidden) {
        pending.length = 0;
        pointsTimer = undefined;
        setPoints(null);
        return;
      }
      const duration = 2100;
      setPoints({ feedback, id: ++id, duration });
      pointsTimer = window.setTimeout(nextPoints, duration);
    }
    function display(feedback: Feedback) {
      if (document.hidden) return;
      if ("points" in feedback) {
        pending.push(feedback);
        if (pointsTimer === undefined) nextPoints();
        return;
      }
      window.clearTimeout(timer);
      const duration = feedback.kind === "correct" || feedback.kind === "incorrect" ? 960 : 1550;
      setMoment({ feedback, id: ++id, duration });
      timer = window.setTimeout(() => setMoment(null), duration);
    }
    const onFeedback = (event: Event) => {
      const detail = (event as FeedbackEvent).detail;
      if (!detail || (detail.userId && detail.userId !== userId)) return;
      if (detail.feedback && Object.prototype.hasOwnProperty.call(styles, detail.feedback.kind)) display(detail.feedback);
    };
    const onAnswer = (event: Event) => {
      const correct = (event as CustomEvent<{ correct: boolean }>).detail?.correct;
      if (typeof correct === "boolean") display({ kind: correct ? "correct" : "incorrect" });
    };
    window.addEventListener(STUDY_FEEDBACK, onFeedback);
    window.addEventListener(CHARACTER_ANSWER_EVENT, onAnswer);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(pointsTimer);
      window.removeEventListener(STUDY_FEEDBACK, onFeedback);
      window.removeEventListener(CHARACTER_ANSWER_EVENT, onAnswer);
    };
  }, [userId]);

  const ar = language === "ar";
  return (
    <div className="study-feedback" dir={ar ? "rtl" : "ltr"}>
      <div aria-live="polite" aria-atomic="true">{points && <Notice key={points.id} moment={points} ar={ar} />}</div>
      <div aria-live="polite" aria-atomic="true">{moment && <Notice key={moment.id} moment={moment} ar={ar} />}</div>
    </div>
  );
}

function Notice({ moment, ar }: { moment: Moment; ar: boolean }) {
  const { feedback, duration } = moment;
  const [Icon, tone, en, arabic] = styles[feedback.kind];
  return (
    <div className="study-feedback__card" data-home-tone={tone} data-action={feedback.kind}
      style={{ "--feedback-ms": duration + "ms" } as CSSProperties}>
      <span aria-hidden="true" className="study-feedback__icon"><FeatureIcon3D icon={Icon} /></span>
      <span>{ar ? arabic : en}</span>
      {"points" in feedback && <bdi dir="ltr">{feedback.kind === "held" ? "" :
        feedback.kind === "won" || feedback.kind === "refund" ? "+" : "−"}{feedback.points.toLocaleString("en")}</bdi>}
    </div>
  );
}
