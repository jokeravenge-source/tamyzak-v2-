import { MinisterialExamSource } from "@/components/MinisterialExamSource";
import { useMemo, useState } from "react";
import { useFeatureUsed } from "@/hooks/useFeatureUsed";
import { useCharacterPractice } from "@/hooks/useCharacterPractice";
import { ArrowLeft, ArrowRight, Lock, Sparkles, Atom, FlaskConical, Leaf, BookOpen, Languages as LangIcon, ScrollText, ChevronLeft, ChevronRight, Check, X, Moon, Sigma, Loader2, RefreshCw, Printer, Upload, GraduationCap, ImagePlus, Trash2, Eye } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { SUBJECTS_ORDER, getChaptersForSubject, type BankSubject } from "@/data/subjectChapters";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { awardAction } from "@/lib/unlocks";
import { recordMistake } from "@/lib/mistakes";
import PointsHint from "@/components/PointsHint";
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
import { recordTopicPractice, topicForQuestion } from "@/lib/topicMastery";
import { nadiaMinisterialChapters } from "@/lib/nadiaMinisterialQuestions";

const subjectIcons: Record<BankSubject, React.ComponentType<{ className?: string }>> = {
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

const subjectVisuals: Record<BankSubject, { color: string; soft: string; glow: string }> = {
  physics: { color: "#38bdf8", soft: "rgba(56,189,248,.14)", glow: "rgba(56,189,248,.25)" },
  chemistry: { color: "#a78bfa", soft: "rgba(167,139,250,.14)", glow: "rgba(167,139,250,.25)" },
  biology: { color: "#34d399", soft: "rgba(52,211,153,.14)", glow: "rgba(52,211,153,.23)" },
  english: { color: "#fb7185", soft: "rgba(251,113,133,.10)", glow: "rgba(251,113,133,.18)" },
  french: { color: "#60a5fa", soft: "rgba(96,165,250,.14)", glow: "rgba(96,165,250,.23)" },
  arabic: { color: "#f59e0b", soft: "rgba(245,158,11,.14)", glow: "rgba(245,158,11,.23)" },
  islamic: { color: "#2dd4bf", soft: "rgba(45,212,191,.10)", glow: "rgba(45,212,191,.18)" },
  math: { color: "#818cf8", soft: "rgba(129,140,248,.10)", glow: "rgba(129,140,248,.18)" },
};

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
    chooseChapter: "Choose a Chapter",
    soon: "Questions coming soon",
    soonBody: "Ministerial questions for this chapter will appear here.",
    question: "Question",
    of: "of",
    yourAnswer: "Your answer",
    typeAnswer: "Type your answer here...",
    review: "Review answer",
    checkAnswer: "Check answer with AI",
    checkingAnswer: "AI is checking your answer...",
    answerRequired: "Write your answer before checking it.",
    answerCheckError: "Could not check the answer. Please try again.",
    correctResult: "Correct answer",
    wrongResult: "Wrong answer",
    similarity: "Answer match",
    passRule: "90% or higher counts as correct.",
    feedback: "AI feedback",
    mistakesLabel: "What was wrong",
    missingLabel: "Missing points",
    tryAgain: "Try again",
    nextQuestion: "Next question",
    finish: "Finish",
    prev: "Previous",
    next: "Next",
    correct: "Correct answer",
    yours: "Your answer",
    noAnswer: "(no answer written)",
    backToQuestion: "Back to question",
    gotIt: "I got it right",
    gotItWrong: "I got it wrong",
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
    chooseChapter: "اختر الفصل",
    soon: "الأسئلة قريباً",
    soonBody: "ستظهر الأسئلة الوزارية لهذا الفصل هنا.",
    question: "سؤال",
    of: "من",
    yourAnswer: "إجابتك",
    typeAnswer: "اكتب إجابتك هنا...",
    review: "مراجعة الإجابة",
    checkAnswer: "تحقق من الإجابة بالذكاء الاصطناعي",
    checkingAnswer: "الذكاء الاصطناعي يدقق إجابتك...",
    answerRequired: "اكتب إجابتك أولاً قبل التحقق منها.",
    answerCheckError: "تعذّر التحقق من الإجابة، حاول مرة أخرى.",
    correctResult: "إجابة صحيحة",
    wrongResult: "إجابة خاطئة",
    similarity: "نسبة التطابق",
    passRule: "تُعد الإجابة صحيحة عند بلوغ 90% أو أكثر.",
    feedback: "ملاحظات الذكاء الاصطناعي",
    mistakesLabel: "مواضع الخطأ",
    missingLabel: "النقاط الناقصة",
    tryAgain: "حاول مرة أخرى",
    nextQuestion: "السؤال التالي",
    finish: "إنهاء",
    prev: "السابق",
    next: "التالي",
    correct: "الإجابة الصحيحة",
    yours: "إجابتك",
    noAnswer: "(لم تكتب إجابة)",
    backToQuestion: "العودة إلى السؤال",
    gotIt: "إجابتي صحيحة",
    gotItWrong: "إجابتي خاطئة",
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

type AnswerCheckResult = {
  similarity: number;
  isCorrect: boolean;
  threshold: number;
  feedback: string;
  matchedPoints: string[];
  missingPoints: string[];
  mistakes: { studentClaim: string; correction: string }[];
};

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
  const [checkingAnswer, setCheckingAnswer] = useState(false);
  const [answerChecks, setAnswerChecks] = useState<Record<number, AnswerCheckResult>>({});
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

  const back = () => {
    if (examOpen) {
      setExamOpen(false);
    } else if (reviewing) {
      setReviewing(false);
    } else if (chapterN !== null) {
      setChapterN(null);
      setSelectedCategory(null);
      setQIndex(0);
      setAnswers({});
      setAnswerChecks({});
      setCheckingAnswer(false);
    } else if (subject) {
      if (isNadiaBank) onBack();
      else setSubject(null);
    } else {
      onBack();
    }
  };

  const generateExam = async (subj: BankSubject, n: number) => {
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
  const nadiaChapter = isNadiaBank
    ? nadiaMinisterialChapters.find((chapter) => chapter.number === chapterN)
    : undefined;
  const allQuestions: readonly MinisterialQuestion[] = nadiaChapter
    ? [...(language === "ar" ? nadiaChapter.arabic : nadiaChapter.english)]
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
  const answerCheck = answerChecks[qIndex];
  useCharacterPractice(Boolean(subject) && chapterN !== null && (
    examOpen ? !examLoading && Boolean(examText) && !gradeResult : Boolean(current)
  ));

  const markQuestion = (correct: boolean) => {
    if (!subject || chapterN === null || !current) return;
    void recordTopicPractice({ subject, chapter: chapterN, question: current.q, context: current.a, source: "ministerial_bank", correct });
  };

  const checkCurrentAnswer = async () => {
    if (onCreateAccount) {
      setGuestPromptOpen(true);
      return;
    }
    const studentAnswer = (answers[qIndex] ?? "").trim();
    if (!current || !studentAnswer) {
      toast({ title: t.answerRequired, variant: "destructive" });
      return;
    }

    setCheckingAnswer(true);
    try {
      const { data, error } = await supabase.functions.invoke("check-ministerial-answer", {
        body: {
          question: current.q,
          modelAnswer: current.a,
          studentAnswer,
          language,
        },
      });

      if (error || data?.error) throw new Error(data?.error || error?.message);

      const similarity = Math.max(0, Math.min(100, Math.round(Number(data?.similarity) || 0)));
      const result: AnswerCheckResult = {
        similarity,
        isCorrect: similarity >= 90,
        threshold: 90,
        feedback: String(data?.feedback ?? ""),
        matchedPoints: Array.isArray(data?.matched_points) ? data.matched_points.map(String) : [],
        missingPoints: Array.isArray(data?.missing_points) ? data.missing_points.map(String) : [],
        mistakes: Array.isArray(data?.mistakes)
          ? data.mistakes.map((item: Record<string, unknown>) => ({
              studentClaim: String(item?.student_claim ?? ""),
              correction: String(item?.correction ?? ""),
            }))
          : [],
      };

      setAnswerChecks((checks) => ({ ...checks, [qIndex]: result }));
      setReviewing(true);
      markQuestion(result.isCorrect);

      if (!result.isCorrect) {
        const explanation = [
          result.feedback,
          ...result.missingPoints,
          ...result.mistakes.map((mistake) => `${mistake.studentClaim}: ${mistake.correction}`),
        ]
          .filter(Boolean)
          .join("\n");

        void recordMistake({
          source: "ministerial_questions",
          refId: `${subject ?? "unknown"}:${chapterN ?? 0}:${qIndex}`,
          question: current.q,
          subject,
          chapter: chapterN === null ? null : String(chapterN),
          language,
          correctAnswer: current.a,
          userAnswer: studentAnswer,
          explanation,
        });
      }
    } catch (error: any) {
      toast({
        title: t.answerCheckError,
        description: error?.message ?? "",
        variant: "destructive",
      });
    } finally {
      setCheckingAnswer(false);
    }
  };

  return (
    <main className="min-h-screen px-4 pb-20 pt-8 md:pt-12 relative overflow-hidden" dir={language === "ar" ? "rtl" : "ltr"}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[32rem] bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.16),transparent_65%)]" />
      <div className="pointer-events-none absolute top-40 -left-32 size-72 rounded-full bg-sky-500/10 blur-3xl" />
      <div className="pointer-events-none absolute top-80 -right-32 size-72 rounded-full bg-violet-500/10 blur-3xl" />

      <button
        onClick={back}
        aria-label="Back"
        className={`absolute top-6 z-20 w-11 h-11 rounded-2xl border border-border/70 bg-background/80 shadow-sm backdrop-blur-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-primary/40 hover:-translate-y-0.5 transition-all ${language === "ar" ? "right-4 md:right-8" : "left-4 md:left-8"}`}
      >
        <ArrowLeft className={`w-5 h-5 ${language === "ar" ? "rotate-180" : ""}`} />
      </button>

      <header className="text-center max-w-3xl mx-auto z-10 relative animate-fade-up pt-16 md:pt-12">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/20 bg-primary/10 backdrop-blur-xl mb-5 shadow-sm">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="text-xs font-semibold tracking-wide text-primary">{subject ? t.chooseChapter : t.libraryLabel}</span>
        </div>
        <h1 className="text-4xl md:text-6xl font-black tracking-tight text-foreground leading-[1.15] mb-4">
          {isNadiaBank
            ? (language === "ar" ? "الأسئلة الوزارية لنادية النعيمي" : "Ministerial Questions for Nadia Al-Nuaimy")
            : subject
              ? (language === "ar" ? subjectMeta?.ar : subjectMeta?.en)
              : t.title}
        </h1>
        <p className="text-muted-foreground text-sm md:text-lg max-w-xl mx-auto leading-relaxed">
          {isNadiaBank
            ? (language === "ar" ? "اختر الفصل وابدأ بحل الأسئلة مباشرة." : "Choose a chapter and start answering questions.")
            : subject ? t.chooseChapter : t.description}
        </p>
        {isNadiaBank && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
            <BookOpen className="h-4 w-4" />
            <span>{language === "ar" ? "إعداد ومصدر الأسئلة: نادية النعيمي" : "Questions prepared by Nadia Al-Nuaimy"}</span>
          </div>
        )}
        <p className="mt-4 flex justify-center">
          <PointsHint action="ministerial_set" language={language === "ar" ? "ar" : "en"} bonus />
        </p>
      </header>

      {onCreateAccount && chapterN === null && (
        <section className="max-w-3xl mx-auto mt-8 md:mt-10 px-4 z-10 relative">
          <div className="rounded-[28px] border border-primary/25 bg-card/85 backdrop-blur-xl p-5 sm:p-7 shadow-[0_22px_60px_-28px_hsl(var(--primary)/0.4)] text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_12px_30px_hsl(var(--primary)/0.28)]">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-foreground leading-snug">
              {language === "ar"
                ? "سجّل حسابك المجاني لتتابع تقدمك"
                : "Create your free account to keep your progress"}
            </h2>
            <p className="mt-2 text-sm sm:text-base leading-relaxed text-muted-foreground">
              {language === "ar"
                ? "أنشئ حسابًا أو سجّل الدخول لتجمع النقاط، وتحفظ أخطائك، وتستخدم التصحيح بالذكاء الاصطناعي."
                : "Create an account or sign in to earn points, save your mistakes, and use AI answer checking."}
            </p>
            <button
              type="button"
              onClick={onCreateAccount}
              className="group mt-5 inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-primary px-7 text-sm font-extrabold text-primary-foreground shadow-[0_12px_30px_hsl(var(--primary)/0.22)] transition hover:-translate-y-0.5 hover:bg-primary/90"
            >
              {language === "ar" ? "إنشاء حساب / تسجيل الدخول" : "Create account / Sign in"}
              <ArrowRight className={`h-4 w-4 transition-transform group-hover:translate-x-0.5 ${language === "ar" ? "rotate-180" : ""}`} />
            </button>
            <p className="mt-3 text-xs text-muted-foreground">
              {language === "ar"
                ? "أو تابع تصفّح الأسئلة بدون حساب."
                : "Or keep browsing the questions without an account."}
            </p>
          </div>
        </section>
      )}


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

      {(isNadiaBank || subject === "biology") && (
        <div className="fixed bottom-3 inset-x-0 z-30 flex justify-center pointer-events-none">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-background/90 backdrop-blur px-4 py-1.5 text-xs font-bold text-primary shadow-lg">
            <GraduationCap className="h-4 w-4" />
            <span>{language === "ar" ? "الأسئلة بإعداد الست نادية النعيمي" : "Questions by Ms. Nadia Al-Nuaimy"}</span>
          </div>
        </div>
      )}

      {!subject ? (
        <section className="max-w-6xl mx-auto mt-10 md:mt-14 grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5 z-10 relative">
          {SUBJECTS_ORDER.map((s, i) => {
            const Icon = subjectIcons[s.code];
            const visual = subjectVisuals[s.code];
            const isLocked = lockedSubjects.has(s.code);
            const chapterCount = s.code === "biology"
              ? nadiaMinisterialChapters.length
              : getChaptersForSubject(s.code).filter((chapter) => !chapter.locked).length;
            return (
              <button
                key={s.code}
                onClick={() => {
                  if (isLocked) return;
                  if (s.code === "biology") {
                    window.location.assign(`/ministerial-questions-for-nadia-al-nuamey?lang=${language}`);
                    return;
                  }
                  setSubject(s.code);
                }}
                disabled={isLocked}
                aria-label={`${language === "ar" ? s.ar : s.en} — ${isLocked ? t.comingSoon : t.openSubject}`}
                style={{ animationDelay: `${i * 70}ms` }}
                className={`group relative min-h-[184px] md:min-h-[218px] rounded-[1.75rem] p-4 md:p-5 border text-start overflow-hidden backdrop-blur-xl transition-all duration-300 animate-fade-up ${isLocked ? "border-border/60 bg-card/35 cursor-not-allowed" : "border-border/70 bg-card/75 cursor-pointer shadow-[0_12px_40px_-26px_rgba(0,0,0,.55)] hover:-translate-y-1.5 hover:border-transparent"}`}
              >
                <div
                  className={`absolute inset-0 transition-opacity duration-300 ${isLocked ? "opacity-25" : "opacity-60 group-hover:opacity-100"}`}
                  style={{ background: `linear-gradient(145deg, ${visual.soft}, transparent 58%)` }}
                />
                <div
                  className="absolute -end-10 -top-10 size-28 rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ background: visual.glow }}
                />
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center border border-white/10 shadow-inner" style={{ background: visual.soft, color: visual.color }}>
                    <Icon className="w-6 h-6 md:w-7 md:h-7" />
                  </div>

                  {isLocked ? (
                    <div className="size-9 rounded-full border border-border/70 bg-background/65 flex items-center justify-center">
                      <Lock className="w-4 h-4 text-muted-foreground" />
                    </div>
                  ) : (
                    <div className="size-9 rounded-full border border-border/70 bg-background/65 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <ArrowRight className={`w-4 h-4 ${language === "ar" ? "rotate-180" : ""}`} style={{ color: visual.color }} />
                    </div>
                  )}
                </div>
                <div className="relative z-10 mt-7 md:mt-9">
                  <h3 className={`text-lg md:text-xl font-bold ${isLocked ? "text-foreground/65" : "text-foreground"}`}>{language === "ar" ? s.ar : s.en}</h3>
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] md:text-xs">
                    <span className="size-1.5 rounded-full" style={{ background: isLocked ? "hsl(var(--muted-foreground))" : visual.color }} />
                    <span className={isLocked ? "text-muted-foreground" : "font-medium"} style={!isLocked ? { color: visual.color } : undefined}>
                      {isLocked ? t.comingSoon : `${chapterCount} ${t.chaptersLabel}`}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      ) : chapterN === null ? (
        <section className="max-w-6xl mx-auto mt-14 md:mt-20 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 z-10 relative">
          {chapters.map((c, i) => {
            const isAvailable = !c.locked;
            return (
              <button
                key={c.n}
                onClick={() => isAvailable && setChapterN(c.n)}
                disabled={c.locked}
                style={{ animationDelay: `${i * 70}ms` }}
                className={`group relative text-left rounded-3xl p-6 h-56 border backdrop-blur overflow-hidden transition-all duration-500 animate-fade-up ${
                  isAvailable
                    ? "border-primary/40 bg-secondary/40 hover:-translate-y-2 hover:border-primary cursor-pointer shadow-lg hover:shadow-[var(--shadow-glow)]"
                    : "border-white/5 bg-secondary/20 opacity-60 cursor-not-allowed"
                }`}
              >
                {isAvailable && (
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500" style={{ background: "var(--gradient-primary)", mixBlendMode: "overlay" }} />
                )}
                <div className="relative z-10 flex items-start justify-between">
                  <span className={`text-6xl font-bold font-mono leading-none ${isAvailable ? "gradient-text" : "text-muted-foreground/40"}`}>
                    {String(c.n).padStart(2, "0")}
                  </span>
                  {c.locked ? (
                    <Lock className="w-4 h-4 text-muted-foreground/60" />
                  ) : (
                    <ArrowRight className="w-5 h-5 text-primary group-hover:translate-x-1 transition-transform" />
                  )}
                </div>
                <div className="relative z-10 absolute bottom-6 left-6 right-6">
                  <h3 className={`text-lg font-semibold ${language === "ar" ? "text-center" : ""} ${isAvailable ? "text-foreground" : "text-muted-foreground"}`}>
                    {language === "ar" ? c.arTitle : c.title}
                  </h3>
                  {(isNadiaBank || subject === "biology") && (
                    <div className="mt-3 flex items-center justify-center gap-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-300">
                      <GraduationCap className="h-4 w-4" />
                      <span>{language === "ar" ? "نادية النعيمي" : "Nadia Al-Nuaimy"}</span>
                    </div>
                  )}
                  {c.subtitle && (
                    <p className={`mt-1 text-xs text-muted-foreground ${language === "ar" ? "text-center" : ""}`}>{c.subtitle}</p>
                  )}
                </div>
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
          reviewing && answerCheck ? (
            <section className="max-w-3xl mx-auto mt-12 z-10 relative animate-fade-up space-y-5">
              <div className="text-center text-xs uppercase tracking-[0.3em] text-muted-foreground">
                {t.question} {qIndex + 1} {t.of} {questions.length}
              </div>
              <div className="rounded-3xl p-6 md:p-8 border border-primary/40 bg-secondary/40 backdrop-blur">
                <p className="text-lg md:text-xl text-foreground leading-relaxed">{current.q}</p>
                <MinisterialExamSource question={current.q} verifiedSources={current.sources} language={language} />
              </div>
              <div className={`rounded-3xl p-6 md:p-8 border backdrop-blur ${answerCheck.isCorrect ? "border-emerald-400/40 bg-emerald-500/10" : "border-red-400/40 bg-red-500/10"}`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${answerCheck.isCorrect ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300"}`}>
                      {answerCheck.isCorrect ? <Check className="w-6 h-6" /> : <X className="w-6 h-6" />}
                    </div>
                    <div>
                      <h3 className={`text-lg font-bold ${answerCheck.isCorrect ? "text-emerald-300" : "text-red-300"}`}>
                        {answerCheck.isCorrect ? t.correctResult : t.wrongResult}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-1">{t.passRule}</p>
                    </div>
                  </div>
                  <div className={`text-end ${answerCheck.isCorrect ? "text-emerald-300" : "text-red-300"}`}>
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">{t.similarity}</div>
                    <div className="text-2xl font-black tabular-nums">{answerCheck.similarity}%</div>
                  </div>
                </div>
                <div className="mt-5 pt-5 border-t border-white/10">
                  <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-2">{t.feedback}</div>
                  <p className="text-foreground/90 leading-relaxed whitespace-pre-wrap">{answerCheck.feedback}</p>
                </div>
                {answerCheck.mistakes.length > 0 && (
                  <div className="mt-5">
                    <div className="text-xs uppercase tracking-[0.2em] text-red-300 mb-2">{t.mistakesLabel}</div>
                    <ul className="space-y-2">
                      {answerCheck.mistakes.map((mistake, index) => (
                        <li key={index} className="rounded-xl border border-red-400/20 bg-background/30 p-3 text-sm leading-relaxed">
                          {mistake.studentClaim && <span className="text-red-200">{mistake.studentClaim}</span>}
                          {mistake.studentClaim && mistake.correction && <span className="text-muted-foreground"> — </span>}
                          {mistake.correction && <span className="text-foreground/90">{mistake.correction}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {answerCheck.missingPoints.length > 0 && (
                  <div className="mt-5">
                    <div className="text-xs uppercase tracking-[0.2em] text-amber-300 mb-2">{t.missingLabel}</div>
                    <ul className="list-disc ms-5 space-y-1 text-sm text-foreground/90">
                      {answerCheck.missingPoints.map((point, index) => <li key={index}>{point}</li>)}
                    </ul>
                  </div>
                )}
              </div>
              <div className="rounded-3xl p-6 md:p-8 border border-emerald-400/30 bg-emerald-500/10 backdrop-blur">
                <div className="text-xs uppercase tracking-[0.25em] text-emerald-300 mb-2">{t.correct}</div>
                <p className="text-foreground/90 leading-relaxed whitespace-pre-wrap">{current.a}</p>
              </div>
              <div className="rounded-3xl p-6 md:p-8 border border-white/10 bg-secondary/40 backdrop-blur">
                <div className="text-xs uppercase tracking-[0.25em] text-muted-foreground mb-2">{t.yours}</div>
                <p className="text-foreground/80 leading-relaxed whitespace-pre-wrap">
                  {answers[qIndex]?.trim() ? answers[qIndex] : <span className="text-muted-foreground italic">{t.noAnswer}</span>}
                </p>
              </div>
              <button
                onClick={() => {
                  if (!answerCheck.isCorrect) {
                    setReviewing(false);
                    return;
                  }
                  if (qIndex < questions.length - 1) {
                    setQIndex((index) => index + 1);
                    setReviewing(false);
                    return;
                  }
                  setChapterN(null);
                  setQIndex(0);
                  setAnswers({});
                  setAnswerChecks({});
                  setReviewing(false);
                }}
                className={`w-full h-12 rounded-2xl font-semibold transition-all inline-flex items-center justify-center gap-2 ${answerCheck.isCorrect ? "bg-emerald-500 text-white hover:bg-emerald-400" : "border border-red-400/40 bg-red-500/10 text-red-300 hover:bg-red-500/20"}`}
              >
                {answerCheck.isCorrect ? <ChevronRight className={`w-4 h-4 ${language === "ar" ? "rotate-180" : ""}`} /> : <RefreshCw className="w-4 h-4" />}
                {answerCheck.isCorrect ? (qIndex < questions.length - 1 ? t.nextQuestion : t.finish) : t.tryAgain}
              </button>
            </section>
          ) : (
            <section className="max-w-3xl mx-auto mt-12 z-10 relative animate-fade-up space-y-5">
              {categoryOptions.size > 1 && (
                <div className="flex flex-wrap gap-2" aria-label={language === "ar" ? "تصنيفات الأسئلة" : "Question categories"}>
                  <button onClick={() => { setSelectedCategory(null); setQIndex(0); setReviewing(false); }}
                    className={`rounded-full border px-3 py-1.5 text-sm ${!selectedCategory ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary/40"}`}>
                    {language === "ar" ? "الكل" : "All"} ({allQuestions.length})
                  </button>
                  {[...categoryOptions].map(([key, item]) => (
                    <button key={key} onClick={() => { setSelectedCategory(key); setQIndex(0); setReviewing(false); }}
                      className={`rounded-full border px-3 py-1.5 text-sm ${selectedCategory === key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-secondary/40"}`}>
                      {language === "ar" ? item.ar : item.en} ({item.count})
                    </button>
                  ))}
                </div>
              )}
              {subject && chapterN !== null && (
                <button
                  onClick={() => generateExam(subject, chapterN)}
                  className="w-full rounded-2xl p-4 border border-primary/40 bg-primary/10 hover:bg-primary/20 transition-all inline-flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0 text-start">
                    <div className="text-sm font-semibold text-foreground">{t.generateExam}</div>
                    <div className="text-xs text-muted-foreground truncate">{t.generateExamSub}</div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-primary shrink-0" />
                </button>
              )}
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-muted-foreground">
                <span>{t.question} {qIndex + 1} {t.of} {questions.length}</span>
              </div>
              <div className="rounded-3xl p-6 md:p-8 border border-primary/40 bg-secondary/40 backdrop-blur">
                <p className="text-lg md:text-xl text-foreground leading-relaxed">{current.q}</p>
                <MinisterialExamSource question={current.q} verifiedSources={current.sources} language={language} />
              </div>
              <div>
                <label className="block text-sm text-muted-foreground mb-2">{t.yourAnswer}</label>
                <Textarea aria-label={t.typeAnswer}
                  value={answers[qIndex] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [qIndex]: e.target.value }))}
                  placeholder={t.typeAnswer}
                  className="min-h-[180px] rounded-2xl bg-secondary/40 backdrop-blur border-white/10 text-base"
                  dir={language === "ar" ? "rtl" : "ltr"}
                />
              </div>
              <button
                onClick={checkCurrentAnswer}
                disabled={checkingAnswer || !(answers[qIndex] ?? "").trim()}
                className="w-full min-h-12 rounded-2xl bg-primary px-4 py-3 text-primary-foreground font-medium hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {checkingAnswer ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {checkingAnswer ? t.checkingAnswer : t.checkAnswer}
              </button>
              <p className="text-center text-xs text-muted-foreground">{t.passRule}</p>
              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  onClick={() => setQIndex((i) => Math.max(0, i - 1))}
                  disabled={qIndex === 0}
                  className="flex-1 h-11 rounded-xl border border-white/10 bg-secondary/40 backdrop-blur text-foreground hover:border-primary/40 transition-all disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                >
                  <ChevronLeft className="w-4 h-4" /> {t.prev}
                </button>
                <button
                  onClick={() => setQIndex((i) => Math.min(questions.length - 1, i + 1))}
                  disabled={qIndex >= questions.length - 1}
                  className="flex-1 h-11 rounded-xl border border-white/10 bg-secondary/40 backdrop-blur text-foreground hover:border-primary/40 transition-all disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
                >
                  {t.next} <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          )
        ) : (
        <section className="max-w-3xl mx-auto mt-14 md:mt-20 z-10 relative animate-fade-up space-y-5">
          <div className="rounded-3xl p-10 border border-primary/40 bg-secondary/40 backdrop-blur text-center">
            <div className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center bg-primary/15">
              <ScrollText className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-2xl font-semibold text-foreground mb-2">{t.soon}</h3>
            <p className="text-muted-foreground">{t.soonBody}</p>
          </div>
          {subject && chapterN !== null && (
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
    </main>
  );
};

export default MinisterialBank;
