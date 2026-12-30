import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Atom, BookOpen, ChevronLeft, ChevronRight, ExternalLink, Layers, ListChecks, Lock, Play, RotateCcw, Youtube } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import haydarDiwanImage from "@/assets/teachers/haydar-diwan-flashcards.png";
import { physicsChapters } from "@/data/flashcardChapters";
import { flashcards as flashcardsCh3 } from "@/data/flashcards";
import { flashcardsCh3Ar } from "@/data/flashcardsCh3Ar";
import { haydarChapter3Lectures } from "@/data/diwanChapter3";
import { getBuiltInPhysicsCh3 } from "@/lib/physicsChapter3Mcqs";
import { flashcardsCh4Ar } from "@/data/flashcardsCh4Ar";
import { flashcardsCh4 } from "@/data/flashcardsCh4";
import { haydarChapter4Lectures, type Lecture } from "@/data/enhancedYoutube";
import { getBuiltInPhysicsCh4 } from "@/lib/physicsChapter4Mcqs";
import { gradeBankAnswer, type BankGrade, type BankQuestion } from "@/lib/gradeBankAnswer";
import { supabase } from "@/integrations/supabase/client";

type Curriculum = "ar" | "en";
type Panel = "cards" | "mcqs" | "book";
const InteractivePhysicsBook = lazy(() => import("@/components/InteractivePhysicsBook"));
const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-bold text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50";
const chapters = [...physicsChapters, { n: 9, title: "", arTitle: "", subtitle: "", locked: true }];

const lessons = (chapter: number) => chapter === 3 ? haydarChapter3Lectures : haydarChapter4Lectures;

const cardsFor = (lecture: Lecture, curriculum: Curriculum) => {
  const questions = new Set(lecture.cardQuestions[curriculum]);
  const deck = lecture.chapter === 3 ? (curriculum === "ar" ? flashcardsCh3Ar : flashcardsCh3)
    : (curriculum === "ar" ? flashcardsCh4Ar : flashcardsCh4);
  return deck.filter(card => questions.has(card.q));
};
const mcqsFor = (lecture: Lecture, curriculum: Curriculum) => {
  const ids = new Set(lecture.mcqIds[curriculum]);
  return (lecture.chapter === 3 ? getBuiltInPhysicsCh3 : getBuiltInPhysicsCh4)(curriculum).filter(question => ids.has(question.id)) as BankQuestion[];
};

function LectureFlashcards({ lecture, curriculum, isAr }: { lecture: Lecture; curriculum: Curriculum; isAr: boolean }) {
  const actualLanguage = cardsFor(lecture, curriculum).length ? curriculum : "en";
  const cards = cardsFor(lecture, actualLanguage);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const card = cards[index];
  if (!card) return <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">{isAr ? "لا توجد بطاقات مطابقة لهذه المحاضرة حالياً." : "No matching flashcards are available yet."}</p>;
  const move = (offset: number) => { setRevealed(false); setIndex(i => Math.min(cards.length - 1, Math.max(0, i + offset))); };
  return <section className="rounded-[1.4rem] border border-border bg-card p-4 sm:p-5" aria-label={isAr ? "البطاقات التعليمية" : "Flashcards"}>
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-black">{isAr ? "البطاقات التعليمية" : "Flashcards"}</h2>
      <span className="text-sm font-bold tabular-nums text-primary" dir="ltr">{index + 1} / {cards.length}</span>
    </div>
    {actualLanguage !== curriculum && <p className="mt-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground">{isAr ? "لا توجد بطاقات عربية لهذه المحاضرة في تميّزك بعد. نعرض البطاقات الإنكليزية الأصلية المطابقة." : "No Arabic cards exist for this lecture yet. Showing the matching original English cards."}</p>}
    <button type="button" onClick={() => setRevealed(value => !value)} aria-pressed={revealed}
      className="mt-4 flex min-h-[13rem] w-full flex-col items-center justify-center gap-4 rounded-[1.4rem] border border-primary/25 bg-primary/5 p-5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      <span className="text-xs font-bold text-primary">{revealed ? (isAr ? "الجواب" : "Answer") : (isAr ? "السؤال" : "Question")}</span>
      <span dir={actualLanguage === "ar" ? "rtl" : "ltr"} className="whitespace-pre-wrap break-words text-base font-semibold leading-relaxed sm:text-lg">{revealed ? card.a : card.q}</span>
      <span className="text-xs text-muted-foreground">{revealed ? (isAr ? "اضغط للعودة للسؤال" : "Tap to see the question") : (isAr ? "اضغط لكشف الجواب" : "Tap to reveal the answer")}</span>
    </button>
    <div className="mt-3 flex justify-between gap-2">
      <button type="button" className={button} disabled={index === 0} onClick={() => move(-1)}>{isAr ? "السابق" : "Previous"}</button>
      <button type="button" className={button} disabled={index === cards.length - 1} onClick={() => move(1)}>{isAr ? "التالي" : "Next"}</button>
    </div>
  </section>;
}

function LectureMcqs({ lecture, curriculum, isAr, userId }: { lecture: Lecture; curriculum: Curriculum; isAr: boolean; userId?: string | null }) {
  const [rows, setRows] = useState<BankQuestion[]>(() => mcqsFor(lecture, curriculum));
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [grade, setGrade] = useState<BankGrade | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [right, setRight] = useState(0);
  const [finished, setFinished] = useState(false);
  const answering = useRef(false);
  useEffect(() => {
    // Read only the existing, curated question IDs; keep the canonical bundled
    // bank available offline (same UUIDs). No generated or unrelated questions.
    const controller = new AbortController();
    const fallback = mcqsFor(lecture, curriculum);
    const timer = window.setTimeout(() => { controller.abort(); setLoading(false); }, 6000);
    void (async () => {
      try {
        const { data, error } = await supabase.from("mcq_banks")
          .select("id,subject,chapter,chapter_title,question,choices,answer_index,explanation,tags,section,source")
          .eq("subject", "physics").eq("chapter", lecture.chapter ?? 4).eq("language", curriculum)
          .in("id", lecture.mcqIds[curriculum]).abortSignal(controller.signal);
        if (!controller.signal.aborted && !error && data) {
          const byId = new Map((data as BankQuestion[]).map(q => [q.id, q]));
          setRows(fallback.map(q => byId.get(q.id) ?? q));
        }
      } catch { /* bundled existing bank remains usable */ }
      finally { window.clearTimeout(timer); if (!controller.signal.aborted) setLoading(false); }
    })();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [lecture, curriculum]);
  const question = rows[index];
  const choices = Array.isArray(question?.choices) ? question.choices.map(String) : [];
  async function answer(choice: number) {
    if (!question || answering.current || grade || finished) return;
    answering.current = true; setBusy(true); setFailed(false); setPicked(choice);
    try {
      const receipt = await gradeBankAnswer(question, choice, curriculum, userId);
      setGrade(receipt);
      if (receipt.correct) setRight(n => n + 1);
    } catch { setFailed(true); setPicked(null); }
    finally { answering.current = false; setBusy(false); }
  }
  function next() {
    if (!grade) return;
    if (index === rows.length - 1) { setFinished(true); return; }
    setIndex(i => i + 1); setGrade(null); setPicked(null); setFailed(false);
  }
  function restart() {
    setIndex(0); setGrade(null); setPicked(null); setRight(0); setFinished(false); setFailed(false);
  }
  if (loading) return <p role="status" className="rounded-2xl border border-border bg-card p-4 text-sm">{isAr ? "جاري تحميل أسئلة المحاضرة…" : "Loading lecture questions…"}</p>;
  if (!question || !choices.length) return <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">{isAr ? "لا توجد أسئلة مطابقة لهذه المحاضرة حالياً." : "No matching questions are available yet."}</p>;
  return <section className="rounded-[1.4rem] border border-border bg-card p-4 sm:p-5" aria-label={isAr ? "أسئلة اختيار من متعدد" : "MCQs"}>
    {finished ? <div className="space-y-4 text-center">
      <h2 className="text-xl font-black">{isAr ? "أكملت أسئلة المحاضرة" : "Lecture practice completed"}</h2>
      <p className="text-3xl font-black text-primary" dir="ltr">{right} / {rows.length}</p>
      <button type="button" className={button} onClick={restart}><RotateCcw className="h-4 w-4" />{isAr ? "إعادة التدريب" : "Practise again"}</button>
    </div> : <>
      <div className="flex items-center justify-between gap-2"><h2 className="font-black">MCQs</h2><span dir="ltr" className="text-sm font-bold tabular-nums text-primary">{index + 1} / {rows.length}</span></div>
      <div dir={curriculum === "ar" ? "rtl" : "ltr"} className="mt-4 space-y-3">
        <p className="break-words text-base font-bold leading-relaxed">{question.question}</p>
        {choices.map((choice, i) => {
          const correct = grade?.answer_index === i;
          const wrong = grade !== null && picked === i && !correct;
          return <button type="button" key={i} disabled={busy || grade !== null}
            onClick={() => void answer(i)}
            className={`flex min-h-12 w-full items-center gap-3 rounded-xl border p-3 text-start text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${correct ? "border-emerald-600 bg-emerald-500/15" : wrong ? "border-red-500 bg-red-500/10" : "border-border bg-background hover:bg-accent"}`}>
            <bdi className="shrink-0 font-black">{String.fromCharCode(65 + i)}</bdi><span className="min-w-0 break-words">{choice}</span>
          </button>;
        })}
        {grade && <div className="rounded-xl border border-border bg-muted/50 p-3 text-sm" role="status">
          <strong className={grade.correct ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}>{grade.correct ? (isAr ? "إجابة صحيحة" : "Correct") : (isAr ? "إجابة غير صحيحة" : "Incorrect")}</strong>
          {grade.explanation && <p className="mt-1 whitespace-pre-wrap">{grade.explanation}</p>}
        </div>}
      </div>
      {failed && <p role="alert" className="mt-3 text-sm text-destructive">{isAr ? "تعذّر تسجيل الإجابة. حاول مرة أخرى." : "Could not record your answer. Try again."}</p>}
      {busy && <p role="status" className="mt-3 text-sm text-muted-foreground">{isAr ? "جاري تصحيح الإجابة…" : "Checking answer…"}</p>}
      <button type="button" className={`${button} mt-4 w-full border-primary bg-primary text-primary-foreground hover:bg-primary/90`} onClick={next} disabled={!grade}>{index === rows.length - 1 ? (isAr ? "إنهاء" : "Finish") : (isAr ? "السؤال التالي" : "Next question")}</button>
    </>}
  </section>;
}

export default function EnhancedYoutube({ language, onBack, userId }: { language: AppLanguage; onBack: () => void; userId?: string | null }) {
  const isAr = language === "ar";
  const [view, setView] = useState<"teachers" | "chapters" | "lectures" | "lecture">("teachers");
  const [chapterNumber, setChapterNumber] = useState(4);
  const videos = lessons(chapterNumber);
  const third = chapterNumber === 3;
  const lessonLabel = (n: number) => {
    if (third && n >= 24) return isAr ? `محاضرة 24 · الجزء ${n - 23}` : `Lecture 24 · Part ${n - 23}`;
    return isAr ? `محاضرة ${n}` : `Lecture ${n}`;
  };
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [curriculum, setCurriculum] = useState<Curriculum>(language);
  const Back = isAr ? ArrowRight : ArrowLeft;
  const Next = isAr ? ChevronLeft : ChevronRight;
  const title = view === "teachers" ? (isAr ? "اليوتيوب المحسّن" : "Enhanced YouTube")
    : view === "chapters" ? (isAr ? "حيدر ديوان" : "Haydar Diwan")
    : view === "lectures" && third ? (isAr ? "التيار المتناوب" : "Alternating Current")
    : view === "lectures" ? (isAr ? "الموجات الكهرومغناطيسية" : "Electromagnetic Waves")
    : third && lecture ? lessonLabel(lecture.n) : lecture?.[language] ?? "";
  const selectedCards = useMemo(() => lecture ? cardsFor(lecture, curriculum) : [], [lecture, curriculum]);
  const cardCount = lecture ? selectedCards.length || cardsFor(lecture, "en").length : 0;
  const mcqCount = lecture?.mcqIds[curriculum].length ?? 0;
  const back = () => {
    if (view === "lecture") { setPanel(null); setView("lectures"); }
    else if (view === "lectures") setView("chapters");
    else if (view === "chapters") setView("teachers");
    else onBack();
  };
  const openLecture = (item: Lecture) => {
    setLecture(item); setPanel(null); setView("lecture");
    window.scrollTo({ top: 0, behavior: "auto" });
  };
  return <main dir={isAr ? "rtl" : "ltr"} className="min-h-screen bg-background pb-28 text-foreground">
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <button type="button" className={button} onClick={back}><Back aria-hidden="true" className="h-4 w-4" />{isAr ? "رجوع" : "Back"}</button>
      <header className="mb-5 mt-5">
        {view !== "teachers" && <p className="mb-1 text-sm font-semibold text-muted-foreground">{view === "chapters" ? (isAr ? "الفيزياء · اليوتيوب المحسّن" : "Physics · Enhanced YouTube") : third ? (isAr ? "حيدر ديوان · الفصل الثالث" : "Haydar Diwan · Chapter 3") : (isAr ? "حيدر ديوان · الفصل الرابع" : "Haydar Diwan · Chapter 4")}</p>}
        <h1 className="text-2xl font-black leading-tight sm:text-3xl">{title}</h1>
      </header>
      {view === "teachers" && <>
        <h2 className="mb-3 text-sm font-bold text-muted-foreground">{isAr ? "اختر المدرس" : "Choose a teacher"}</h2>
        <button type="button" data-home-tone="continue" className="home-illustrated-card group flex w-full items-center gap-4 rounded-[1.4rem] border p-4 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" onClick={() => setView("chapters")}>
          <img src={haydarDiwanImage} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover" />
          <div className="min-w-0 flex-1"><p className="text-xl font-black">{isAr ? "الأستاذ حيدر ديوان" : "Haydar Diwan"}</p><p className="mt-1 text-sm font-semibold opacity-90">{isAr ? "الفيزياء · السادس العلمي" : "Physics · Sixth scientific"}</p></div>
          <Next className="h-5 w-5 shrink-0" />
        </button>
      </>}
      {view === "chapters" && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {chapters.map(chapter => chapter.n === 4 || chapter.n === 3 ? <button type="button" key={chapter.n} onClick={() => { setChapterNumber(chapter.n); setLecture(null); setPanel(null); setView("lectures"); }} data-home-tone="continue" className="home-illustrated-card group flex min-h-28 items-center justify-between gap-3 rounded-[1.4rem] border p-4 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <div className="min-w-0 flex-1"><p className="text-sm font-bold">{isAr ? `الفصل ${chapter.n}` : `Chapter ${chapter.n}`}</p><p className="mt-1 font-black">{isAr ? chapter.arTitle : chapter.title}</p><p className="mt-1 text-xs font-medium">{chapter.n === 3 ? (isAr ? "24 محاضرة · 25 فيديو" : "24 lectures · 25 videos") : (isAr ? "10 محاضرات" : "10 lectures")}</p></div>
          <div className="w-16 shrink-0"><FeatureIcon3D icon={Atom}/></div>
        </button> : <button type="button" key={chapter.n} disabled className="flex min-h-20 items-center gap-3 rounded-[1.4rem] border border-border bg-muted/40 p-4 text-start text-muted-foreground disabled:cursor-not-allowed">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-border font-black">{chapter.n}</span>
          <span className="min-w-0 flex-1"><span className="block font-bold">{isAr ? `الفصل ${chapter.n}` : `Chapter ${chapter.n}`}</span>{(isAr ? chapter.arTitle : chapter.title) && <span className="block text-xs">{isAr ? chapter.arTitle : chapter.title}</span>}</span>
          <span className="flex shrink-0 items-center gap-1 text-xs"><Lock className="h-4 w-4"/>{isAr ? "مقفل" : "Locked"}</span>
        </button>)}
      </div>}
      {view === "lectures" && <div className="space-y-3">
        {videos.map(item => <button key={item.videoId} type="button" onClick={() => openLecture(item)} className="group flex w-full items-center gap-3 overflow-hidden rounded-[1.4rem] border border-border bg-card p-3 text-start hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <div className="relative aspect-video w-[7.5rem] shrink-0 overflow-hidden rounded-xl bg-muted sm:w-36">
            <img loading="lazy" decoding="async" src={`https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`} alt="" className="h-full w-full object-cover" />
            <span dir="ltr" className="absolute bottom-1 end-1 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">{item.duration}</span>
          </div>
          <div className="min-w-0 flex-1"><p className="text-xs font-bold text-primary">{lessonLabel(item.n)}</p><p className="mt-1 break-words text-sm font-black sm:text-base">{item[language]}</p></div>
          <Play className="h-5 w-5 shrink-0 text-primary" />
        </button>)}
      </div>}
      {view === "lecture" && lecture && <div className="space-y-4">
        <p className="text-sm leading-relaxed text-muted-foreground">{isAr ? lecture.summaryAr : lecture.summaryEn}</p>
        <div className="mx-auto aspect-video w-full overflow-hidden rounded-[1.4rem] border border-border bg-black shadow-sm">
          <iframe key={lecture.videoId} src={`https://www.youtube-nocookie.com/embed/${lecture.videoId}?rel=0`} title={third ? lessonLabel(lecture.n) : lecture[language]} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
        </div>
        <a href={`https://www.youtube.com/watch?v=${lecture.videoId}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"><Youtube className="h-4 w-4" />{isAr ? "فتح على يوتيوب" : "Open on YouTube"}<ExternalLink className="h-3.5 w-3.5" /></a>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold">{isAr ? "لغة المنهج" : "Curriculum language"}</span>
          <div className="flex rounded-xl border border-border bg-card p-1" role="group" aria-label={isAr ? "لغة المنهج" : "Curriculum language"}>
            {(["ar", "en"] as const).map(lang => <button type="button" key={lang} onClick={() => setCurriculum(lang)} aria-pressed={curriculum === lang} className={`min-h-11 rounded-lg px-3 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${curriculum === lang ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}>{lang === "ar" ? "العربي" : "English"}</button>)}
          </div>
        </div>
        <div className={third ? "grid grid-cols-2 gap-2 sm:gap-3" : "grid grid-cols-3 gap-2 sm:gap-3"}>
          {([{ key:"cards", icon:Layers, label:"Flashcards", count:cardCount, tone:"challenge" }, { key:"mcqs", icon:ListChecks, label:"MCQs", count:mcqCount, tone:"schedule" }] as const).map(item => <button type="button" key={item.key} data-home-tone={item.tone} onClick={() => setPanel(prev => prev === item.key ? null : item.key)} aria-pressed={panel === item.key} className={`home-illustrated-card group flex min-h-32 min-w-0 flex-col items-center justify-center gap-2 rounded-[1.4rem] border px-2 py-3 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${panel === item.key ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
            <div className="w-11 sm:w-16"><FeatureIcon3D icon={item.icon}/></div><span className="break-words text-xs font-black sm:text-base">{item.label}</span><span className="text-[11px] font-semibold">{item.count} {item.key === "cards" ? (isAr ? "بطاقة" : "cards") : (isAr ? "سؤال" : "questions")}</span>
          </button>)}
          {!third && <button type="button" data-home-tone="continue" aria-pressed={panel === "book"} onClick={() => setPanel("book")} className="home-illustrated-card group flex min-h-32 min-w-0 flex-col items-center justify-center gap-2 rounded-[1.4rem] border px-2 py-3 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <div className="w-11 sm:w-16"><FeatureIcon3D icon={BookOpen}/></div><span className="break-words text-xs font-black sm:text-base">Interactive Book</span><span className="text-[11px] font-semibold">{isAr ? "29 رسماً تفاعلياً" : "29 interactive figures"}</span>
          </button>}
        </div>
        {panel === "cards" && <LectureFlashcards key={`cards-${lecture.videoId}-${curriculum}`} lecture={lecture} curriculum={curriculum} isAr={isAr}/>}
        {panel === "mcqs" && <LectureMcqs key={`mcqs-${lecture.videoId}-${curriculum}`} lecture={lecture} curriculum={curriculum} isAr={isAr} userId={userId}/>}
        {!third && panel === "book" && <Suspense fallback={<p role="status" className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">{isAr ? "جاري فتح الكتاب…" : "Opening the interactive book…"}</p>}><InteractivePhysicsBook key={lecture.videoId} language={isAr ? "ar" : "en"} lectureNumber={lecture.n} onClose={() => setPanel(null)}/></Suspense>}
        <div className="flex justify-between gap-2">
          <button type="button" className={button} disabled={lecture.n === 1} onClick={() => openLecture(videos[lecture.n - 2])}>{isAr ? "المحاضرة السابقة" : "Previous lecture"}</button>
          <button type="button" className={button} disabled={lecture.n === videos.length} onClick={() => openLecture(videos[lecture.n])}>{isAr ? "المحاضرة التالية" : "Next lecture"}</button>
        </div>
      </div>}
    </div>
  </main>;
}
