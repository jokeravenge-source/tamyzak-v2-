import { MinisterialExamSource } from "@/components/MinisterialExamSource";
import { useMemo, useRef, useState } from "react";
import { useFeatureUsed } from "@/hooks/useFeatureUsed";
import { useCharacterPractice } from "@/hooks/useCharacterPractice";
import { ArrowLeft, ArrowRight, Lock, Sparkles, Atom, FlaskConical, Leaf, BookOpen, Languages as LangIcon, ScrollText, ChevronLeft, ChevronRight, Moon, Sigma, Loader2, RefreshCw, Printer, Upload, GraduationCap, ImagePlus, Trash2, Eye, type LucideIcon } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { SUBJECTS_ORDER, getChaptersForSubject, type BankSubject } from "@/data/subjectChapters";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { awardAction } from "@/lib/unlocks";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { ministerialChemCh1, type MinisterialQuestion } from "@/data/ministerialChemCh1";
import { ministerialChemCh2 } from "@/data/ministerialChemCh2";
import { ministerialChemCh3 } from "@/data/ministerialChemCh3";
import { ministerialChemCh4 } from "@/data/ministerialChemCh4";
import { ministerialChemCh5 } from "@/data/ministerialChemCh5";
import { ministerialChemCh6 } from "@/data/ministerialChemCh6";
import { ministerialChemCh6Ar } from "@/data/ministerialChemCh6Ar";
import { ministerialChemCh1Ar } from "@/data/ministerialChemCh1Ar";
import { ministerialChemCh2Ar } from "@/data/ministerialChemCh2Ar";
import { ministerialChemCh3Ar } from "@/data/ministerialChemCh3Ar";
import { ministerialChemCh4Ar } from "@/data/ministerialChemCh4Ar";
import { ministerialChemCh5Ar } from "@/data/ministerialChemCh5Ar";
import { ministerialPhysicsCh1 } from "@/data/ministerialPhysicsCh1";
import { ministerialPhysicsCh1Ar } from "@/data/ministerialPhysicsCh1Ar";
import { ministerialPhysicsCh2 } from "@/data/ministerialPhysicsCh2";
import { ministerialPhysicsCh2Ar } from "@/data/ministerialPhysicsCh2Ar";
import { ministerialPhysicsCh3 } from "@/data/ministerialPhysicsCh3";
import { ministerialPhysicsCh3Ar } from "@/data/ministerialPhysicsCh3Ar";
import { ministerialPhysicsCh6 } from "@/data/ministerialPhysicsCh6";
import { ministerialPhysicsCh6Ar } from "@/data/ministerialPhysicsCh6Ar";
import { ministerialPhysicsCh7 } from "@/data/ministerialPhysicsCh7";
import { ministerialPhysicsCh7Ar } from "@/data/ministerialPhysicsCh7Ar";
import { ministerialPhysicsCh8 } from "@/data/ministerialPhysicsCh8";
import { ministerialPhysicsCh8Ar } from "@/data/ministerialPhysicsCh8Ar";
import { ministerialArabicIstifham } from "@/data/ministerialArabicIstifham";
import { ministerialArabicMadhDham } from "@/data/ministerialArabicMadhDham";
import { ministerialArabicTaajjub } from "@/data/ministerialArabicTaajjub";
import { ministerialArabicNida } from "@/data/ministerialArabicNida";
import { ministerialBioCh1 } from "@/data/ministerialBioCh1";
import { ministerialBioCh1Ar } from "@/data/ministerialBioCh1Ar";
import { ministerialBioCh2 } from "@/data/ministerialBioCh2";
import { ministerialBioCh3 } from "@/data/ministerialBioCh3";
import { ministerialBioCh4 } from "@/data/ministerialBioCh4NadiaEn";
import { ministerialBioCh5 } from "@/data/ministerialBioCh5";
import { ministerialIslamicUnit1 } from "@/data/ministerialIslamicUnit1";
import { ministerialIslamicUnit2 } from "@/data/ministerialIslamicUnit2";
import { Textarea } from "@/components/ui/textarea";
import { topicForQuestion } from "@/lib/topicMastery";
import { nadiaMinisterialChapters } from "@/lib/nadiaMinisterialQuestions";
import { saveMinisterialSolved } from "@/lib/ministerialDailyProgress";
import MinisterialPaperSolvedButton from "@/components/MinisterialPaperSolvedButton";

const subjectIcons: Record<BankSubject, LucideIcon> = {
  physics: Atom,
  chemistry: FlaskConical,
  biology: Leaf,
  english: BookOpen,
  french: LangIcon,
  arabic: BookOpen,
  islamic: Moon,
  math: Sigma,
};

// Islamic units 1 and 2 still ship with the app, so the card stays open.
const lockedSubjects = new Set<BankSubject>(["math", "english", "french"]);
const fullExamGenerationEnabled = false;

const subjectTones: Record<BankSubject, string> = {
  physics: "continue", chemistry: "galaxy", biology: "quick-study", english: "noura-contest",
  french: "french-offer", arabic: "schedule", islamic: "points", math: "points",
};
const subjectOrder = [...SUBJECTS_ORDER].sort((a, b) => Number(lockedSubjects.has(a.code)) - Number(lockedSubjects.has(b.code)));

const copy = {
  en: {
    badge: "Ministerial Questions Bank",
    title: "Ministerial Questions Bank",
    description: "Browse past ministerial questions by subject and chapter.",
    libraryLabel: "Organized by subject",
    available: "Available now",
    comingSoon: "Coming soon",
    chaptersLabel: "chapters",
    openSubject: "Open subject",
    back: "Back",
    questionsLabel: "questions",
    category: "Question topic",
    allTopics: "All topics",
    jump: "Go to question",
    draft: "Your answer (optional)",
    nadia: "Questions by Nadia Al-Nuaimy",
    chooseChapter: "Choose a Chapter",
    soon: "Questions coming soon",
    soonBody: "Ministerial questions for this chapter will appear here.",
    question: "Question",
    of: "of",
    yourAnswer: "Your answer",
    typeAnswer: "Type your answer here...",
    showModelAnswer: "Show model answer",
    nextQuestion: "Next question",
    finish: "Finish",
    prev: "Previous",
    next: "Next",
    modelAnswer: "Model answer",
    yours: "Your answer",
    backToQuestion: "Back to question",
    generateExam: "Generate Full Exam",
    generateExamSub: "AI-generated ministerial-style paper for this chapter",
    generating: "Generating exam...",
    regenerate: "Regenerate",
    showAnswers: "Show model answers",
    hideAnswers: "Hide answers",
    answersTitle: "Model Answers",
    print: "Print",
    genError: "Could not generate exam. Please try again.",
    uploadTitle: "Upload your answer for AI grading",
    uploadHint: "Type your answers below, or upload photos of your answer sheet. The AI will grade using the ministerial marking scheme.",
    addImages: "Add answer images",
    typeAnswers: "Type your answers here (or leave empty and upload images)",
    submitForGrading: "Grade my answers",
    grading: "Grading your answers...",
    resultTitle: "Grading Result",
    totalScore: "Total score",
    overallFeedback: "Overall feedback",
    strengths: "Strengths",
    improvements: "To improve",
    perQuestion: "Per-question breakdown",
    notAttempted: "Not attempted",
    correction: "Correction",
    gradeError: "Could not grade the answers. Please try again.",
    provideAnswer: "Please type or upload your answer first.",
    imageTooLarge: "One of the images is too large (max 5MB).",
    tryExam: "Take a new AI-generated exam",
    tryExamSub: "Get a full ministerial-style paper for this chapter and let the AI grade your answers.",
  },
  ar: {
    badge: "بنك الوزاريات",
    title: "بنك الوزاريات",
    description: "تصفّح الأسئلة الوزارية السابقة حسب المادة والفصل.",
    libraryLabel: "مرتبة حسب المادة والفصل",
    available: "متاح الآن",
    comingSoon: "قريباً",
    chaptersLabel: "فصول",
    openSubject: "فتح المادة",
    back: "رجوع",
    questionsLabel: "سؤال",
    category: "موضوع السؤال",
    allTopics: "كل المواضيع",
    jump: "انتقل إلى سؤال",
    draft: "إجابتك (اختياري)",
    nadia: "أسئلة الست نادية النعيمي",
    chooseChapter: "اختر الفصل",
    soon: "الأسئلة قريباً",
    soonBody: "ستظهر الأسئلة الوزارية لهذا الفصل هنا.",
    question: "سؤال",
    of: "من",
    yourAnswer: "إجابتك",
    typeAnswer: "اكتب إجابتك هنا...",
    showModelAnswer: "عرض الجواب النموذجي",
    nextQuestion: "السؤال التالي",
    finish: "إنهاء",
    prev: "السابق",
    next: "التالي",
    modelAnswer: "الجواب النموذجي",
    yours: "إجابتك",
    backToQuestion: "العودة إلى السؤال",
    generateExam: "توليد امتحان كامل",
    generateExamSub: "امتحان وزاري بنمط الأصلية لهذا الفصل بالذكاء الاصطناعي",
    generating: "جاري توليد الامتحان...",
    regenerate: "توليد امتحان جديد",
    showAnswers: "عرض الإجابات النموذجية",
    hideAnswers: "إخفاء الإجابات",
    answersTitle: "الإجابات النموذجية",
    print: "طباعة",
    genError: "تعذّر توليد الامتحان، حاول مرة أخرى.",
    uploadTitle: "ارفع إجابتك ليصححها الذكاء الاصطناعي",
    uploadHint: "اكتب إجاباتك في الأسفل، أو ارفع صوراً من دفترك. سيصحّح الذكاء الاصطناعي وفق معايير التصحيح الوزاري.",
    addImages: "إضافة صور الإجابة",
    typeAnswers: "اكتب إجاباتك هنا (أو اتركها فارغة وارفع صوراً)",
    submitForGrading: "صحّح إجاباتي",
    grading: "جاري تصحيح إجاباتك...",
    resultTitle: "نتيجة التصحيح",
    totalScore: "المجموع الكلي",
    overallFeedback: "الملاحظة العامة",
    strengths: "نقاط القوة",
    improvements: "نقاط للتحسين",
    perQuestion: "التصحيح لكل سؤال",
    notAttempted: "لم يُحل",
    correction: "التصحيح",
    gradeError: "تعذّر تصحيح الإجابات، حاول مرة أخرى.",
    provideAnswer: "الرجاء كتابة إجابتك أو رفع صور أولاً.",
    imageTooLarge: "إحدى الصور كبيرة جداً (الحد 5MB).",
    tryExam: "خذ امتحاناً وزارياً جديداً بالذكاء الاصطناعي",
    tryExamSub: "احصل على ورقة وزارية كاملة لهذا الفصل ودع الذكاء الاصطناعي يصحّح إجاباتك.",
  },
} as const;

function bankQuestions(subject: BankSubject | null, chapterN: number | null, language: AppLanguage, isNadiaBank = false): readonly MinisterialQuestion[] {
  const nadiaChapter = isNadiaBank
    ? nadiaMinisterialChapters.find((chapter) => chapter.number === chapterN)
    : undefined;
  return nadiaChapter
    ? (language === "ar" ? nadiaChapter.arabic : nadiaChapter.english)
    : subject === "physics" && chapterN === 1
      ? (language === "ar" ? ministerialPhysicsCh1Ar : ministerialPhysicsCh1)
      : subject === "physics" && chapterN === 2
      ? (language === "ar" ? ministerialPhysicsCh2Ar : ministerialPhysicsCh2)
      : subject === "physics" && chapterN === 3
      ? (language === "ar" ? ministerialPhysicsCh3Ar : ministerialPhysicsCh3)
      : subject === "physics" && chapterN === 6
      ? (language === "ar" ? ministerialPhysicsCh6Ar : ministerialPhysicsCh6)
      : subject === "physics" && chapterN === 7
      ? (language === "ar" ? ministerialPhysicsCh7Ar : ministerialPhysicsCh7)
      : subject === "physics" && chapterN === 8
      ? (language === "ar" ? ministerialPhysicsCh8Ar : ministerialPhysicsCh8)
      : subject === "chemistry" && chapterN === 1
      ? (language === "ar" ? ministerialChemCh1Ar : ministerialChemCh1)
      : subject === "chemistry" && chapterN === 2
        ? (language === "ar" ? ministerialChemCh2Ar : ministerialChemCh2)
        : subject === "chemistry" && chapterN === 3
          ? (language === "ar" ? ministerialChemCh3Ar : ministerialChemCh3)
          : subject === "chemistry" && chapterN === 4
            ? (language === "ar" ? ministerialChemCh4Ar : ministerialChemCh4)
            : subject === "chemistry" && chapterN === 5
              ? (language === "ar" ? ministerialChemCh5Ar : ministerialChemCh5)
              : subject === "chemistry" && chapterN === 6
                ? (language === "ar" ? ministerialChemCh6Ar : ministerialChemCh6)
                : subject === "arabic" && chapterN === 2
                ? ministerialArabicIstifham
                : subject === "arabic" && chapterN === 3
                ? ministerialArabicMadhDham
                : subject === "arabic" && chapterN === 4
                ? ministerialArabicTaajjub
                : subject === "arabic" && chapterN === 5
                ? ministerialArabicNida
                : subject === "biology" && chapterN === 1
                ? (language === "ar" ? ministerialBioCh1Ar : ministerialBioCh1)
                : subject === "biology" && chapterN === 2
                ? (language === "ar" ? (nadiaMinisterialChapters.find((c) => c.number === 2)?.arabic ?? ministerialBioCh2) : ministerialBioCh2)
                : subject === "biology" && chapterN === 3
                ? (language === "ar" ? (nadiaMinisterialChapters.find((c) => c.number === 3)?.arabic ?? ministerialBioCh3) : ministerialBioCh3)
                : subject === "biology" && chapterN === 4
                ? (language === "ar" ? (nadiaMinisterialChapters.find((c) => c.number === 4)?.arabic ?? ministerialBioCh4) : ministerialBioCh4)
                : subject === "biology" && chapterN === 5
                ? (language === "ar" ? (nadiaMinisterialChapters.find((c) => c.number === 5)?.arabic ?? ministerialBioCh5) : ministerialBioCh5)
                : subject === "islamic" && chapterN === 1
                ? ministerialIslamicUnit1
                : subject === "islamic" && chapterN === 2
                ? ministerialIslamicUnit2
                : [];
}

 type MinisterialBankProps = {
   language: AppLanguage;
   onBack: () => void;
   initialSubject?: BankSubject;
   initialChapter?: number | null;
   questionSource?: "default" | "nadia";
   // Provided only when the visitor is browsing without an account.
   onCreateAccount?: () => void;
 };

 const MinisterialBank = ({
   language,
   onBack,
   initialSubject,
   initialChapter = null,
   questionSource = "default",
   onCreateAccount,
 }: MinisterialBankProps) => {
  useFeatureUsed("ministerial_questions");
  const t = copy[language];
  const isArabic = language === "ar";
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const answerHeading = useRef<HTMLHeadingElement>(null);
  const formatter = useMemo(() => new Intl.NumberFormat(isArabic ? "ar-IQ" : "en"), [isArabic]);
  const isNadiaBank = questionSource === "nadia";
  const [subject, setSubject] = useState<BankSubject | null>(() => {
    if (initialSubject) return lockedSubjects.has(initialSubject) ? null : initialSubject;
    if (isNadiaBank) return "biology";
    if (typeof window === "undefined") return null;
    try {
      const focused = sessionStorage.getItem("ministerial_subject_focus_v1") as BankSubject | null;
      sessionStorage.removeItem("ministerial_subject_focus_v1");
      return focused && !lockedSubjects.has(focused) && SUBJECTS_ORDER.some((item) => item.code === focused) ? focused : null;
    } catch {
      return null;
    }
  });
  const [chapterN, setChapterN] = useState<number | null>(subject ? initialChapter : null);
  const [qIndex, setQIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [reviewing, setReviewing] = useState(false);
  const [examOpen, setExamOpen] = useState(false);
  const [examLoading, setExamLoading] = useState(false);
  const [examText, setExamText] = useState<string>("");
  const [examAnswers, setExamAnswers] = useState<string>("");
  const [showAnswers, setShowAnswers] = useState(false);
  const [examChapter, setExamChapter] = useState<{ subject: BankSubject; n: number } | null>(null);
  const [studentText, setStudentText] = useState<string>("");
  const [studentImages, setStudentImages] = useState<string[]>([]);
  const [grading, setGrading] = useState(false);
  const [guestPromptOpen, setGuestPromptOpen] = useState(false);
  const [gradeResult, setGradeResult] = useState<any>(null);

  const backToChapters = () => {
    setChapterN(null);
    setSelectedCategory(null);
    setQIndex(0);
    setAnswers({});
    setReviewing(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const back = () => {
    if (examOpen) {
      setExamOpen(false);
    } else if (reviewing) {
      setReviewing(false);
    } else if (chapterN !== null) {
      backToChapters();
    } else if (subject) {
      if (isNadiaBank) onBack();
      else {
        setSubject(null);
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    } else {
      onBack();
    }
  };

  const generateExam = async (subj: BankSubject, n: number) => {
    if (!fullExamGenerationEnabled) return;
    setExamOpen(true);
    setExamLoading(true);
    setExamText("");
    setExamAnswers("");
    setShowAnswers(false);
    setExamChapter({ subject: subj, n });
    setStudentText("");
    setStudentImages([]);
    setGradeResult(null);
    const ch = getChaptersForSubject(subj).find((c) => c.n === n);
    try {
      const { data, error } = await supabase.functions.invoke("generate-ministerial-exam", {
        body: {
          subject: subj,
          chapterN: n,
          chapterTitleAr: ch?.arTitle ?? "",
          chapterTitleEn: ch?.title ?? "",
          language,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setExamText((data as any)?.exam ?? "");
      setExamAnswers((data as any)?.answers ?? "");
    } catch (e: any) {
      toast({ title: t.genError, description: e?.message ?? "", variant: "destructive" });
      setExamOpen(false);
    } finally {
      setExamLoading(false);
    }
  };

  const handleImagesSelected = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const next: string[] = [];
    for (const file of Array.from(files).slice(0, 10)) {
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: t.imageTooLarge, variant: "destructive" });
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      next.push(dataUrl);
    }
    setStudentImages((prev) => [...prev, ...next].slice(0, 10));
  };

  const submitGrading = async () => {
    if (onCreateAccount) {
      setGuestPromptOpen(true);
      return;
    }
    if (!studentText.trim() && !studentImages.length) {
      toast({ title: t.provideAnswer, variant: "destructive" });
      return;
    }
    setGrading(true);
    setGradeResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("grade-ministerial-exam", {
        body: {
          examText,
          modelAnswers: examAnswers,
          studentText: studentText.trim(),
          studentImages,
          language,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setGradeResult(data);
      // Progression points for completing a ministerial set (+ accuracy bonus at 80%)
      const total = Number((data as any)?.total) || 0;
      const outOf = Number((data as any)?.graded_out_of) || 100;
      awardAction("ministerial_set", { total, out_of: outOf });
      if (outOf > 0 && total / outOf >= 0.8) {
        awardAction("accuracy_bonus", { total, out_of: outOf });
      }
    } catch (e: any) {
      toast({ title: t.gradeError, description: e?.message ?? "", variant: "destructive" });
    } finally {
      setGrading(false);
    }
  };

  const chapters = isNadiaBank
    ? nadiaMinisterialChapters.map((chapter) => ({
        n: chapter.number,
        title: chapter.titleEn,
        arTitle: chapter.titleAr,
        subtitle: "",
        locked: false,
      }))
    : subject
      ? getChaptersForSubject(subject)
      : [];
  const subjectMeta = SUBJECTS_ORDER.find((s) => s.code === subject);
  const allQuestions = bankQuestions(subject, chapterN, language, isNadiaBank);
  const selectedChapter = chapters.find((chapter) => chapter.n === chapterN);
  const chapterTitle = selectedChapter?.[isArabic ? "arTitle" : "title"];
  const subjectName = subjectMeta?.[language];
  const categoryOptions = useMemo(() => {
    const options = new Map<string, { ar: string; en: string; count: number }>();
    if (subject && chapterN !== null) {
      for (const question of allQuestions) {
        const category = topicForQuestion(subject, chapterN, question.q, question.a);
        const currentCount = options.get(category.key)?.count ?? 0;
        options.set(category.key, { ar: category.labelAr, en: category.labelEn, count: currentCount + 1 });
      }
    }
    return options;
  }, [allQuestions, subject, chapterN]);
  const questions = useMemo(() => selectedCategory && subject && chapterN !== null
    ? allQuestions.filter((question) => topicForQuestion(subject, chapterN, question.q, question.a).key === selectedCategory)
    : allQuestions, [allQuestions, selectedCategory, subject, chapterN]);
  const hasQuestionBank = questions.length > 0;
  const current = questions[qIndex];
  const questionIndex = current ? allQuestions.indexOf(current) : -1;
  const studentAnswer = answers[questionIndex] ?? "";
  // Nadia’s two curricula deliberately share question identity, unlike separately authored bank questions.
  const solvedQuestion = current && isNadiaBank && chapterN !== null
    ? nadiaMinisterialChapters.find(chapter => chapter.number === chapterN)?.arabic[questionIndex]?.q ?? current.q
    : current?.q;
  const goToQuestion = (index: number) => {
    setQIndex(index);
    setReviewing(false);
    requestAnimationFrame(() => questionHeading.current?.focus());
  };
  const toggleAnswer = (visible: boolean) => {
    // A written attempt counts only when the student checks the model answer.
    // Merely opening a solution or navigating to the next question does not count.
    if (visible && studentAnswer.trim() && !onCreateAccount && subject && chapterN !== null && solvedQuestion) {
      void saveMinisterialSolved(subject, chapterN, solvedQuestion).then(saved => {
        if (!saved) toast({ title: isArabic ? "تعذّر تسجيل الحل في تقرير اليوم" : "Could not record this answer in today’s report" });
      });
    }
    setReviewing(visible);
    requestAnimationFrame(() => (visible ? answerHeading : questionHeading).current?.focus());
  };
  useCharacterPractice(Boolean(subject) && chapterN !== null && (
    examOpen ? !examLoading && Boolean(examText) && !gradeResult : Boolean(current)
  ));

  return (
    <main className="min-h-screen px-4 pb-24 pt-4 sm:px-6 sm:pt-6" dir={isArabic ? "rtl" : "ltr"}>
      <div className={chapterN !== null ? "mx-auto max-w-3xl" : "mx-auto max-w-5xl"}>
        <nav aria-label={t.title} className="mb-3 flex min-w-0 flex-wrap items-center gap-x-3 text-sm">
          <button type="button" onClick={back}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 font-bold text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary">
            <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
            {t.back}
          </button>
          {subject && <span className="text-muted-foreground">{t.title}</span>}
          {chapterN !== null && subjectName && <span className="flex items-center gap-2 text-muted-foreground">
            <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 rtl:rotate-180" />{subjectName}
          </span>}
        </nav>
        {chapterN === null ? (
          <header data-home-tone={subject ? subjectTones[subject] : "schedule"} className="home-illustrated-card flex items-center gap-4 rounded-3xl border px-4 py-5 sm:gap-6 sm:px-6">
            <span className="w-12 shrink-0 sm:w-16"><FeatureIcon3D icon={subject ? subjectIcons[subject] : ScrollText} /></span>
            <div className="min-w-0">
              <h1 className="text-xl font-black leading-tight sm:text-3xl">{isNadiaBank ? t.nadia : subjectName ?? t.title}</h1>
              <p className="home-card-muted mt-1 text-sm sm:text-base">{subject ? t.chooseChapter : t.description}</p>
            </div>
          </header>
        ) : (
          <header className="mb-4 border-b border-border pb-4">
            <h1 className="text-xl font-black leading-tight text-foreground sm:text-3xl">{chapterTitle ?? subjectName ?? t.title}</h1>
            {(isNadiaBank || subject === "biology") && <p className="mt-1 text-sm text-muted-foreground">{t.nadia}</p>}
          </header>
        )}
      </div>

      {onCreateAccount && guestPromptOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setGuestPromptOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[28px] border border-primary/25 bg-card p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-black text-foreground leading-snug">
              {language === "ar" ? "أنشئ حسابًا لإرسال إجابتك" : "Create an account to submit your answer"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {language === "ar"
                ? "التصحيح بالذكاء الاصطناعي وحفظ النقاط يحتاجان حسابًا مجانيًا. بعد التسجيل ستعود إلى الأسئلة."
                : "AI checking and saving your points need a free account. You can come back to the questions afterwards."}
            </p>
            <button
              type="button"
              onClick={() => {
                setGuestPromptOpen(false);
                onCreateAccount();
              }}
              className="mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-primary px-7 text-sm font-extrabold text-primary-foreground transition hover:bg-primary/90"
            >
              {language === "ar" ? "إنشاء حساب / تسجيل الدخول" : "Create account / Sign in"}
            </button>
            <button
              type="button"
              onClick={() => setGuestPromptOpen(false)}
              className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center rounded-2xl text-sm font-bold text-muted-foreground hover:text-foreground"
            >
              {language === "ar" ? "العودة إلى الأسئلة" : "Back to the questions"}
            </button>
          </div>
        </div>
      )}

      {!subject ? (
        <section className="mx-auto mt-5 grid max-w-5xl grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4" aria-label={t.libraryLabel}>
          {subjectOrder.map((item) => {
            const Icon = subjectIcons[item.code];
            const isLocked = lockedSubjects.has(item.code);
            const chapterCount = item.code === "biology"
              ? nadiaMinisterialChapters.length
              : getChaptersForSubject(item.code).filter((chapter) => !chapter.locked && bankQuestions(item.code, chapter.n, language).length > 0).length;
            return (
              <button key={item.code} type="button" disabled={isLocked}
                aria-label={`${item[language]} — ${isLocked ? t.comingSoon : t.openSubject}`}
                onClick={() => {
                  if (item.code === "biology") {
                    window.location.assign(`/ministerial-questions-for-nadia-al-nuamey?lang=${language}`);
                    return;
                  }
                  setSubject(item.code);
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
                data-home-tone={subjectTones[item.code]}
                className={`group flex min-h-36 min-w-0 flex-col items-start justify-between gap-3 rounded-2xl border p-3 text-start sm:rounded-3xl sm:p-4 ${isLocked ? "cursor-not-allowed border-border bg-card text-muted-foreground" : "home-illustrated-card focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"}`}>
                <span className="flex w-full items-start justify-between gap-2">
                  {isLocked ? <span className="grid size-10 place-items-center rounded-xl bg-muted"><Icon className="size-5" aria-hidden="true" /></span>
                    : <span className="w-10 sm:w-12"><FeatureIcon3D icon={Icon} /></span>}
                  {isLocked ? <Lock className="mt-1 size-4 shrink-0" aria-hidden="true" />
                    : <ArrowRight className="mt-1 size-4 shrink-0 rtl:rotate-180" aria-hidden="true" />}
                </span>
                <span className="min-w-0">
                  <span className="block break-words text-base font-black leading-tight sm:text-lg">{item[language]}</span>
                  <span className={`mt-1 block text-xs ${isLocked ? "" : "home-card-muted"}`}>
                    {isLocked ? t.comingSoon : `${formatter.format(chapterCount)} ${t.chaptersLabel}`}
                  </span>
                </span>
              </button>
            );
          })}
        </section>
      ) : chapterN === null ? (
        <section className="mx-auto mt-4 grid max-w-5xl gap-2.5 md:grid-cols-2" aria-label={t.chooseChapter}>
          {chapters.map((chapter) => {
            const count = bankQuestions(subject, chapter.n, language, isNadiaBank).length;
            const available = !chapter.locked && (fullExamGenerationEnabled || count > 0);
            return (
              <button key={chapter.n} type="button" disabled={!available}
                onClick={() => {
                  setChapterN(chapter.n);
                  requestAnimationFrame(() => questionHeading.current?.focus());
                }}
                className={`flex min-h-20 min-w-0 items-center gap-3 rounded-2xl border border-border bg-card p-3 text-start sm:p-4 ${available ? "hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary" : "cursor-not-allowed text-muted-foreground"}`}>
                <bdi className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-black tabular-nums ${available ? "bg-primary/10 text-primary" : "bg-muted"}`}>{formatter.format(chapter.n)}</bdi>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-bold leading-snug sm:text-base">{isArabic ? chapter.arTitle : chapter.title}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {count && available ? `${formatter.format(count)} ${t.questionsLabel}` : t.soon}
                  </span>
                </span>
                {available ? <ChevronRight className="size-4 shrink-0 text-primary rtl:rotate-180" aria-hidden="true" />
                  : <Lock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
              </button>
            );
          })}
        </section>
      ) : examOpen ? (
        <section className="max-w-3xl mx-auto mt-12 z-10 relative animate-fade-up">
          {examLoading ? (
            <div className="rounded-3xl p-14 border border-primary/40 bg-secondary/40 backdrop-blur text-center">
              <Loader2 className="w-10 h-10 mx-auto mb-4 text-primary animate-spin" />
              <p className="text-muted-foreground">{t.generating}</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
                <button
                  onClick={() => examChapter && generateExam(examChapter.subject, examChapter.n)}
                  className="h-10 px-4 rounded-xl border border-primary/40 bg-secondary/40 backdrop-blur text-sm text-foreground hover:border-primary transition-all inline-flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" /> {t.regenerate}
                </button>
                <button
                  onClick={() => setShowAnswers((v) => !v)}
                  className="h-10 px-4 rounded-xl border border-primary/40 bg-primary/10 text-sm text-primary hover:bg-primary/20 transition-all inline-flex items-center gap-2"
                >
                  <Eye className="w-4 h-4" /> {showAnswers ? t.hideAnswers : t.showAnswers}
                </button>
                <button
                  onClick={() => window.print()}
                  className="h-10 px-4 rounded-xl border border-white/10 bg-secondary/40 backdrop-blur text-sm text-foreground hover:border-primary/40 transition-all inline-flex items-center gap-2"
                >
                  <Printer className="w-4 h-4" /> {t.print}
                </button>
              </div>
              <article
                dir="rtl"
                className="rounded-3xl p-8 md:p-10 border border-primary/40 bg-white text-neutral-900 shadow-xl leading-loose whitespace-pre-wrap font-serif text-[15px] md:text-base print:border-0 print:shadow-none print:bg-white print:text-black"
                style={{ fontFamily: "'Amiri','Scheherazade New','Traditional Arabic',serif" }}
              >
                {examText}
              </article>
              {showAnswers && examAnswers && (
                <article
                  dir="rtl"
                  className="rounded-3xl p-8 md:p-10 border border-emerald-400/40 bg-emerald-50 text-neutral-900 shadow-xl leading-loose whitespace-pre-wrap font-serif text-[15px] md:text-base"
                  style={{ fontFamily: "'Amiri','Scheherazade New','Traditional Arabic',serif" }}
                >
                  <div className="text-emerald-700 font-bold mb-4 text-lg">{t.answersTitle}</div>
                  {examAnswers}
                </article>
              )}

              {/* Upload / Grading section */}
              <div className="rounded-3xl p-6 md:p-8 border border-primary/40 bg-secondary/40 backdrop-blur space-y-4 print:hidden">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                    <Upload className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">{t.uploadTitle}</h3>
                    <p className="text-xs text-muted-foreground">{t.uploadHint}</p>
                  </div>
                </div>

                <Textarea aria-label={t.typeAnswers}
                  value={studentText}
                  onChange={(e) => setStudentText(e.target.value)}
                  placeholder={t.typeAnswers}
                  className="min-h-[140px] rounded-2xl bg-background/60 border-white/10 text-base"
                  dir={language === "ar" ? "rtl" : "ltr"}
                />

                {studentImages.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {studentImages.map((src, i) => (
                      <div key={i} className="relative group aspect-square rounded-xl overflow-hidden border border-white/10">
                        <img src={src} alt={`answer ${i + 1}`} className="w-full h-full object-cover" />
                        <button
                          onClick={() => setStudentImages((prev) => prev.filter((_, idx) => idx !== i))}
                          className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-label="remove"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <label className="flex-1 h-11 rounded-xl border border-white/10 bg-background/60 text-foreground hover:border-primary/40 transition-all inline-flex items-center justify-center gap-2 cursor-pointer text-sm">
                    <ImagePlus className="w-4 h-4" /> {t.addImages}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        handleImagesSelected(e.target.files);
                        e.currentTarget.value = "";
                      }}
                    />
                  </label>
                  <button
                    onClick={submitGrading}
                    disabled={grading}
                    className="flex-1 h-11 rounded-xl bg-primary text-primary-foreground font-medium hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {grading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
                    {grading ? t.grading : t.submitForGrading}
                  </button>
                </div>
              </div>

              {gradeResult && (
                <div className="rounded-3xl p-6 md:p-8 border border-primary/40 bg-secondary/60 backdrop-blur space-y-5 print:hidden">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-bold text-foreground">{t.resultTitle}</h3>
                    <div className="text-right">
                      <div className="text-xs uppercase tracking-widest text-muted-foreground">{t.totalScore}</div>
                      <div className="text-3xl font-bold gradient-text">
                        {Math.round(Number(gradeResult.total) || 0)} / {Number(gradeResult.graded_out_of) || 100}
                      </div>
                    </div>
                  </div>

                  {gradeResult.overall_feedback && (
                    <div>
                      <div className="text-xs uppercase tracking-widest text-muted-foreground mb-1">{t.overallFeedback}</div>
                      <p className="text-foreground/90 leading-relaxed whitespace-pre-wrap">{gradeResult.overall_feedback}</p>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4">
                    {Array.isArray(gradeResult.strengths) && gradeResult.strengths.length > 0 && (
                      <div className="rounded-2xl p-4 border border-emerald-400/30 bg-emerald-500/10">
                        <div className="text-xs uppercase tracking-widest text-emerald-300 mb-2">{t.strengths}</div>
                        <ul className="list-disc ms-5 space-y-1 text-foreground/90 text-sm">
                          {gradeResult.strengths.map((s: string, i: number) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                    )}
                    {Array.isArray(gradeResult.improvements) && gradeResult.improvements.length > 0 && (
                      <div className="rounded-2xl p-4 border border-amber-400/30 bg-amber-500/10">
                        <div className="text-xs uppercase tracking-widest text-amber-300 mb-2">{t.improvements}</div>
                        <ul className="list-disc ms-5 space-y-1 text-foreground/90 text-sm">
                          {gradeResult.improvements.map((s: string, i: number) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>

                  {Array.isArray(gradeResult.per_question) && gradeResult.per_question.length > 0 && (
                    <div className="space-y-3">
                      <div className="text-xs uppercase tracking-widest text-muted-foreground">{t.perQuestion}</div>
                      {gradeResult.per_question.map((q: any) => (
                        <div key={q.n} className="rounded-2xl p-4 border border-white/10 bg-background/40">
                          <div className="flex items-center justify-between mb-2">
                            <div className="font-semibold text-foreground">
                              {language === "ar" ? `س${q.n}` : `Q${q.n}`}
                              {q.attempted === false && <span className="ms-2 text-xs text-muted-foreground">({t.notAttempted})</span>}
                            </div>
                            <div className="text-sm font-mono text-primary">{Math.round(Number(q.score) || 0)} / 20</div>
                          </div>
                          {q.feedback && <p className="text-sm text-foreground/85 leading-relaxed whitespace-pre-wrap">{q.feedback}</p>}
                          {q.corrections && (
                            <div className="mt-2 pt-2 border-t border-white/5">
                              <div className="text-xs uppercase tracking-widest text-emerald-400/80 mb-1">{t.correction}</div>
                              <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-wrap">{q.corrections}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        hasQuestionBank && current ? (
          <section className="mx-auto max-w-3xl space-y-3 sm:space-y-4">
            {(categoryOptions.size > 1 || questions.length > 1) && (
              <div className="flex min-w-0 flex-wrap items-end gap-2.5">
                {categoryOptions.size > 1 && (
                  <label className="min-w-0 flex-1 basis-40 text-xs font-bold text-muted-foreground">
                    {t.category}
                    <select value={selectedCategory ?? ""}
                      onChange={(event) => { setSelectedCategory(event.target.value || null); setQIndex(0); setReviewing(false); }}
                      className="mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-border bg-card px-2 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-primary">
                      <option value="">{t.allTopics} ({formatter.format(allQuestions.length)})</option>
                      {[...categoryOptions].map(([key, item]) => (
                        <option key={key} value={key}>{item[language]} ({formatter.format(item.count)})</option>
                      ))}
                    </select>
                  </label>
                )}
                {questions.length > 1 && (
                  <label className="min-w-0 basis-28 text-xs font-bold text-muted-foreground">
                    {t.jump}
                    <select value={qIndex} onChange={(event) => goToQuestion(Number(event.target.value))}
                      className="mt-1 block min-h-11 w-full rounded-xl border border-border bg-card px-2 text-sm tabular-nums text-foreground focus-visible:ring-2 focus-visible:ring-primary">
                      {questions.map((_, index) => <option key={index} value={index}>{formatter.format(index + 1)}</option>)}
                    </select>
                  </label>
                )}
              </div>
            )}
            {fullExamGenerationEnabled && subject && chapterN !== null && (
              <button type="button" onClick={() => generateExam(subject, chapterN)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-4 text-sm font-semibold text-primary">
                <GraduationCap aria-hidden="true" className="size-4" />{t.generateExam}
              </button>
            )}
            <article className="min-w-0 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-6">
              <div className="mb-4 space-y-2">
                <p className="text-sm font-bold tabular-nums text-primary">
                  {t.question} {formatter.format(qIndex + 1)} {t.of} {formatter.format(questions.length)}
                </p>
                <div role="progressbar" aria-label={t.question} aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={qIndex + 1}
                  className="h-1.5 overflow-hidden rounded-full bg-primary/15">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${((qIndex + 1) / questions.length) * 100}%` }} />
                </div>
              </div>
              <h2 ref={questionHeading} tabIndex={-1} className="scroll-mt-4 whitespace-pre-wrap break-words text-base font-semibold leading-relaxed text-foreground focus-visible:outline-none sm:text-lg">
                {current.q}
              </h2>
              <div className="mt-4 border-t border-border pt-1">
                <MinisterialExamSource question={current.q} verifiedSources={current.sources} language={language} />
              </div>
            </article>
            {reviewing ? (
              <>
                <div className={`grid gap-3 ${studentAnswer.trim() ? "md:grid-cols-2" : ""}`}>
                  <section aria-labelledby="ministerial-model-answer" className="min-w-0 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:p-5">
                    <h2 id="ministerial-model-answer" ref={answerHeading} tabIndex={-1} className="mb-2 scroll-mt-4 text-sm font-black text-primary focus-visible:outline-none">{t.modelAnswer}</h2>
                    <p className="whitespace-pre-wrap break-words leading-relaxed text-foreground">{current.a}</p>
                  </section>
                  {studentAnswer.trim() && (
                    <section className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5">
                      <h2 className="mb-2 text-sm font-bold text-muted-foreground">{t.yours}</h2>
                      <p className="whitespace-pre-wrap break-words leading-relaxed text-foreground">{studentAnswer}</p>
                    </section>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => toggleAnswer(false)}
                    className="min-h-12 rounded-xl border border-border bg-card px-2 py-2 text-sm font-bold text-foreground hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary">
                    {t.backToQuestion}
                  </button>
                  <button type="button"
                    onClick={() => {
                      if (qIndex < questions.length - 1) {
                        goToQuestion(qIndex + 1);
                        return;
                      }
                      backToChapters();
                    }}
                    className="min-h-12 rounded-xl bg-primary px-2 py-2 text-sm font-bold text-primary-foreground hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring">
                    {qIndex < questions.length - 1 ? t.nextQuestion : t.finish}
                  </button>
                </div>
              </>
            ) : (
              <>
                <label className="block rounded-2xl border border-border bg-card p-3 text-sm font-bold text-muted-foreground sm:p-4">
                  {t.draft}
                  <Textarea aria-label={t.typeAnswer}
                    value={studentAnswer}
                    onChange={(event) => {
                      const value = event.target.value;
                      setAnswers((drafts) => ({ ...drafts, [questionIndex]: value }));
                    }}
                    placeholder={t.typeAnswer}
                    className="mt-2 min-h-24 resize-y rounded-xl border-border bg-background text-base font-normal text-foreground"
                  />
                </label>
                <button type="button" onClick={() => toggleAnswer(true)}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring">
                  <Eye aria-hidden="true" className="size-4" />{t.showModelAnswer}
                </button>
                {!onCreateAccount && subject && chapterN !== null && solvedQuestion && <MinisterialPaperSolvedButton
                  key={solvedQuestion} language={language} subject={subject} chapter={chapterN} question={solvedQuestion} />}
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => goToQuestion(qIndex - 1)} disabled={qIndex === 0}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-2 text-sm font-bold text-foreground enabled:hover:border-primary/40 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-primary">
                    <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" />{t.prev}
                  </button>
                  <button type="button" onClick={() => goToQuestion(qIndex + 1)} disabled={qIndex >= questions.length - 1}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-2 text-sm font-bold text-foreground enabled:hover:border-primary/40 disabled:opacity-45 focus-visible:ring-2 focus-visible:ring-primary">
                    {t.next}<ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                  </button>
                </div>
              </>
            )}
          </section>
        ) : (
        <section className="max-w-3xl mx-auto mt-14 md:mt-20 z-10 relative animate-fade-up space-y-5">
          <div className="rounded-3xl p-10 border border-primary/40 bg-secondary/40 backdrop-blur text-center">
            <div className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center bg-primary/15">
              <ScrollText className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-2xl font-semibold text-foreground mb-2">{t.soon}</h3>
            <p className="text-muted-foreground">{t.soonBody}</p>
          </div>
          {fullExamGenerationEnabled && subject && chapterN !== null && (
            <button
              onClick={() => generateExam(subject, chapterN)}
              className="w-full rounded-3xl p-6 border border-primary/40 bg-primary/10 hover:bg-primary/20 transition-all inline-flex items-center gap-4"
            >
              <div className="w-12 h-12 rounded-2xl bg-primary/20 flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6 text-primary" />
              </div>
              <div className="flex-1 text-start">
                <div className="text-lg font-semibold text-foreground">{t.tryExam}</div>
                <div className="text-sm text-muted-foreground">{t.tryExamSub}</div>
              </div>
              <ArrowRight className="w-5 h-5 text-primary" />
            </button>
          )}
        </section>
        )
      )}
      {onCreateAccount && chapterN === null && (
        <div className="mx-auto mt-5 flex max-w-5xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-3 sm:px-4">
          <p className="text-sm text-muted-foreground">{isArabic ? "تگدر تتصفّح الأسئلة كزائر." : "You can browse questions as a guest."}</p>
          <button type="button" onClick={onCreateAccount} className="min-h-11 rounded-xl px-3 text-sm font-bold text-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary">
            {isArabic ? "إنشاء حساب / تسجيل الدخول" : "Create account / Sign in"}
          </button>
        </div>
      )}
    </main>
  );
};

export default MinisterialBank;
