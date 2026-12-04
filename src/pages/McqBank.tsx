import { useCallback, useEffect, useMemo, useState } from "react";
import CompanionReviewCard from "@/components/CompanionReviewCard";
import { getQuickStudySelectionForChapter } from "@/lib/quickStudySources";
import { rememberStudyChapter } from "@/lib/studyCompanion";
import { notifyCharacterAnswer, useCharacterPractice } from "@/hooks/useCharacterPractice";
import confetti from "canvas-confetti";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  BookOpenText,
  CalendarClock,
  Check,
  Dna,
  FlaskConical,
  Frown,
  HelpCircle,
  Languages,
  Layers3,
  Loader2,
  Lock,
  Microscope,
  MoonStar,
  RotateCcw,
  Sigma,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { AppLanguage } from "@/components/LanguageGate";
import { Button } from "@/components/ui/button";
import { awardPoints, showAward } from "@/lib/points";
import { recordMistake } from "@/lib/mistakes";
import { categoryLabel, loadTopicPractice, recordTopicPractice, type PracticeAttempt } from "@/lib/topicMastery";
import { buildTopicQuiz, TOPIC_PRACTICE_TARGET_KEY, topicBaseline, type TopicPracticeTarget } from "@/lib/topicPracticeQuiz";
import { getBuiltInPhysicsCh2 } from "@/lib/physicsChapter2Mcqs";
import { getBuiltInPhysicsCh3 } from "@/lib/physicsChapter3Mcqs";
import { getBuiltInPhysicsCh4 } from "@/lib/physicsChapter4Mcqs";
import { getBuiltInPhysicsCh5 } from "@/lib/physicsChapter5Mcqs";
import { getBuiltInPhysicsCh6 } from "@/lib/physicsChapter6Mcqs";
import { getBuiltInPhysicsCh7 } from "@/lib/physicsChapter7Mcqs";
import { getBuiltInBiologyChapter2 } from "@/lib/biologyChapter2Mcqs";
import { getBuiltInEnglishLiteratureSection1 } from "@/lib/englishLiteratureSection1Mcqs";
import { getBuiltInEnglishLiteratureSection2 } from "@/lib/englishLiteratureSection2Mcqs";
import { getBuiltInEnglishLiteratureSection3 } from "@/lib/englishLiteratureSection3Mcqs";
import { isExamRelevantQuestion } from "@/lib/examRelevantMcq";
import { getMcqChapterGroups, resolveMcqChapter } from "@/lib/mcqChapters";
import { getFahrastTopicGroups, type FahrastTopicGroup } from "@/lib/mcqFahrastTopics";
import { chooseStarterQuestions, parseStudyStart, STUDY_START_KEY } from "@/lib/studyStart";
import { DAILY_MCQ_TARGET_KEY, dailyRotate, todayKey, type WeeklyLearningProfile } from "@/lib/weeklyLearning";

type Row = {
  id: string;
  subject: string;
  chapter: number;
  chapter_title: string | null;
  question: string;
  choices: unknown;
  answer_index: number;
  explanation: string | null;
  tags?: string[];
  section?: string | null;
  source?: string | null;
};

const ALL_CHAPTER_QUESTIONS = "all";
const BANK_COLUMNS = "id, subject, chapter, chapter_title, question, choices, answer_index, explanation, tags, section, source";

const SUBJECT_LABELS: Record<string, { ar: string; en: string }> = {
  physics: { ar: "الفيزياء", en: "Physics" },
  chemistry: { ar: "الكيمياء", en: "Chemistry" },
  biology: { ar: "الأحياء", en: "Biology" },
  english: { ar: "الإنجليزية", en: "English" },
  english_literature: { ar: "الأدب الإنكليزي", en: "English Literature" },
  french: { ar: "الفرنسية", en: "French" },
  arabic: { ar: "العربية", en: "Arabic" },
  islamic: { ar: "التربية الإسلامية", en: "Islamic" },
  math: { ar: "الرياضيات", en: "Math" },
};

const SUBJECT_ICONS: Record<string, React.ComponentType<React.ComponentProps<typeof Atom>>> = {
  physics: Atom,
  chemistry: FlaskConical,
  biology: Dna,
  english: Languages,
  english_literature: BookOpenText,
  french: Languages,
  arabic: BookOpenText,
  islamic: MoonStar,
  math: Sigma,
};

const SUBJECT_STYLES: Record<string, { card: string; icon: string; iconRing: string; glow: string }> = {
  physics: { card: "border-sky-500/25 bg-sky-500/10 hover:border-sky-400/60", icon: "bg-sky-500 text-white shadow-sky-500/30", iconRing: "border-sky-400/35 bg-sky-400/10", glow: "bg-sky-500/20" },
  chemistry: { card: "border-orange-500/25 bg-orange-500/10 hover:border-orange-400/60", icon: "bg-orange-500 text-white shadow-orange-500/30", iconRing: "border-orange-400/35 bg-orange-400/10", glow: "bg-orange-500/20" },
  biology: { card: "border-lime-500/25 bg-lime-500/10 hover:border-lime-400/60", icon: "bg-lime-600 text-white shadow-lime-500/30", iconRing: "border-lime-400/35 bg-lime-400/10", glow: "bg-lime-500/20" },
  english: { card: "border-blue-500/25 bg-blue-500/10 hover:border-blue-400/60", icon: "bg-blue-500 text-white shadow-blue-500/30", iconRing: "border-blue-400/35 bg-blue-400/10", glow: "bg-blue-500/20" },
  english_literature: { card: "border-cyan-500/25 bg-cyan-500/10 hover:border-cyan-400/60", icon: "bg-cyan-600 text-white shadow-cyan-500/30", iconRing: "border-cyan-400/35 bg-cyan-400/10", glow: "bg-cyan-500/20" },
  french: { card: "border-violet-500/25 bg-violet-500/10 hover:border-violet-400/60", icon: "bg-violet-500 text-white shadow-violet-500/30", iconRing: "border-violet-400/35 bg-violet-400/10", glow: "bg-violet-500/20" },
  arabic: { card: "border-rose-500/25 bg-rose-500/10 hover:border-rose-400/60", icon: "bg-rose-500 text-white shadow-rose-500/30", iconRing: "border-rose-400/35 bg-rose-400/10", glow: "bg-rose-500/20" },
  islamic: { card: "border-emerald-500/25 bg-emerald-500/10 hover:border-emerald-400/60", icon: "bg-emerald-500 text-white shadow-emerald-500/30", iconRing: "border-emerald-400/35 bg-emerald-400/10", glow: "bg-emerald-500/20" },
  math: { card: "border-indigo-500/25 bg-indigo-500/10 hover:border-indigo-400/60", icon: "bg-indigo-500 text-white shadow-indigo-500/30", iconRing: "border-indigo-400/35 bg-indigo-400/10", glow: "bg-indigo-500/20" },
};

const subjectLabel = (s: string, isAr: boolean) => {
  const m = SUBJECT_LABELS[s?.toLowerCase?.() ?? ""];
  return m ? (isAr ? m.ar : m.en) : s;
};

function celebrate() {
  confetti({ particleCount: 90, spread: 80, startVelocity: 45, origin: { y: 0.4 } });
  setTimeout(() => confetti({ particleCount: 60, spread: 110, origin: { y: 0.5 } }), 220);
}

export default function McqBank({ language, onBack, userId }: { language: AppLanguage; onBack: () => void; userId?: string | null }) {
  const isAr = language === "ar";
  const lang = isAr ? "ar" : "en";
  const Back = isAr ? ArrowRight : ArrowLeft;

  const [starter] = useState(() => {
    try { return parseStudyStart(sessionStorage.getItem(STUDY_START_KEY)); } catch { return null; }
  });
  const startSubject = starter?.subject ?? null;
  const [useGeneralStarter, setUseGeneralStarter] = useState(false);
  const [starterReadFailed, setStarterReadFailed] = useState(false);
  useEffect(() => { if (startSubject) sessionStorage.removeItem(STUDY_START_KEY); }, [startSubject]);

  const [topicTarget] = useState<TopicPracticeTarget | null>(() => {
    if (starter) return null;
    try {
      const raw = sessionStorage.getItem(TOPIC_PRACTICE_TARGET_KEY);
      sessionStorage.removeItem(TOPIC_PRACTICE_TARGET_KEY);
      const value = raw ? JSON.parse(raw) as TopicPracticeTarget : null;
      return value && typeof value.subject === "string" && Number.isInteger(value.chapter) && value.chapter > 0
        && typeof value.categoryKey === "string" && value.categoryKey.startsWith(`${value.subject}:${value.chapter}:`) ? value : null;
    } catch { return null; }
  });

  const [personalizedTarget] = useState<WeeklyLearningProfile | null>(() => {
    if (starter) return null;
    try {
      const parsed = JSON.parse(sessionStorage.getItem(DAILY_MCQ_TARGET_KEY) || "null") as WeeklyLearningProfile | null;
      sessionStorage.removeItem(DAILY_MCQ_TARGET_KEY);
      return parsed;
    } catch { return null; }
  });
  const [rows, setRows] = useState<Row[]>([]);
  const [topicAttempts, setTopicAttempts] = useState<PracticeAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [focusedSubject] = useState<string | null>(() => {
    const focused = sessionStorage.getItem("mcq_subject_focus_v1");
    return focused && SUBJECT_LABELS[focused] ? focused : null;
  });
  useEffect(() => { sessionStorage.removeItem("mcq_subject_focus_v1"); }, []);
  const [subject, setSubject] = useState<string | null>(startSubject ?? topicTarget?.subject ?? personalizedTarget?.subject ?? focusedSubject);
  const [chapter, setChapter] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [answerIndex, setAnswerIndex] = useState<number | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [delta, setDelta] = useState(0);
  const [score, setScore] = useState({ right: 0, wrong: 0 });
  const [missedQuestions, setMissedQuestions] = useState<string[]>([]);
  const [dueQuestionIds, setDueQuestionIds] = useState<string[]>([]);
  const [reviewing, setReviewing] = useState(false);

  useEffect(() => {
    let current = true;
    (async () => {
      setLoading(true);
      setStarterReadFailed(false);
      const focus = startSubject ?? topicTarget?.subject ?? focusedSubject;
      const [{ data }, dueResult, priorAttempts, focusedRows] = await Promise.all([
        supabase
          .from("mcq_banks")
          .select(BANK_COLUMNS)
          .eq("language", lang)
          .order("subject", { ascending: true })
          .order("chapter", { ascending: true })
          .order("sort_order", { ascending: true })
          .limit(2000),
        supabase.rpc("get_due_mcq_bank_reviews"),
        loadTopicPractice(),
        focus ? supabase.from("mcq_banks")
          .select(BANK_COLUMNS)
          .eq("language", lang).eq("subject", focus)
          .order("sort_order", { ascending: true }).limit(2000) : Promise.resolve({ data: [] as Row[], error: null }),
      ]);
      const databaseRows = [...new Map([...(data ?? []), ...(focusedRows.data ?? [])].map((row) => [row.id, row as Row])).values()]
        .filter((row) => isExamRelevantQuestion(row.question));
      const rowKey = (row: Pick<Row, "subject" | "chapter" | "question">) =>
        `${row.subject}\u0000${row.chapter}\u0000${row.question.trim()}`;
      const existingQuestions = new Set(databaseRows.map(rowKey));
      const physicsFallback = [...getBuiltInPhysicsCh2(lang), ...getBuiltInPhysicsCh3(lang), ...getBuiltInPhysicsCh4(lang), ...getBuiltInPhysicsCh5(lang), ...getBuiltInPhysicsCh6(lang), ...getBuiltInPhysicsCh7(lang)].filter(
        (row) => !existingQuestions.has(rowKey(row)),
      );
      const biologyChapterTwoFallback = getBuiltInBiologyChapter2(lang).filter(
        (row) => !existingQuestions.has(rowKey(row)),
      );
      const literatureFallback = getBuiltInEnglishLiteratureSection1(lang).filter(
        (row) => !existingQuestions.has(rowKey(row)),
      );
      const literatureSectionTwoFallback = getBuiltInEnglishLiteratureSection2(lang).filter(
        (row) => !existingQuestions.has(rowKey(row)),
      );
      const literatureSectionThreeFallback = getBuiltInEnglishLiteratureSection3(lang).filter(
        (row) => !existingQuestions.has(rowKey(row)),
      );
      if (!current) return;
      if (startSubject && focusedRows.error) setStarterReadFailed(true);
      setRows([...databaseRows, ...physicsFallback, ...biologyChapterTwoFallback, ...literatureFallback, ...literatureSectionTwoFallback, ...literatureSectionThreeFallback]);
      setTopicAttempts(priorAttempts);
      setDueQuestionIds(((dueResult.data ?? []) as { question_id: string }[]).map((r) => r.question_id));
      setLoading(false);
    })().catch(() => { if (current) { setStarterReadFailed(Boolean(startSubject)); setLoading(false); } });
    return () => { current = false; };
  }, [lang, topicTarget, startSubject, focusedSubject]);

  const subjects = useMemo(() => {
    const map = new Map<string, number>();
    rows.forEach((r) => map.set(r.subject, (map.get(r.subject) ?? 0) + 1));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);

  const chapters = useMemo(() => {
    return subject ? getMcqChapterGroups(subject, rows, lang) : [];
  }, [rows, subject, lang]);
  const selectedChapter = chapters.find(item => item.key === chapter);
  const chapterRows = useMemo(() => {
    const ids = new Set(selectedChapter?.questionIds ?? []);
    return rows.filter(row => ids.has(row.id));
  }, [selectedChapter, rows]);
  const isDailyPractice = personalizedTarget?.subject === subject && personalizedTarget?.chapterNumber === selectedChapter?.chapter;
  const topicGroups = useMemo(() => (
    subject && selectedChapter && !starter && !topicTarget && !isDailyPractice && !reviewing
      ? getFahrastTopicGroups(subject, selectedChapter, chapterRows, lang) : []
  ), [subject, selectedChapter, chapterRows, lang, starter, topicTarget, isDailyPractice, reviewing]);
  const selectedTopic = topicGroups.find(item => item.key === topic);

  const dueRows = useMemo(
    () => rows.filter((r) => dueQuestionIds.includes(r.id)),
    [rows, dueQuestionIds],
  );
  const quiz = useMemo(
    () => {
      if (starter) return chooseStarterQuestions(rows, useGeneralStarter ? { ...starter, topicKeys: [] } : starter, lang);
      if (reviewing) return dueRows;
      if (topicTarget) return buildTopicQuiz(chapterRows, topicAttempts, topicTarget);
      if (personalizedTarget && isDailyPractice) {
        const terms = `${personalizedTarget.topicEn} ${personalizedTarget.topicAr}`.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((term) => term.length > 3);
        const related = chapterRows.filter((row) => {
          const haystack = `${row.question} ${(row.tags ?? []).join(" ")}`.toLocaleLowerCase();
          return terms.some((term) => haystack.includes(term));
        });
        return dailyRotate(related.length >= 3 ? related : chapterRows, 10, `${todayKey()}:${personalizedTarget.topicKey}`);
      }
      if (selectedTopic) {
        const ids = new Set(selectedTopic.questionIds);
        return chapterRows.filter(row => ids.has(row.id));
      }
      return chapterRows;
    },
    [starter, rows, useGeneralStarter, lang, chapterRows, reviewing, dueRows, personalizedTarget, isDailyPractice, topicTarget, topicAttempts, selectedTopic],
  );

  useEffect(() => {
    if (starter) return;
    if (topicTarget && !chapter && chapters.length) {
      const match = chapters.find((item) => item.chapter === topicTarget.chapter);
      if (match) setChapter(match.key);
      return;
    }
    if (!personalizedTarget || chapter || !chapters.length) return;
    const match = chapters.find((item) => item.chapter === personalizedTarget.chapterNumber && item.count > 0);
    if (match) setChapter(match.key);
  }, [starter, personalizedTarget, chapters, chapter, topicTarget]);
  const baseline = topicTarget ? topicBaseline(topicAttempts, topicTarget) : null;
  const current = quiz[index];
  const showTopicPicker = topicGroups.length > 0 && topic === null && selectedChapter && subject;
  const finished = index >= quiz.length - 1 && picked !== null;
  const isViewingQuestion = !loading && !showTopicPicker && Boolean(current) && (Boolean(starter) || reviewing || chapter !== null);
  useCharacterPractice(isViewingQuestion && (!finished || submitting));
  const reviewSubject = current?.subject;
  const reviewChapter = current?.chapter;
  const reviewTitle = current?.chapter_title;
  const reviewSelection = useMemo(() => {
    if (!reviewSubject || reviewChapter === undefined) return null;
    const chapterNumber = resolveMcqChapter({ id: "", subject: reviewSubject, chapter: reviewChapter, chapter_title: reviewTitle ?? null })?.n;
    // Some banks use an older number for a different chapter. Prefer a known title.
    const fallback = reviewSubject === "arabic" || reviewSubject === "islamic" ? "" : reviewChapter;
    return getQuickStudySelectionForChapter(reviewSubject, chapterNumber ?? fallback, reviewTitle);
  }, [reviewSubject, reviewChapter, reviewTitle]);
  useEffect(() => {
    if (userId && isViewingQuestion && reviewSelection) rememberStudyChapter(userId, reviewSelection);
  }, [userId, isViewingQuestion, reviewSelection]);
  const choices = useMemo(
    () => (Array.isArray(current?.choices) ? (current!.choices as unknown[]).map(String) : []),
    [current],
  );

  const resetQ = () => { setPicked(null); setAnswerIndex(null); setExplanation(null); setDelta(0); };

  const submit = useCallback(async (choice: number) => {
    if (!current || picked !== null || submitting) return;
    setSubmitting(true);
    setPicked(choice);
    const { data, error } = await supabase.rpc("answer_mcq_bank", {
      _question_id: current.id,
      _choice_index: choice,
    });
    setSubmitting(false);
    const res = (data ?? null) as null | {
      correct: boolean; answer_index: number; explanation: string | null; points: number;
    };
    const saveMistake = (correctIdx: number) => {
      void recordMistake({
        source: "mcq_bank",
        refId: current.id,
        question: current.question,
        subject: current.subject,
        chapter: resolveMcqChapter(current)?.n.toString() ?? null,
        language: lang,
        choices,
        correctAnswer: choices[correctIdx],
        userAnswer: choices[choice],
        explanation: current.explanation,
      });
    };
    const trackPractice = (correct: boolean) => {
      notifyCharacterAnswer(correct);
      const chapterNumber = resolveMcqChapter(current)?.n ?? current.chapter;
      void recordTopicPractice({
        subject: current.subject,
        chapter: chapterNumber,
        question: current.question,
        context: (current.tags ?? []).join(" "),
        source: "mcq_bank",
        correct,
      });
    };
    if (error || !res) {
      // fall back to local check so the user still gets feedback
      const ok = choice === current.answer_index;
      trackPractice(ok);
      setAnswerIndex(current.answer_index);
      setExplanation(current.explanation);
      setScore((s) => ({ right: s.right + (ok ? 1 : 0), wrong: s.wrong + (ok ? 0 : 1) }));
      if (!ok) setMissedQuestions((old) => [...old, current.question]);
      if (ok) {
        celebrate();
        if (current.id.startsWith("builtin-")) {
          // Drop the language segment so the same question can't pay twice.
          const refId = `mcq-bank:${current.id.replace(/-(?:en|ar)-/g, "-")}`;
          const awarded = await awardPoints("mcq", refId);
          setDelta(awarded);
        }
      } else {
        saveMistake(current.answer_index);
      }
      return;
    }
    setAnswerIndex(res.answer_index);
    trackPractice(res.correct);
    setExplanation(res.explanation ?? current.explanation);
    setDelta(res.points);
    setScore((s) => ({ right: s.right + (res.correct ? 1 : 0), wrong: s.wrong + (res.correct ? 0 : 1) }));
    if (!res.correct) setMissedQuestions((old) => [...old, current.question]);
    if (res.correct) {
      celebrate();
      if (res.points > 0) showAward("mcq", res.points);
    } else {
      saveMistake(res.answer_index);
      if (navigator.vibrate) navigator.vibrate([40, 60, 40]);
    }
  }, [current, picked, submitting, choices, lang]);

  const next = () => { resetQ(); setIndex((i) => Math.min(i + 1, quiz.length - 1)); };
  const restart = () => { resetQ(); setIndex(0); setScore({ right: 0, wrong: 0 }); setMissedQuestions([]); };
  const leaveQuiz = () => {
    if (starter || topicTarget) { onBack(); return; }
    if (reviewing) setReviewing(false);
    else if (topicGroups.length) setTopic(null);
    else setChapter(null);
    restart();
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const header = (title: string, back: () => void) => (
    <div className="mb-6 flex items-center gap-3">
      <Button variant="outline" size="icon" onClick={back} aria-label={isAr ? "رجوع" : "Back"} className="h-10 w-10 rounded-xl border-border/70 bg-card/70 shadow-sm">
        <Back className="w-5 h-5" />
      </Button>
      <h1 className="truncate text-xl font-black md:text-2xl">{title}</h1>
    </div>
  );

  if (loading) {
    return (
      <main className="min-h-screen grid place-items-center" dir={isAr ? "rtl" : "ltr"}>
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </main>
    );
  }

  const requestedStarterTopics = Boolean(starter?.topicKeys.length && !useGeneralStarter);
  const starterTitle = isAr ? "تدريب البداية" : "Starter practice";
  if (starter && quiz.length === 0) {
    return <main className="min-h-screen px-4 py-8" dir={isAr ? "rtl" : "ltr"}>
      <div className="mx-auto max-w-2xl">
        {header(starterTitle, onBack)}
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm text-muted-foreground">{starterReadFailed
            ? (isAr ? "ما گدرنا نحمّل الأسئلة هسه. ارجع وجرّب مرة ثانية." : "Could not load questions. Go back and try again.")
            : requestedStarterTopics
              ? (isAr ? "ما لكينا أسئلة متاحة تطابق المواضيع اللي اخترتها. اختياراتك ما راح تتغيّر إذا بديت تدريب عام بالمادة." : "No available questions match these topics. General practice won't change your saved topics.")
            : (isAr ? "ماكو أسئلة متاحة لهالمادة حالياً. تگدر ترجع لأدوات المادة." : "No questions are available for this subject right now. You can return to its other tools.")}</p>
          {requestedStarterTopics && !starterReadFailed && <Button className="mt-4" onClick={() => setUseGeneralStarter(true)}>{isAr ? "ابدأ تدريب عام بالمادة" : "Start general subject practice"}</Button>}
        </div>
      </div>
    </main>;
  }

  if (topicTarget && (subject === "arabic" || !chapters.some((item) => item.chapter === topicTarget.chapter) || chapter !== null && quiz.length === 0)) {
    return <main className="min-h-screen px-4 py-8" dir={isAr ? "rtl" : "ltr"}>
      <div className="mx-auto max-w-2xl">
        {header(isAr ? "تدريب الموضوع" : "Topic practice", onBack)}
        <div className="rounded-2xl border border-border bg-card p-6">
          <h2 className="text-lg font-bold">{categoryLabel(topicTarget.categoryKey, lang)}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{isAr ? "لا توجد أسئلة اختيار من متعدد متاحة لهذا الموضوع حالياً. لن نعرض أسئلة من موضوع آخر." : "There are no MCQs available for this topic yet. Questions from other topics will not be substituted."}</p>
          <Button className="mt-4" onClick={onBack}>{isAr ? "العودة للتقدم" : "Back to progress"}</Button>
        </div>
      </div>
    </main>;
  }
  if (topicTarget && chapter === null) {
    return <main className="min-h-screen grid place-items-center" dir={isAr ? "rtl" : "ltr"}>
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </main>;
  }

  const mcqAttempts = topicAttempts.filter((attempt) => attempt.source === "mcq_bank");
  const uniqueAttempts = [...new Map([...mcqAttempts].reverse().map((attempt) => [`${attempt.subject}:${attempt.chapter}:${attempt.question_key}`, attempt])).values()];
  const correctCount = mcqAttempts.filter((attempt) => attempt.correct).length;
  const accuracy = mcqAttempts.length ? Math.round(correctCount / mcqAttempts.length * 100) : 0;
  const topicStats = [...mcqAttempts.reduce((map, attempt) => {
    const key = attempt.category_key;
    const current = map.get(key) ?? { key, right: 0, total: 0, subject: attempt.subject, chapter: attempt.chapter };
    current.total += 1;
    if (attempt.correct) current.right += 1;
    map.set(key, current);
    return map;
  }, new Map<string, { key: string; right: number; total: number; subject: string; chapter: string }>()).values()];
  const weakTopics = topicStats.filter((topic) => topic.total >= 3 && topic.right / topic.total < 0.7)
    .sort((a, b) => a.right / a.total - b.right / b.total).slice(0, 4);
  const dashboardMetrics = [
    { label: isAr ? "الأسئلة المحلولة" : "Attempts", value: mcqAttempts.length },
    { label: isAr ? "أسئلة مختلفة" : "Unique questions", value: uniqueAttempts.length },
    { label: isAr ? "نسبة الإجابات الصحيحة" : "Accuracy", value: `${accuracy}%` },
    { label: isAr ? "إجابات صحيحة" : "Correct answers", value: correctCount },
  ];

  // ---- Subject picker ----
  if (!subject && !reviewing) {
    return (
      <main className="relative min-h-screen overflow-hidden px-4 py-6 pb-28 md:py-10" dir={isAr ? "rtl" : "ltr"}>
        <div aria-hidden="true" className="pointer-events-none absolute -top-28 -end-20 h-72 w-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="relative mx-auto max-w-5xl">
        {header(isAr ? "بنك الأسئلة" : "MCQ Bank", onBack)}
        <section className="relative mb-6 overflow-hidden rounded-[2rem] border border-primary/20 bg-gradient-to-br from-primary/15 via-card/90 to-cyan-500/10 p-6 shadow-[0_24px_70px_-45px_hsl(var(--primary)/0.65)] md:p-8">
          <div aria-hidden="true" className="absolute -end-10 -top-12 h-40 w-40 rounded-full border-[24px] border-primary/10" />
          <div className="relative max-w-2xl">
            <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary"><Sparkles className="h-3.5 w-3.5" />{isAr ? "تدرّب، راجع، وتفوّق" : "Practice, review, excel"}</span>
            <h2 className="text-2xl font-black tracking-tight md:text-4xl">{isAr ? "اختبر فهمك بذكاء" : "Master every question"}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground md:text-base">{isAr ? "اختار المادة والفصل، وجاوب خطوة بخطوة. أخطاؤك تنحفظ تلقائياً حتى ترجع تراجعها." : "Choose a subject and chapter, answer at your pace, and revisit missed questions automatically."}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full border border-border/70 bg-background/55 px-3 py-1.5">{rows.length} {isAr ? "سؤال متاح" : "questions"}</span>
              <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-emerald-600 dark:text-emerald-300">+5 {isAr ? "نقاط للإجابة الصحيحة" : "points per correct answer"}</span>
            </div>
          </div>
        </section>
        <section className="mb-6 space-y-4" aria-label={isAr ? "لوحة تقدم بنك الأسئلة" : "MCQ bank progress dashboard"}>
          <div className="flex items-center justify-between gap-3"><h3 className="text-xl font-black">{isAr ? "لوحة إنجازك" : "Your performance dashboard"}</h3><span className="text-xs text-muted-foreground">{isAr ? "حسب إجاباتك المسجلة" : "Based on recorded answers"}</span></div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {dashboardMetrics.map((metric) => <div key={metric.label} className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm"><div className="text-xs text-muted-foreground">{metric.label}</div><div className="mt-2 text-3xl font-black tabular-nums">{metric.value}</div></div>)}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-card p-5"><h4 className="mb-3 font-bold">{isAr ? "تقدمك حسب المادة" : "Progress by subject"}</h4>
              {subjects.length ? subjects.map(([code]) => { const attempts = mcqAttempts.filter((a) => a.subject === code); const percent = attempts.length ? Math.round(attempts.filter((a) => a.correct).length / attempts.length * 100) : 0; return <div key={code} className="mb-3"><div className="mb-1 flex justify-between text-sm"><span>{subjectLabel(code, isAr)}</span><span className="tabular-nums">{attempts.length ? `${percent}% · ${attempts.length}` : (isAr ? "لم تبدأ" : "Not started")}</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} /></div></div>; }) : <p className="text-sm text-muted-foreground">{isAr ? "ابدأ بحل الأسئلة لعرض تقدمك." : "Start practicing to see progress."}</p>}
            </div>
            <div className="rounded-2xl border border-border/70 bg-card p-5"><h4 className="mb-3 font-bold">{isAr ? "مواضيع تحتاج مراجعة" : "Topics to review"}</h4>
              {weakTopics.length ? weakTopics.map((topic) => <div key={topic.key} className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-muted/50 p-3"><div className="min-w-0"><div className="truncate text-sm font-semibold">{categoryLabel(topic.key, lang)}</div><div className="text-xs text-muted-foreground">{subjectLabel(topic.subject, isAr)} · {isAr ? "الفصل" : "Chapter"} {topic.chapter}</div></div><span className="font-bold tabular-nums text-amber-600">{Math.round(topic.right / topic.total * 100)}%</span></div>) : <p className="text-sm text-muted-foreground">{isAr ? "لا توجد مواضيع ضعيفة مؤكدة بعد (تحتاج 3 محاولات لكل موضوع)." : "No confirmed weak topics yet (at least 3 attempts per topic)."} </p>}
            </div>
          </div>
        </section>
        {dueRows.length > 0 && (
          <button
            type="button"
            onClick={() => { setReviewing(true); setIndex(0); resetQ(); setScore({ right: 0, wrong: 0 }); }}
            className="mb-6 flex w-full items-center justify-between rounded-2xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 to-orange-500/5 p-4 text-start shadow-sm transition-all hover:-translate-y-0.5 hover:border-amber-400/70"
          >
            <span className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-500/15"><CalendarClock className="h-5 w-5 text-amber-500" /></span>
              <span>
                <span className="block font-semibold">{isAr ? "أسئلة للمراجعة" : "Questions to review"}</span>
                <span className="block text-xs text-muted-foreground mt-1">
                  {isAr ? "أسئلة أخطأت فيها وأصبحت جاهزة للمراجعة الآن" : "Questions you missed that are ready to review now"}
                </span>
              </span>
            </span>
            <span className="rounded-full bg-amber-500 px-3 py-1 text-sm font-black text-slate-950">{dueRows.length}</span>
          </button>
        )}
        {subjects.length === 0 ? (
          <p className="text-muted-foreground">{isAr ? "لا توجد أسئلة بعد." : "No questions yet."}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
            {subjects.map(([s, count]) => {
              const style = SUBJECT_STYLES[s] ?? { card: "border-primary/25 bg-primary/10 hover:border-primary/60", icon: "bg-primary text-primary-foreground shadow-primary/30", iconRing: "border-primary/30 bg-primary/10", glow: "bg-primary/20" };
              const SubjectIcon = SUBJECT_ICONS[s] ?? Microscope;
              const isLocked = s === "arabic";
              return (
              <motion.button
                key={s}
                disabled={isLocked}
                whileHover={isLocked ? undefined : { y: -4 }}
                whileTap={isLocked ? undefined : { scale: 0.97 }}
                onClick={() => { setSubject(s); setChapter(null); }}
                aria-label={isLocked ? `${subjectLabel(s, isAr)} — ${isAr ? "مغلق" : "Locked"}` : undefined}
                className={`group relative min-h-40 overflow-hidden rounded-2xl border p-4 text-start shadow-sm backdrop-blur transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 md:p-5 ${style.card} ${isLocked ? "cursor-not-allowed saturate-50 opacity-65" : "hover:shadow-lg"}`}
              >
                <span aria-hidden="true" className={`absolute -end-7 -top-7 h-24 w-24 rounded-full blur-2xl ${style.glow}`} />
                {isLocked && (
                  <span className="absolute end-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border border-border/70 bg-background/85 px-2.5 py-1 text-xs font-bold text-muted-foreground shadow-sm backdrop-blur">
                    <Lock className="h-3.5 w-3.5" />
                    {isAr ? "مغلق" : "Locked"}
                  </span>
                )}
                <div className={`relative mb-5 grid h-14 w-14 place-items-center rounded-[1.15rem] border transition-transform duration-300 ${isLocked ? "" : "group-hover:-rotate-3 group-hover:scale-105"} ${style.iconRing}`}>
                  <span className={`grid h-10 w-10 place-items-center rounded-[0.85rem] shadow-lg transition-transform duration-300 ${isLocked ? "" : "group-hover:rotate-3"} ${style.icon}`}>
                    {isLocked ? <Lock className="h-5 w-5" strokeWidth={2.25} /> : <SubjectIcon className="h-5 w-5" strokeWidth={2.25} />}
                  </span>
                  <span aria-hidden="true" className="absolute -bottom-1 -end-1 h-3 w-3 rounded-full border-2 border-background bg-current opacity-70" />
                </div>
                <div className="relative font-extrabold">{subjectLabel(s, isAr)}</div>
                <div className="relative mt-1 flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {isLocked ? (isAr ? "غير متاح حالياً" : "Currently unavailable") : `${count} ${isAr ? "سؤال" : "questions"}`}
                  </span>
                  {isLocked ? (
                    <Lock className="h-4 w-4 opacity-55" />
                  ) : (
                    <ArrowRight className={`h-4 w-4 opacity-45 transition-transform group-hover:translate-x-1 ${isAr ? "rotate-180 group-hover:-translate-x-1" : ""}`} />
                  )}
                </div>
              </motion.button>
            )})}
          </div>
        )}
        </div>
      </main>
    );
  }

  // ---- Chapter picker ----
  if (chapter === null && !reviewing && !starter) {
    const usesSections = subject === "english_literature";
    return (
      <main className="relative min-h-screen overflow-hidden px-4 py-6 pb-28 md:py-10" dir={isAr ? "rtl" : "ltr"}>
        <div aria-hidden="true" className="pointer-events-none absolute -top-28 -end-20 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative mx-auto max-w-3xl">
        {header(subjectLabel(subject, isAr), () => { if (focusedSubject) onBack(); else setSubject(null); })}
        <div className="mb-5 rounded-2xl border border-border/70 bg-card/70 p-5">
          <span className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Layers3 className="h-5 w-5" /></span>
          <h2 className="text-xl font-black">
            {usesSections ? (isAr ? "اختار القسم" : "Choose a section") : (isAr ? "اختار الفصل" : "Choose a chapter")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {usesSections
              ? (isAr ? "اختر القسم الذي تريد التدرب على أسئلته." : "Choose the section you want to practise.")
              : (isAr ? "اختار الفصل حتى تتدرّب على مواضيعه حسب الفهرست." : "Choose a chapter to practise its Fahrast topics.")}
          </p>
        </div>
        <div className="grid gap-3">
          {chapters.map((c) => (
            <motion.button
              key={c.key}
              disabled={c.count === 0}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => { setChapter(c.key); setTopic(null); restart(); window.scrollTo({ top: 0, behavior: "instant" }); }}
              className="group flex items-center gap-4 rounded-2xl border border-border/70 bg-card/75 p-4 text-start shadow-sm transition-all hover:border-primary/60 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/10 font-mono text-lg font-black text-primary">{c.chapter ?? <Layers3 className="h-5 w-5" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">
                  {c.title}
                </span>
                {!usesSections && c.chapter !== null ? <span className="mt-0.5 block text-sm text-muted-foreground">{isAr ? `الفصل ${c.chapter}` : `Chapter ${c.chapter}`}</span> : null}
              </span>
              <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-muted-foreground">{c.count} {isAr ? "سؤال" : "Q"}</span>
              <ArrowRight className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 ${isAr ? "rotate-180 group-hover:-translate-x-1" : ""}`} />
            </motion.button>
          ))}
        </div>
        </div>
      </main>
    );
  }

  if (showTopicPicker) {
    const sections = new Map<string | null, FahrastTopicGroup[]>();
    for (const entry of topicGroups) {
      const group = sections.get(entry.section) ?? [];
      group.push(entry);
      sections.set(entry.section, group);
    }
    const pickTopic = (key: string) => {
      setTopic(key);
      restart();
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    const questionCount = (count: number) => isAr ? `${count} سؤال` : `${count} ${count === 1 ? "question" : "questions"}`;
    return (
      <main className="min-h-screen px-4 py-6 pb-28 md:py-10" dir={isAr ? "rtl" : "ltr"}>
        <div className="mx-auto max-w-3xl">
          {header(`${subjectLabel(subject, isAr)} · ${selectedChapter.title}`, () => { setChapter(null); window.scrollTo({ top: 0, behavior: "instant" }); })}
          <button type="button" onClick={() => pickTopic(ALL_CHAPTER_QUESTIONS)}
            className="mb-6 flex min-h-16 w-full items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-3.5 text-start transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <BookOpenText aria-hidden="true" className="size-5 shrink-0 text-primary" />
            <span className="min-w-0 flex-1 font-bold">{isAr ? "كل أسئلة الفصل" : "All chapter questions"}</span>
            <span className="shrink-0 text-xs font-semibold text-primary">{questionCount(chapterRows.length)}</span>
          </button>
          <h2 className="mb-3 text-lg font-black">{isAr ? "مواضيع الفهرست" : "Fahrast topics"}</h2>
          {[...sections].map(([section, entries]) => (
            <div key={section ?? "topics"} className="mb-4">
              {section && <h3 dir="auto" className="mb-2 text-sm font-semibold text-muted-foreground">{section}</h3>}
              <ul className="grid gap-2">
                {entries.map(entry => (
                  <li key={entry.key}>
                    <button type="button" disabled={!entry.questionIds.length} onClick={() => pickTopic(entry.key)}
                      className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-start transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-55 disabled:hover:border-border">
                      <span className="min-w-0 flex-1 text-sm font-semibold [overflow-wrap:anywhere]"><bdi>{entry.title}</bdi></span>
                      <span className="shrink-0 text-xs font-semibold text-muted-foreground">{entry.questionIds.length ? questionCount(entry.questionIds.length) : isAr ? "ماكو أسئلة بعد" : "No questions yet"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </main>
    );
  }

  // ---- Quiz ----
  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-5 pb-32 md:py-8" dir={isAr ? "rtl" : "ltr"}>
      <div aria-hidden="true" className="pointer-events-none absolute -top-32 start-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative mx-auto max-w-2xl">
      {header(
        starter ? `${starterTitle} · ${subjectLabel(starter.subject, isAr)}` : reviewing
          ? (isAr ? "أسئلة للمراجعة" : "Questions to review")
          : topicTarget ? `${subjectLabel(subject!, isAr)} · ${categoryLabel(topicTarget.categoryKey, lang)}`
          : `${subjectLabel(subject!, isAr)} · ${selectedTopic?.title ?? selectedChapter?.title ?? ""}`,
        leaveQuiz,
      )}

      {starter && <p className="mb-4 rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
        {requestedStarterTopics ? (isAr ? "من المواضيع اللي اخترتها." : "From the topics you chose.")
          : (isAr ? "تدريب عام من أسئلة المادة." : "General practice from this subject.")}
        {quiz.length < 5 && (isAr ? ` المتاح هسه: ${quiz.length}.` : ` Available now: ${quiz.length}.`)}
      </p>}
      {topicTarget && <p className="mb-4 rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
        {isAr ? `تدريب قصير على ${categoryLabel(topicTarget.categoryKey, lang)} · ${quiz.length} أسئلة من نفس الموضوع` : `Focused practice: ${categoryLabel(topicTarget.categoryKey, lang)} · ${quiz.length} matching questions`}
      </p>}

      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="rounded-full border border-border/70 bg-card/75 px-3 py-1.5 text-xs font-bold text-muted-foreground">
            {isAr ? `السؤال ${index + 1} من ${quiz.length}` : `Question ${index + 1} of ${quiz.length}`}
          </span>
          <span className="flex items-center gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1.5 text-emerald-600 dark:text-emerald-300"><Check className="h-3.5 w-3.5" />{score.right}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2.5 py-1.5 text-rose-600 dark:text-rose-300"><X className="h-3.5 w-3.5" />{score.wrong}</span>
          </span>
        </div>
        <div className="mb-6 h-2 overflow-hidden rounded-full border border-border/50 bg-secondary/70">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-primary to-cyan-400"
            animate={{ width: `${((index + 1) / Math.max(quiz.length, 1)) * 100}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
          />
        </div>

        {current && (
          <motion.div key={current.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <div className="relative mb-5 overflow-hidden rounded-[1.75rem] border border-primary/20 bg-gradient-to-br from-primary/10 via-card/95 to-card p-5 shadow-[0_20px_60px_-42px_hsl(var(--primary)/0.75)] md:p-7">
              <div aria-hidden="true" className="absolute -end-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-xl" />
              <div className="relative flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><HelpCircle className="h-5 w-5" /></span>
                <div>
                  <span className="mb-2 block text-[10px] font-black uppercase tracking-[0.18em] text-primary">{isAr ? "اختار الإجابة الصحيحة" : "Choose the correct answer"}</span>
                  <p className="text-base font-bold leading-8 md:text-lg">{current.question}</p>
                </div>
              </div>
            </div>

            <div className="grid gap-3">
              {choices.map((c, i) => {
                const revealed = picked !== null;
                const isAnswer = revealed && answerIndex === i;
                const isWrongPick = revealed && picked === i && answerIndex !== i;
                return (
                  <motion.button
                    key={i}
                    disabled={revealed || submitting}
                    onClick={() => submit(i)}
                    whileTap={!revealed ? { scale: 0.98 } : undefined}
                    animate={isWrongPick ? { x: [0, -8, 8, -6, 6, 0] } : {}}
                    className={`group flex min-h-16 items-center gap-3 rounded-2xl border p-3.5 text-start shadow-sm transition-all md:p-4
                      ${isAnswer ? "border-emerald-500/70 bg-emerald-500/12 shadow-emerald-500/10"
                        : isWrongPick ? "border-rose-500/70 bg-rose-500/12 shadow-rose-500/10"
                        : "border-border/70 bg-card/75 hover:-translate-y-0.5 hover:border-primary/60 hover:bg-primary/5 hover:shadow-md"}`}
                  >
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-xs font-black transition-colors ${isAnswer ? "border-emerald-500 bg-emerald-500 text-white" : isWrongPick ? "border-rose-500 bg-rose-500 text-white" : "border-border bg-secondary text-muted-foreground group-hover:border-primary/40 group-hover:text-primary"}`}>
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="flex-1 font-medium leading-relaxed"><bdi>{c}</bdi></span>
                    {submitting && picked === i && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                    {isAnswer && <Check className="w-5 h-5 text-emerald-500" />}
                    {isWrongPick && <X className="w-5 h-5 text-rose-500" />}
                  </motion.button>
                );
              })}
            </div>

            <AnimatePresence>
              {picked !== null && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`mt-5 rounded-[1.75rem] border p-5 text-center shadow-sm md:p-6 ${
                    answerIndex === picked ? "border-emerald-500/50 bg-emerald-500/10" : "border-rose-500/50 bg-rose-500/10"
                  }`}
                >
                  <motion.div
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 14 }}
                    className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-background/60 shadow-sm"
                  >
                    {answerIndex === picked
                      ? <Trophy className="w-8 h-8 text-emerald-500" />
                      : <Frown className="w-8 h-8 text-rose-500" />}
                  </motion.div>
                  <p className="font-bold text-lg">
                    {answerIndex === picked
                      ? (isAr ? "إجابة صحيحة! 🎉" : "Correct! 🎉")
                      : (isAr ? "إجابة خاطئة 😕" : "Wrong answer 😕")}
                  </p>
                  {delta !== 0 && (
                    <motion.p
                      initial={{ y: 8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      className={`mt-1 font-extrabold text-2xl ${delta > 0 ? "text-emerald-500" : "text-rose-500"}`}
                    >
                      {delta > 0 ? `+${delta}` : delta} {isAr ? "نقطة" : "pts"}
                    </motion.p>
                  )}
                  {explanation && <p className="mt-2 text-sm text-muted-foreground">{explanation}</p>}
                  {answerIndex !== null && answerIndex !== picked && choices[answerIndex] && <CompanionReviewCard
                    key={current.id} language={language} selection={reviewSelection} question={current.question}
                    context={[current.section, ...(current.tags ?? [])].filter(Boolean).join(" ")} answer={choices[answerIndex]} explanation={explanation} />}

                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {!finished ? (
                      <Button onClick={next} size="lg" className="min-w-44 rounded-xl">
                        {isAr ? "السؤال التالي" : "Next question"}
                        <ArrowRight className={`ms-2 h-4 w-4 ${isAr ? "rotate-180" : ""}`} />
                      </Button>
                    ) : (
                      <>
                        <Button onClick={restart} variant="secondary">
                          <RotateCcw className="w-4 h-4 me-1" />{isAr ? "إعادة" : "Restart"}
                        </Button>
                        <Button onClick={leaveQuiz}>
                          {starter ? (isAr ? "العودة لأدوات المادة" : "Back to subject tools")
                            : topicTarget ? (isAr ? "العودة للتقدم" : "Back to progress")
                            : reviewing ? (isAr ? "العودة للبنك" : "Back to bank")
                            : topicGroups.length ? (isAr ? "مواضيع الفصل" : "Chapter topics")
                            : (isAr ? "فصل آخر" : "Another chapter")}
                        </Button>
                      </>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {finished && topicTarget && <div className="mt-5 rounded-2xl border border-border bg-card p-5" aria-live="polite">
              <h2 className="font-bold">{isAr ? "نتيجة تدريبك" : "Your topic practice result"}</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-secondary p-3"><p className="text-xl font-black">{baseline?.percent === null ? "—" : `${baseline?.percent}%`}</p><p className="text-xs text-muted-foreground">{isAr ? `قبل التدريب · ${baseline?.count ?? 0} أسئلة مختلفة` : `Earlier practice · ${baseline?.count ?? 0} distinct MCQs`}</p></div>
                <div className="rounded-xl bg-primary/10 p-3"><p className="text-xl font-black text-primary">{Math.round(score.right * 100 / quiz.length)}%</p><p className="text-xs text-muted-foreground">{isAr ? `هذه الجولة · ${score.right} من ${quiz.length}` : `This session · ${score.right} of ${quiz.length}`}</p></div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{isAr ? "النسبتان من مجموعتين مختلفتين من المحاولات؛ راجع الدائرة لتشوف أحدث نتائجك." : "These percentages use different sets of attempts. Check your progress circle for the latest results."}</p>
              {missedQuestions.length ? <div className="mt-4"><p className="font-semibold">{isAr ? "أسئلة تحتاج مراجعة" : "Questions to review"}</p><ul className="mt-2 list-inside list-disc space-y-1 text-sm text-muted-foreground">{missedQuestions.map((question, n) => <li key={n}>{question}</li>)}</ul></div>
                : <p className="mt-4 text-sm text-emerald-600 dark:text-emerald-400">{isAr ? "أجبت عن أسئلة هذه الجولة كلها بشكل صحيح." : "You answered every question in this session correctly."}</p>}
              <p className="mt-4 text-sm">{missedQuestions.length ? (isAr ? "خطوتك التالية: راجع الأسئلة أعلاه ثم جرّب الموضوع مجدداً." : "Next: review the questions above, then practise this topic again.") : (isAr ? "خطوتك التالية: انتقل إلى موضوع آخر أو راجع أسئلتك لاحقاً." : "Next: try another topic or revisit these questions later.")}</p>
            </div>}
          </motion.div>
        )}
      </div>
      </div>
    </main>
  );
}
