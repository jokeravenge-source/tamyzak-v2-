import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Atom, BellRing, BookOpen, CalendarClock, Dna, FlaskConical, GraduationCap, Languages, Lock, Moon, Sigma } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { missionsData } from "@/data/missions";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { TelegramLinkCard } from "@/components/TelegramLinkCard";
import { Button } from "@/components/ui/button";
import {
  courseChapterLabel, courseExamKey, courseSubjects, curriculumForTitle, firstCourseExamDate, fromLegacyPlan,
  isCourseChapterOpen, isUnchangedCourseExam, thirdChapters, type CourseExam, type Curriculum,
} from "@/lib/courseSchedule";
import { getQuestionBankPdfUrl, listQuestionBankSets, questionBankQueryKey, type QuestionBankPdf, type QuestionBankSet } from "@/lib/questionBankPdfs";

const looks = {
  islamic: { icon: Moon, tone: "premium" }, arabic: { icon: BookOpen, tone: "league" },
  english: { icon: Languages, tone: "noura-contest" }, math: { icon: Sigma, tone: "points" },
  physics: { icon: Atom, tone: "continue" }, chemistry: { icon: FlaskConical, tone: "galaxy" },
  biology: { icon: Dna, tone: "quick-study" },
} as const;
const field = "min-h-11 min-w-0 w-full rounded-xl border border-input bg-background px-3 text-foreground";
const chapterOrder = (key: string) => Number(key.match(/-(\d+)$/)?.[1] ?? 99);

type Plan = { user_id: string; subjects: string[]; start_date: string; custom_exams: CourseExam[] | null };
type PlanStore = {
  from(name: "course_exam_plans"): {
    select(fields: string): { eq(key: "user_id", value: string): { maybeSingle(): Promise<{ data: Plan | null; error: Error | null }> } };
    upsert(plan: Plan): Promise<{ error: Error | null }>;
  };
};
const plans = () => (supabase as unknown as PlanStore).from("course_exam_plans");

export default function CourseExamPlanner({ language, userId, onBack, onManage, onCourseExams }: {
  language: Curriculum;
  userId?: string | null;
  onBack: () => void;
  onManage?: () => void;
  onCourseExams: (subject: string, chapter: string, curriculum: Curriculum) => void;
}) {
  const ar = language === "ar";
  const [curriculum, setCurriculum] = useState<Curriculum | null>(null);
  const [editing, setEditing] = useState(false);
  const [subject, setSubject] = useState<string | null>(null);
  const [chapter, setChapter] = useState<string | null>(null);
  const [draft, setDraft] = useState<CourseExam[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [openingPdf, setOpeningPdf] = useState(false);
  const [showTelegramSetup, setShowTelegramSetup] = useState<boolean | null>(null);
  const earliestDate = firstCourseExamDate();
  const dateMessage = ar ? "اختَر موعدًا من باچر فصاعدًا بتوقيت بغداد." : "Choose tomorrow or a later date, Baghdad time.";
  const plan = useQuery({
    queryKey: ["custom-course-plan", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || user?.id !== userId || !user) throw authError ?? new Error("Sign-in required");
      const { data, error } = await plans().select("user_id,subjects,start_date,custom_exams").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      const { data: telegram, error: telegramError } = await supabase.from("telegram_verifications").select("verified").eq("user_id", user.id).maybeSingle();
      return { userId: user.id, row: data, linked: telegramError ? null : telegram?.verified === true };
    },
  });
  const { refetch: refreshPlan } = plan;
  const telegramSetupOpen = showTelegramSetup ?? plan.data?.linked === false;
  const onTelegramConnected = useCallback(() => {
    setShowTelegramSetup(false);
    void refreshPlan();
  }, [refreshPlan]);
  const packs = useQuery({
    queryKey: [...questionBankQueryKey, "published"],
    queryFn: () => listQuestionBankSets(true),
    enabled: chapter !== null,
  });
  const saved = useMemo(() => {
    const row = plan.data?.row;
    return row?.custom_exams ?? (row ? fromLegacyPlan(row.subjects, row.start_date, language) : []);
  }, [plan.data, language]);
  const confirmed = Boolean(plan.data?.row?.custom_exams?.length);
  const persistedExams = plan.data?.row?.custom_exams ?? [];
  const setup = editing || !confirmed;
  const exams = draft ?? [];
  const selectedSubjects = [...new Set(saved.map(item => item.subject))].filter(item => courseSubjects.includes(item));
  const course = subject ? missionsData[subject] : null;
  const chapters = course ? [...course.chapters].sort((a, b) => chapterOrder(a.key) - chapterOrder(b.key)) : [];
  const subjectCurriculum = saved.find(item => item.subject === subject)?.curriculum ?? language;
  const visiblePacks = packs.data?.filter(p => p.subject === subject && p.chapter_key === chapter && curriculumForTitle(p.title) === subjectCurriculum) ?? [];

  function chooseCurriculum(next: Curriculum) {
    const previous = draft ?? saved;
    const unique = [...new Map(previous.map(exam => [exam.subject, exam])).values()];
    setDraft(unique.flatMap(exam => {
      const chaptersForSubject = thirdChapters[exam.subject];
      if (!chaptersForSubject?.length) return [];
      const nextChapter = chaptersForSubject.includes(exam.chapter) ? exam.chapter : chaptersForSubject[0];
      const nextExam = { ...exam, chapter: nextChapter, curriculum: next };
      return [nextExam.date < earliestDate && !isUnchangedCourseExam(nextExam, persistedExams)
        ? { ...nextExam, date: earliestDate } : nextExam];
    }));
    setCurriculum(next);
  }

  function pickCourse(next: string | null) {
    setSubject(next);
    setChapter(null);
  }

  function toggleSubject(nextSubject: string) {
    if (!curriculum) return;
    setDraft(exams.some(exam => exam.subject === nextSubject)
      ? exams.filter(exam => exam.subject !== nextSubject)
      : [...exams, { subject: nextSubject, chapter: thirdChapters[nextSubject][0], curriculum, date: firstCourseExamDate(), time: "21:00" }]);
  }

  function leave() {
    if (setup && curriculum) setCurriculum(null);
    else if (setup && editing) {
      setEditing(false);
      setDraft(null);
    } else if (subject) pickCourse(null);
    else onBack();
  }

  async function save() {
    if (!plan.data || saving || (!exams.length && !confirmed) || !curriculum) return;
    if (exams.some(e => !e.date || !e.time)) {
      toast.error(ar ? "حدد تاريخ ووقت كل امتحان." : "Choose a date and time for each exam.");
      return;
    }
    const minimum = firstCourseExamDate();
    if (exams.some(exam => exam.date < minimum && !isUnchangedCourseExam(exam, persistedExams))) {
      toast.error(dateMessage);
      return;
    }
    setSaving(true);
    try {
      const earliest = exams.map(e => e.date).sort()[0] ?? minimum;
      const { error } = await plans().upsert({ user_id: plan.data.userId, custom_exams: exams, subjects: [], start_date: earliest });
      if (error) throw error;
      const refreshed = await plan.refetch();
      if (refreshed.isError) throw refreshed.error;
      setDraft(null);
      setCurriculum(null);
      setEditing(false);
      pickCourse(null);
      toast.success(exams.length
        ? (ar ? "تثبّتت خطة امتحاناتك." : "Your exam plan is confirmed.")
        : (ar ? "انلغت خطة امتحاناتك." : "Your exam plan was cleared."));
    } catch (error) {
      const message = (error as { message?: string } | null)?.message;
      toast.error(message === "course_exam_date_too_early" ? dateMessage
        : (ar ? "تعذّر تثبيت الخطة. جرّب مرة ثانية." : "Couldn't confirm your plan. Try again."));
    } finally {
      setSaving(false);
    }
  }

  async function openPdf(pack: QuestionBankSet, kind: QuestionBankPdf) {
    if (openingPdf) return;
    setOpeningPdf(true);
    try {
      const url = await getQuestionBankPdfUrl(pack.id, kind);
      window.location.assign(url);
    } catch {
      toast.error(ar ? "تعذّر فتح الملف." : "Couldn't open the PDF.");
    } finally {
      setOpeningPdf(false);
    }
  }

  return (
    <main dir={ar ? "rtl" : "ltr"} className="mx-auto min-h-screen w-full max-w-6xl space-y-5 px-4 pb-28 pt-5 sm:px-6">
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="ghost" className="min-h-11" onClick={leave}><ArrowLeft className="rtl:rotate-180" />{ar ? "رجوع" : "Back"}</Button>
        {onManage && <Button variant="outline" className="min-h-11" onClick={onManage}>{ar ? "إدارة محتوى الدورات" : "Manage course content"}</Button>}
      </div>
      <header data-home-tone="schedule" className="home-illustrated-card flex items-center justify-between gap-4 rounded-3xl border p-5">
        <div><h1 className="text-2xl font-black sm:text-3xl">{ar ? "دورات تميّزك" : "Tamayzak Courses"}</h1>
          <p className="mt-2 text-sm">{ar ? "اختَر فصولك ورتّب مواعيد امتحاناتك." : "Choose chapters and schedule your exams."}</p></div>
        <span className="w-16 shrink-0 sm:w-20"><FeatureIcon3D icon={GraduationCap} /></span>
      </header>
      {!plan.data && (plan.isError
        ? <Button variant="outline" onClick={() => void plan.refetch()}>{ar ? "تعذّر تحميل الخطة. حاول مجدداً." : "Couldn't load the plan. Retry."}</Button>
        : <p role="status">{ar ? "دا نحمل خطتك…" : "Loading your plan…"}</p>)}
      {plan.data && setup && !curriculum && (
        <fieldset className="grid gap-3 rounded-3xl border border-border bg-card p-4 sm:grid-cols-2 sm:p-6">
          <legend className="px-2 text-lg font-black">{ar ? "اختَر المنهج أولاً" : "Choose your curriculum"}</legend>
          {(["ar", "en"] as const).map(value => <Button key={value} type="button" className="min-h-12" variant="outline" onClick={() => chooseCurriculum(value)}>
            {value === "ar" ? "المنهج العربي" : "English curriculum"}
          </Button>)}
        </fieldset>
      )}
      {plan.data && (!setup || curriculum) && <section aria-label={ar ? "المواد" : "Subjects"} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black">{setup ? (ar ? "اختَر مواد خطتك" : "Choose subjects for your plan") : (ar ? "مواد خطتي" : "My selected subjects")}</h2>
          {!setup && <Button type="button" variant="outline" className="min-h-11" onClick={() => { setDraft(null); setEditing(true); pickCourse(null); }}>{ar ? "عدّل الخطة" : "Edit plan"}</Button>}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {(setup ? courseSubjects : selectedSubjects).map(key => {
            const { icon, tone } = looks[key as keyof typeof looks];
            const selected = setup ? exams.some(exam => exam.subject === key) : subject === key;
            const scheduled = setup ? undefined : saved.find(exam => exam.subject === key);
            return <button key={key} type="button" aria-pressed={selected} disabled={saving}
              onClick={() => setup ? toggleSubject(key) : pickCourse(key)} data-home-tone={tone}
              className={`home-illustrated-card group flex min-h-20 items-center gap-2 rounded-2xl border p-2 text-start text-sm font-bold focus-visible:outline focus-visible:outline-2 ${selected ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
              <span className="w-8 shrink-0"><FeatureIcon3D icon={icon} /></span>
              <span className="min-w-0">{missionsData[key][language]}
                {scheduled && <bdi className="home-card-muted mt-1 block text-xs font-medium" dir="ltr">{scheduled.date} · {scheduled.time}</bdi>}
              </span>
            </button>;
          })}
        </div>
      </section>}
      {plan.data && <section aria-labelledby="course-telegram-title" className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex min-w-0 items-start gap-3">
            <BellRing aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <h2 id="course-telegram-title" className="font-black">{ar ? "تنبيهات الامتحانات على تيليجرام" : "Telegram exam reminders"}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {ar ? "البوت يدزلك رسالة خاصة بكل امتحانات اليوم ابتداءً من ٧ الصبح بتوقيت بغداد."
                  : "The bot sends one private message with that day’s exams, starting at 7 AM Baghdad time."}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {ar ? "ويوصلك تذكير خاص قبل كل امتحان بساعة." : "You also get a private reminder one hour before each exam."}
              </p>
              {plan.data.linked === false && <p className="mt-2 text-sm font-bold text-foreground">
                {ar ? "لازم تربط حسابك ببوت تميّزك حتى توصلك التنبيهات." : "Link your Telegram account to receive these reminders."}
              </p>}
            </div>
          </div>
          {plan.data.linked ? (
            <span role="status" className="rounded-full bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
              {ar ? "تيليجرام مرتبط" : "Telegram connected"}
            </span>
          ) : (
            <Button type="button" variant="outline" className="min-h-11" aria-expanded={telegramSetupOpen} aria-controls="course-telegram-setup"
              onClick={() => setShowTelegramSetup(!telegramSetupOpen)}>
              {telegramSetupOpen ? (ar ? "إخفاء خطوات الربط" : "Hide Telegram setup")
                : plan.data.linked === null ? (ar ? "تحقق من الربط" : "Check Telegram connection")
                : (ar ? "اربط تيليجرام" : "Link Telegram")}
            </Button>
          )}
        </div>
        <div id="course-telegram-setup" hidden={!telegramSetupOpen || plan.data.linked === true}>
          {telegramSetupOpen && !plan.data.linked && <TelegramLinkCard language={language} source="course-exams" onConnected={onTelegramConnected} />}
        </div>
      </section>}
      {!setup && course && subject && <section aria-label={course[language]} className="space-y-3">
        <h2 className="text-lg font-black">{course[language]}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {chapters.map(entry => {
            const available = isCourseChapterOpen(subject, entry.key);
            return <article key={entry.key} data-home-tone={looks[subject as keyof typeof looks].tone} className="home-illustrated-card flex flex-col gap-3 rounded-2xl border p-4">
              <h3 className="font-bold">{entry[language]}</h3>
              {available ? <Button type="button" size="sm" variant="secondary" className="min-h-11 self-start" onClick={() => setChapter(chapter === entry.key ? null : entry.key)} aria-expanded={chapter === entry.key}>{ar ? "عرض الامتحانات" : "View exams"}</Button>
                : <p className="flex items-center gap-2 text-sm"><Lock aria-hidden className="size-4" />Coming soon</p>}
            </article>;
          })}
        </div>
      </section>}
      {!setup && subject && chapter && <section className="space-y-3 rounded-2xl border border-border bg-card p-4" aria-live="polite">
        <h2 className="font-black">{chapters.find(x => x.key === chapter)?.[language]}</h2>
        {packs.isFetching ? <p>{ar ? "جاري تحميل الملفات…" : "Loading files…"}</p> : packs.isError ? <p>{ar ? "تعذّر تحميل الملفات." : "Couldn't load the files."}</p>
          : !visiblePacks.length && <p className="text-sm text-muted-foreground">{ar ? "ما مرفوعة ملفات PDF لهذا المنهج بعد." : "No PDFs have been uploaded for this curriculum yet."}</p>}
        {visiblePacks.map(pack => <article key={pack.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2">
          <p className="font-semibold" dir="auto">{pack.title}</p><div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={openingPdf} onClick={() => void openPdf(pack, "questions")}>{ar ? "ورقة الامتحان" : "Exam paper"}</Button>
            <Button type="button" variant="outline" disabled={openingPdf} onClick={() => void openPdf(pack, "answers")}>{ar ? "الأجوبة" : "Answer key"}</Button>
          </div>
        </article>)}
        <Button variant="outline" className="min-h-11" onClick={() => onCourseExams(subject, chapter, subjectCurriculum)}>{ar ? "امتحانات الدورة" : "Course exams"}</Button>
      </section>}
      {plan.data && setup && curriculum && <section className="space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-black"><CalendarClock className="size-5 text-primary" />{ar ? "خطة امتحاناتي" : "My exam plan"}</h2>
          {exams.length === 0 && <p className="text-sm">{ar ? "اختَر مادة من البطاقات أعلاه حتى تحدد موعد الامتحان." : "Choose a subject above to set its exam date."}</p>}
          {exams.length > 0 && <p id="course-exam-date-rule" className="text-sm text-muted-foreground">{dateMessage}</p>}
          <fieldset disabled={saving} className="space-y-2">
            {exams.map((exam, index) => <div key={courseExamKey(exam)} className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-[1fr_10rem_8rem_auto] sm:items-end">
              <p className="self-center text-sm font-bold">{missionsData[exam.subject][language]} · {courseChapterLabel(exam, language)} · {exam.curriculum === "ar" ? "عربي" : "English"}</p>
              <label className="text-xs font-bold">{ar ? "التاريخ" : "Date"}<input className={field} type="date" min={earliestDate}
                aria-describedby="course-exam-date-rule" value={exam.date} onChange={e => setDraft(exams.map((item, i) => i === index ? { ...item, date: e.target.value } : item))} /></label>
              <label className="text-xs font-bold">{ar ? "الوقت" : "Time"}<input className={field} type="time" value={exam.time} disabled={Boolean(exam.date && exam.date < earliestDate)}
                onChange={e => setDraft(exams.map((item, i) => i === index ? { ...item, time: e.target.value } : item))} /></label>
              <Button type="button" variant="ghost" className="min-h-11" onClick={() => setDraft(exams.filter((_, i) => i !== index))}>{ar ? "احذف" : "Remove"}</Button>
            </div>)}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" disabled={saving || (!exams.length && !confirmed)} onClick={() => void save()}>
              {!exams.length && confirmed ? (ar ? "إلغاء خطة الامتحانات" : "Clear exam plan")
                : (ar ? "ثبّت خطة الامتحانات" : "Confirm exam plan")}
            </Button>

          </div>
      </section>}
    </main>
  );
}
