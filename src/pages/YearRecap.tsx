import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, CalendarCheck, ChevronLeft, ChevronRight, ClipboardCheck, Clock3, Layers,
  ListChecks, NotebookPen, RefreshCw, RotateCcw, Sparkles, Swords, Zap, type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import type { AppLanguage } from "@/components/LanguageGate";
import {
  accuracyPercent, recapDay, recapDuration, recapNumber, recapSlides, recapThroughDate, topSubject, useYearRecap,
  type RecapSlideKey, type YearRecap as Recap,
} from "@/lib/yearRecap";
import "@/components/home/homeCards.css";

const SUBJECTS: Record<string, [ar: string, en: string]> = {
  physics: ["الفيزياء", "Physics"], chemistry: ["الكيمياء", "Chemistry"], biology: ["الأحياء", "Biology"],
  math: ["الرياضيات", "Maths"], arabic: ["العربي", "Arabic"], english: ["الإنكليزي", "English"],
  french: ["الفرنسي", "French"], islamic: ["الإسلامية", "Islamic studies"], general: ["دراسة عامة", "General study"],
};

type Fact = { label: string; value: string };
type Slide = { tone: string; icon: LucideIcon; eyebrow: string; value: string; caption: string; facts: Fact[] };

function buildSlide(key: Exclude<RecapSlideKey, "overview">, recap: Recap, language: AppLanguage): Slide {
  const ar = language === "ar";
  const n = (value: number) => recapNumber(value, language);
  const time = (seconds: number) => recapDuration(seconds, language);
  const subject = (code: string) => SUBJECTS[code]?.[ar ? 0 : 1] ?? code;
  // Correct out of graded, with the counts beside it so the percentage is never read alone.
  const accuracy = (correct: number, graded: number) => {
    const percent = accuracyPercent(correct, graded);
    return percent === null ? "" : ar ? `${n(percent)}٪ (${n(correct)} من ${n(graded)})` : `${n(percent)}% (${n(correct)} of ${n(graded)})`;
  };
  const facts = (...rows: (Fact | false | null | undefined)[]) => rows.filter(Boolean) as Fact[];
  const fact = (show: unknown, label: string, value: string) => (show ? { label, value } : null);
  const { study, questions, flashcards, exams, compete, points, made } = recap;

  switch (key) {
    case "intro":
      return {
        tone: "recap", icon: Sparkles, eyebrow: ar ? "رحلتك مع تميّزك" : "Your Tamayzak", value: n(2026).replace(/[,٬]/g, ""),
        caption: recap.complete
          ? (ar ? "هاي سنتك كاملة ويّا تميّزك. يلا نشوف شسويت." : "Your whole year with Tamayzak. Let's see what you did.")
          : (ar ? `كلشي مسجّل بحسابك لحد ${recapThroughDate(recap, language)}. يلا نشوف شسويت.`
            : `Everything recorded on your account up to ${recapThroughDate(recap, language)}. Let's see what you did.`),
        facts: [],
      };
    case "study":
      return {
        tone: "continue", icon: Clock3, eyebrow: ar ? "وقت الدراسة" : "Study time", value: time(study.seconds),
        caption: ar ? "وقت دراسة مسجّل بمؤقّت تميّزك ورحلات الدراسة." : "Study time recorded by the Tamayzak timer and study flights.",
        facts: facts(
          fact(study.sessions, ar ? "سشنات محفوظة" : "Saved sessions", n(study.sessions)),
          fact(study.visas, ar ? "فيزا من رحلات الدراسة" : "Study-flight visas", n(study.visas)),
        ),
      };
    case "rhythm":
      return {
        tone: "quick-study", icon: CalendarCheck, eyebrow: ar ? "التزامك" : "Your rhythm", value: n(study.days),
        caption: ar ? "يوم درست بيه هالسنة." : study.days === 1 ? "day you studied this year." : "days you studied this year.",
        facts: facts(
          fact(study.longestStreak, ar ? "أطول سلسلة أيام ورا بعض" : "Longest run of days in a row", ar ? `${n(study.longestStreak)} يوم` : `${n(study.longestStreak)} days`),
          study.bestDay && { label: ar ? "أقوى يوم" : "Biggest day", value: `${recapDay(study.bestDay.date, language)} · ${time(study.bestDay.seconds)}` },
        ),
      };
    case "subject": {
      const ranked = study.subjects.filter(row => row.subject !== "general");
      const top = topSubject(recap)!;
      return {
        tone: "subjects", icon: BookOpen, eyebrow: ar ? "أكثر مادة درستها" : "Most studied subject", value: subject(top.subject),
        caption: ar ? `${time(top.seconds)} من وقتك راح إلها.` : `${time(top.seconds)} of your study time went here.`,
        facts: ranked.slice(1, 4).map(row => ({ label: subject(row.subject), value: time(row.seconds) })),
      };
    }
    case "questions": {
      const answered = questions.mcq.answered + questions.ministerial.answered;
      const correct = questions.mcq.correct + questions.ministerial.correct;
      return {
        tone: "mistakes", icon: ListChecks, eyebrow: ar ? "الأسئلة" : "Questions", value: n(answered),
        caption: ar ? "إجابة مسجّلة ببنك الأسئلة والوزاريات." : "recorded answers in the question bank and ministerial questions.",
        facts: facts(
          { label: ar ? "دقّتك" : "Accuracy", value: accuracy(correct, answered) },
          fact(questions.mcq.answered, ar ? "بنك الأسئلة" : "Question bank", n(questions.mcq.answered)),
          fact(questions.ministerial.answered, ar ? "الوزاريات" : "Ministerial questions", n(questions.ministerial.answered)),
        ),
      };
    }
    case "flashcards":
      return flashcards.cards ? {
        tone: "schedule", icon: Layers, eyebrow: ar ? "الفلاش كاردز" : "Flashcards", value: n(flashcards.cards),
        caption: ar ? "بطاقة مختلفة راجعتها وانحفظت بحسابك." : "different cards you reviewed and saved to your account.",
        facts: facts(fact(flashcards.answers, ar ? "مرات مراجعة مسجّلة" : "Recorded review answers", n(flashcards.answers))),
      } : {
        tone: "schedule", icon: Layers, eyebrow: ar ? "الفلاش كاردز" : "Flashcards", value: n(flashcards.answers),
        caption: ar ? "مرة مراجعة مسجّلة بالبطاقات." : "recorded flashcard review answers.", facts: [],
      };
    case "exams": {
      const total = exams.quizzes.count + exams.contests.count + exams.literature.count + exams.courseExams.count + exams.paperReviews;
      const line = (count: number, correct: number, graded: number) =>
        [n(count), accuracy(correct, graded)].filter(Boolean).join(" · ");
      return {
        tone: "noura-contest", icon: ClipboardCheck, eyebrow: ar ? "امتحانات ومسابقات" : "Exams and contests", value: n(total),
        caption: ar ? "امتحان ومسابقة كمّلتها." : "exams and contests you completed.",
        facts: facts(
          fact(exams.contests.count, ar ? "مسابقات المدرّسين" : "Teacher contests", line(exams.contests.count, exams.contests.correct, exams.contests.answered)),
          fact(exams.quizzes.count, ar ? "تحديات الأسئلة" : "Timed question challenges", line(exams.quizzes.count, exams.quizzes.correct, exams.quizzes.answered)),
          fact(exams.courseExams.count, ar ? "امتحانات الكورسات (الدرجات)" : "Course exams (marks)", line(exams.courseExams.count, exams.courseExams.score, exams.courseExams.outOf)),
          fact(exams.literature.count, ar ? "امتحانات الأدب" : "Literature quizzes", line(exams.literature.count, exams.literature.correct, exams.literature.answered)),
          fact(exams.paperReviews, ar ? "أوراق تصحّحت" : "Papers reviewed", n(exams.paperReviews)),
        ),
      };
    }
    case "compete": {
      const joined = ar ? "شاركت" : "Joined";
      return {
        tone: "challenge", icon: Swords, eyebrow: ar ? "تحديات ومنافسة" : "Challenges", value: n(compete.studyChallenges + compete.liveBattles + Number(compete.eidiytak) + Number(compete.league)),
        caption: ar ? "تحدي ومنافسة شاركت بيها." : "challenges and competitions you took part in.",
        facts: facts(
          fact(compete.studyChallenges, ar ? "تحديات دراسة انضمّيت إلها" : "Study challenges joined", n(compete.studyChallenges)),
          fact(compete.wagerWins, ar ? "فوز بتحدي كل شي أو لا شي" : "All-or-nothing wins", n(compete.wagerWins)),
          fact(compete.liveBattles, ar ? "معارك مباشرة جمعت بيها نقاط" : "Live battles you scored in", n(compete.liveBattles)),
          fact(compete.eidiytak, ar ? "مسابقة عيديتك" : "Eidiytak contest", joined),
          fact(compete.league, ar ? "دوري المتميزين" : "Excellence League", joined),
        ),
      };
    }
    case "points":
      return {
        tone: "points", icon: Zap, eyebrow: ar ? "النقاط" : "Points", value: n(points.earned),
        caption: ar ? "نقطة كسبتها هالسنة." : "points earned this year.",
        facts: facts(
          fact(points.loginDays, ar ? "أيام أخذت بيها نقاط الحضور" : "Days you collected the daily bonus", n(points.loginDays)),
          fact(points.streakRewards, ar ? "مكافآت سلسلة أيام" : "Streak rewards", n(points.streakRewards)),
        ),
      };
    case "made":
      return {
        tone: "malazam", icon: NotebookPen, eyebrow: ar ? "شغلك" : "Your work",
        value: n(made.notes + made.whiteboards + made.summaries + made.malazam + made.podcasts),
        caption: ar ? "شي سوّيته أو حفظته هالسنة." : "things you made or saved this year.",
        facts: facts(
          fact(made.notes, ar ? "صفحات ملاحظات محفوظة" : "Saved note pages", n(made.notes)),
          fact(made.whiteboards, ar ? "لوحات محفوظة" : "Saved whiteboards", n(made.whiteboards)),
          fact(made.summaries, ar ? "ملخصات شاركتها" : "Summaries you shared", n(made.summaries)),
          fact(made.malazam, ar ? "مرات تنزيل ملازم" : "Booklet downloads", n(made.malazam)),
          fact(made.podcasts, ar ? "بودكاست كمّلته" : "Podcast lessons completed", n(made.podcasts)),
        ),
      };
  }
}

function SlideCard({ slide }: { slide: Slide }) {
  return (
    <div data-home-tone={slide.tone}
      className="home-illustrated-card flex min-h-[27rem] flex-col justify-between gap-6 rounded-[1.75rem] border p-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300 sm:min-h-[30rem] sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <h2 className="text-base font-extrabold sm:text-lg">{slide.eyebrow}</h2>
        <span className="w-16 shrink-0 sm:w-20"><FeatureIcon3D icon={slide.icon} /></span>
      </div>
      <div className="min-w-0">
        <p dir="auto" className="break-words text-start text-[clamp(2.5rem,13vw,4.5rem)] font-black leading-none tracking-tight">{slide.value}</p>
        <p className="mt-3 text-base font-bold leading-relaxed sm:text-lg">{slide.caption}</p>
      </div>
      {slide.facts.length > 0 ? (
        <dl className="grid gap-2">
          {slide.facts.map(row => (
            <div key={row.label} className="home-card-inset flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm">
              <dt className="min-w-0 font-semibold">{row.label}</dt>
              <dd dir="auto" className="shrink-0 font-black">{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : <span aria-hidden="true" />}
    </div>
  );
}

function Overview({ slides, recap, language }: { slides: Slide[]; recap: Recap; language: AppLanguage }) {
  const ar = language === "ar";
  return (
    <div className="rounded-[1.75rem] border border-border bg-card p-4 text-card-foreground motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300 sm:p-6">
      <h2 className="text-xl font-black sm:text-2xl">{ar ? "سنتك بنظرة وحدة" : "Your year at a glance"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {recap.complete ? (ar ? "سنة 2026 كاملة" : "All of 2026")
          : (ar ? `من 1 كانون الثاني لحد ${recapThroughDate(recap, language)}` : `1 January to ${recapThroughDate(recap, language)}`)}
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {slides.map(slide => (
          <li key={slide.eyebrow} data-home-tone={slide.tone} className="home-surface-card flex min-h-24 flex-col justify-between gap-2 rounded-2xl border p-3">
            <span className="flex items-center gap-1.5 text-xs font-bold"><slide.icon aria-hidden="true" className="size-4 shrink-0" />{slide.eyebrow}</span>
            <span dir="auto" className="break-words text-start text-xl font-black leading-tight sm:text-2xl">{slide.value}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        {ar ? "نعرض بس الأشياء المسجّلة بحسابك. بعض الأنشطة بدا تسجيلها خلال السنة، فالأقسام اللي ماكو إلها سجل ما تظهر."
          : "Only activity recorded on your account is shown. Some activities started being recorded during the year, so sections without records are left out."}
      </p>
    </div>
  );
}

export default function YearRecap({ language, userId, onBack, onStudy }: {
  language: AppLanguage;
  userId: string | null;
  onBack: () => void;
  onStudy: () => void;
}) {
  const ar = language === "ar";
  const query = useYearRecap(userId);
  const [index, setIndex] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const Back = ar ? ArrowRight : ArrowLeft;
  const Previous = ar ? ChevronRight : ChevronLeft;
  const Next = ar ? ChevronLeft : ChevronRight;

  const keys = query.data ? recapSlides(query.data) : [];
  const count = keys.length;
  const go = useCallback((step: number) => setIndex(current => Math.min(Math.max(current + step, 0), Math.max(count - 1, 0))), [count]);

  useEffect(() => {
    if (count < 2) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      // Arrow keys follow reading direction: in Arabic the next slide is to the left.
      if (event.key === "ArrowRight") go(ar ? -1 : 1);
      else if (event.key === "ArrowLeft") go(ar ? 1 : -1);
      else if (event.key === "Home") setIndex(0);
      else if (event.key === "End") setIndex(count - 1);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ar, count, go]);

  const shell = (children: React.ReactNode) => (
    <section className="mx-auto max-w-xl space-y-4 px-4 pb-28 pt-4" dir={ar ? "rtl" : "ltr"} aria-label={ar ? "رحلتك مع تميّزك 2026" : "Your Tamayzak 2026"}>
      <Button variant="ghost" className="min-h-11" onClick={onBack}><Back aria-hidden="true" className="size-4" />{ar ? "رجوع" : "Back"}</Button>
      {children}
    </section>
  );

  if (!userId) return shell(<p className="rounded-2xl border border-border bg-card p-4">{ar ? "سجّل دخولك حتى تشوف رحلتك." : "Sign in to see your year."}</p>);

  if (query.isError) return shell(
    <div className="rounded-2xl border border-border bg-card p-5 text-card-foreground" role="alert">
      <p className="font-bold">{ar ? "ما كدرنا نحمّل رحلتك هسه." : "We couldn't load your year right now."}</p>
      <p className="mt-1 text-sm text-muted-foreground">{ar ? "تأكد من النت وجرّب مرة ثانية." : "Check your connection and try again."}</p>
      <Button variant="outline" className="mt-3 min-h-11" disabled={query.isFetching} onClick={() => void query.refetch()}>
        <RefreshCw aria-hidden="true" className={`size-4 ${query.isFetching ? "motion-safe:animate-spin" : ""}`} />{ar ? "إعادة المحاولة" : "Try again"}
      </Button>
    </div>,
  );

  if (!query.data) return shell(
    <div role="status" className="space-y-3">
      <span className="sr-only">{ar ? "جاري تحميل رحلتك…" : "Loading your year…"}</span>
      <div className="h-1.5 rounded-full bg-muted" />
      <div className="grid min-h-[27rem] place-items-center rounded-[1.75rem] border border-border bg-card motion-safe:animate-pulse">
        <div className="size-10 rounded-full border-2 border-primary/30 border-t-primary motion-safe:animate-spin" />
      </div>
    </div>,
  );

  const recap = query.data;
  if (!count) return shell(
    <div data-home-tone="recap" className="home-illustrated-card flex flex-col items-center gap-4 rounded-[1.75rem] border p-6 text-center">
      <span className="w-20"><FeatureIcon3D icon={Sparkles} /></span>
      <h2 className="text-xl font-black">{ar ? "بعد ماكو نشاط مسجّل بـ2026" : "No recorded activity in 2026 yet"}</h2>
      <p className="home-card-muted text-sm leading-relaxed">
        {ar ? `ما لكينا دراسة أو أسئلة محفوظة بحسابك لحد ${recapThroughDate(recap, language)}. ابدأ سشن وتبدي رحلتك تنكتب.`
          : `We found no saved study or questions on your account up to ${recapThroughDate(recap, language)}. Start a session and your year begins here.`}
      </p>
      <button type="button" onClick={onStudy} className="home-card-action inline-flex min-h-11 items-center gap-2 rounded-xl border px-5 text-sm font-black">
        <Clock3 aria-hidden="true" className="size-4" />{ar ? "ابدأ سشن" : "Start a session"}
      </button>
    </div>,
  );

  const position = Math.min(index, count - 1);
  const current = keys[position];
  const built = keys.filter((key): key is Exclude<RecapSlideKey, "overview"> => key !== "overview").map(key => buildSlide(key, recap, language));
  const slide = current === "overview" ? null : built[position];
  const last = position === count - 1;
  const progressLabel = ar ? `الشريحة ${recapNumber(position + 1, language)} من ${recapNumber(count, language)}` : `Slide ${position + 1} of ${count}`;

  return shell(
    <>
      <div role="progressbar" aria-label={progressLabel} aria-valuemin={1} aria-valuemax={count} aria-valuenow={position + 1} className="flex gap-1">
        {keys.map((key, step) => (
          <span key={key} className={`h-1.5 flex-1 rounded-full motion-safe:transition-colors ${step <= position ? "bg-primary" : "bg-muted"}`} />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">{progressLabel}</p>
      <div key={current}
        onTouchStart={event => { const touch = event.touches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY }; }}
        onTouchEnd={event => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start) return;
          const dx = event.changedTouches[0].clientX - start.x;
          const dy = event.changedTouches[0].clientY - start.y;
          // Ignore taps and vertical scrolling; a swipe towards the reading start goes forward.
          if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          go((dx < 0 ? 1 : -1) * (ar ? -1 : 1));
        }}>
        {slide ? <SlideCard slide={slide} /> : <Overview slides={built.slice(1)} recap={recap} language={language} />}
      </div>
      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" className="min-h-11" disabled={position === 0} onClick={() => go(-1)}>
          <Previous aria-hidden="true" className="size-4" />{ar ? "السابق" : "Previous"}
        </Button>
        {last ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" className="min-h-11" onClick={() => setIndex(0)}><RotateCcw aria-hidden="true" className="size-4" />{ar ? "من البداية" : "Start over"}</Button>
            <Button className="min-h-11" onClick={onBack}>{ar ? "رجوع للرئيسية" : "Back to Home"}</Button>
          </div>
        ) : (
          <Button className="min-h-11" onClick={() => go(1)}>{ar ? "التالي" : "Next"}<Next aria-hidden="true" className="size-4" /></Button>
        )}
      </div>
    </>,
  );
}
