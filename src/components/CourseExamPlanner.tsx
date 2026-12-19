import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Atom, BookOpen, CalendarClock, Dna, FlaskConical, GraduationCap, Languages, Lock, Moon, Sigma } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { missionsData } from "@/data/missions";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { Button } from "@/components/ui/button";
import {
  baghdadDate, courseChapterLabel, courseExamKey, courseSubjects, curriculumForTitle, fromLegacyPlan,
  isCourseChapterOpen, type CourseExam, type Curriculum,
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

export default function CourseExamPlanner({ language, onBack, onManage, onCourseExams }: {
  language: Curriculum;
  onBack: () => void;
  onManage?: () => void;
  onCourseExams: (subject: string, chapter: string, curriculum: Curriculum) => void;
}) {
  const ar = language === "ar";
  const [curriculum, setCurriculum] = useState<Curriculum>(language);
  const [subject, setSubject] = useState("physics");
  const [chapter, setChapter] = useState<string | null>(null);
  const [draft, setDraft] = useState<CourseExam[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [openingPdf, setOpeningPdf] = useState(false);
  const today = baghdadDate();
  const plan = useQuery({
    queryKey: ["custom-course-plan"],
    queryFn: async () => {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw authError ?? new Error("Sign-in required");
      const { data, error } = await plans().select("user_id,subjects,start_date,custom_exams").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      const { data: telegram } = await supabase.from("telegram_verifications").select("verified").eq("user_id", user.id).maybeSingle();
      return { userId: user.id, row: data, linked: telegram?.verified === true };
    },
  });
  const packs = useQuery({
    queryKey: [...questionBankQueryKey, "published"],
    queryFn: () => listQuestionBankSets(true),
    enabled: chapter !== null,
  });
  const saved = useMemo(() => {
    const row = plan.data?.row;
    return row?.custom_exams ?? (row ? fromLegacyPlan(row.subjects, row.start_date, language) : []);
  }, [plan.data, language]);
  const exams = draft ?? saved;
  const chapters = [...missionsData[subject].chapters].sort((a, b) => chapterOrder(a.key) - chapterOrder(b.key));
  const visiblePacks = packs.data?.filter(p => p.subject === subject && p.chapter_key === chapter && curriculumForTitle(p.title) === curriculum) ?? [];

  function pickCourse(next: string) {
    setSubject(next);
    setChapter(null);
  }

  function addExam(nextSubject: string, nextChapter: string) {
    const entry = { subject: nextSubject, chapter: nextChapter, curriculum, date: today, time: "21:00" };
    if (exams.some(e => courseExamKey(e) === courseExamKey(entry))) return;
    setDraft([...exams, entry]);
  }

  async function save() {
    if (!plan.data || saving) return;
    if (exams.some(e => !e.date || !e.time)) {
      toast.error(ar ? "حدد تاريخ ووقت كل امتحان." : "Choose a date and time for each exam.");
      return;
    }
    setSaving(true);
    try {
      const earliest = exams.map(e => e.date).sort()[0] ?? today;
      const { error } = await plans().upsert({ user_id: plan.data.userId, custom_exams: exams, subjects: [], start_date: earliest });
      if (error) throw error;
      await plan.refetch();
      setDraft(null);
      toast.success(ar ? "تثبّتت خطة امتحاناتك." : "Your exam plan is confirmed.");
    } catch {
      toast.error(ar ? "تعذّر تثبيت الخطة. جرّب مرة ثانية." : "Couldn't confirm your plan. Try again.");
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
        <Button variant="ghost" className="min-h-11" onClick={onBack}><ArrowLeft className="rtl:rotate-180" />{ar ? "رجوع" : "Back"}</Button>
        {onManage && <Button variant="outline" className="min-h-11" onClick={onManage}>{ar ? "إدارة محتوى الدورات" : "Manage course content"}</Button>}
      </div>
      <header data-home-tone="schedule" className="home-illustrated-card flex items-center justify-between gap-4 rounded-3xl border p-5">
        <div><h1 className="text-2xl font-black sm:text-3xl">{ar ? "دورات تميّزك" : "Tamayzak Courses"}</h1>
          <p className="mt-2 text-sm">{ar ? "اختَر فصولك ورتّب مواعيد امتحاناتك." : "Choose chapters and schedule your exams."}</p></div>
        <span className="w-16 shrink-0 sm:w-20"><FeatureIcon3D icon={GraduationCap} /></span>
      </header>
      <section aria-label={ar ? "المنهج والمواد" : "Curriculum and subjects"} className="space-y-3">
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="mb-2 font-bold">{ar ? "لغة المنهج" : "Curriculum language"}</legend>
          {(["ar", "en"] as const).map(value => <Button key={value} type="button" className="min-h-11" variant={curriculum === value ? "default" : "outline"} aria-pressed={curriculum === value} onClick={() => { setCurriculum(value); setChapter(null); }}>
            {value === "ar" ? "المنهج العربي" : "English curriculum"}
          </Button>)}
        </fieldset>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {courseSubjects.map(key => {
            const { icon, tone } = looks[key as keyof typeof looks];
            const selected = subject === key;
            return <button key={key} type="button" aria-pressed={selected} onClick={() => pickCourse(key)} data-home-tone={tone}
              className={`home-illustrated-card group flex min-h-20 items-center gap-2 rounded-2xl border p-2 text-start text-sm font-bold focus-visible:outline focus-visible:outline-2 ${selected ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
              <span className="w-8 shrink-0"><FeatureIcon3D icon={icon} /></span>{missionsData[key][language]}
            </button>;
          })}
        </div>
      </section>
      <section aria-label={missionsData[subject][language]} className="space-y-3">
        <h2 className="text-lg font-black">{missionsData[subject][language]}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {chapters.map(entry => {
            const available = isCourseChapterOpen(subject, entry.key, curriculum);
            return <article key={entry.key} data-home-tone={looks[subject as keyof typeof looks].tone} className="home-illustrated-card flex flex-col gap-3 rounded-2xl border p-4">
              <h3 className="font-bold">{entry[language]}</h3>
              {available ? <div className="mt-auto flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="secondary" className="min-h-11" onClick={() => setChapter(chapter === entry.key ? null : entry.key)} aria-expanded={chapter === entry.key}>{ar ? "عرض الامتحانات" : "View exams"}</Button>
                <Button type="button" size="sm" variant="secondary" className="min-h-11" disabled={!plan.data || exams.some(e => e.subject === subject && e.chapter === entry.key && e.curriculum === curriculum)} onClick={() => addExam(subject, entry.key)}>{ar ? "أضف للخطة" : "Add to plan"}</Button>
              </div> : <p className="flex items-center gap-2 text-sm"><Lock aria-hidden className="size-4" />Coming soon</p>}
            </article>;
          })}
        </div>
      </section>
      {chapter && <section className="space-y-3 rounded-2xl border border-border bg-card p-4" aria-live="polite">
        <h2 className="font-black">{chapters.find(x => x.key === chapter)?.[language]}</h2>
        {packs.isFetching ? <p>{ar ? "جاري تحميل الملفات…" : "Loading files…"}</p> : packs.isError ? <p>{ar ? "تعذّر تحميل الملفات." : "Couldn't load the files."}</p>
          : !visiblePacks.length && <p className="text-sm text-muted-foreground">{ar ? "ما مرفوعة ملفات PDF لهذا المنهج بعد." : "No PDFs have been uploaded for this curriculum yet."}</p>}
        {visiblePacks.map(pack => <article key={pack.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2">
          <p className="font-semibold" dir="auto">{pack.title}</p><div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={openingPdf} onClick={() => void openPdf(pack, "questions")}>{ar ? "ورقة الامتحان" : "Exam paper"}</Button>
            <Button type="button" variant="outline" disabled={openingPdf} onClick={() => void openPdf(pack, "answers")}>{ar ? "الأجوبة" : "Answer key"}</Button>
          </div>
        </article>)}
        <Button variant="outline" className="min-h-11" onClick={() => onCourseExams(subject, chapter, curriculum)}>{ar ? "امتحانات الدورة" : "Course exams"}</Button>
      </section>}
      <section className="space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
        <h2 className="flex items-center gap-2 text-lg font-black"><CalendarClock className="size-5 text-primary" />{ar ? "خطة امتحاناتي" : "My exam plan"}</h2>
        {plan.isPending ? <p role="status">{ar ? "دا نحمل خطتك…" : "Loading your plan…"}</p> : plan.isError ?
          <Button variant="outline" onClick={() => void plan.refetch()}>{ar ? "تعذّر تحميل الخطة. حاول مجدداً." : "Couldn't load the plan. Retry."}</Button> : <>
          <p className="text-sm text-muted-foreground">{plan.data?.linked
            ? (ar ? "يوصلك ملخص امتحانات اليوم عبر بوت تميّزك ابتداءً من ٧ صباحاً بتوقيت بغداد." : "Get your daily exam list from the Tamayzak bot starting at 7 AM Baghdad time.")
            : (ar ? "اربط حسابك ببوت تميّزك حتى توصلك تنبيهات الامتحانات." : "Link the Tamayzak bot to receive exam reminders.")}</p>
          {exams.length === 0 && <p className="text-sm">{ar ? "أضف امتحان من بطاقات الفصول أعلاه." : "Add an exam from the chapter cards above."}</p>}
          <fieldset disabled={saving} className="space-y-2">
            {exams.map((exam, index) => <div key={courseExamKey(exam)} className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-[1fr_10rem_8rem_auto] sm:items-end">
              <p className="self-center text-sm font-bold">{missionsData[exam.subject][language]} · {courseChapterLabel(exam, language)} · {exam.curriculum === "ar" ? "عربي" : "English"}</p>
              <label className="text-xs font-bold">{ar ? "التاريخ" : "Date"}<input className={field} type="date" value={exam.date} onChange={e => setDraft(exams.map((item, i) => i === index ? { ...item, date: e.target.value } : item))} /></label>
              <label className="text-xs font-bold">{ar ? "الوقت" : "Time"}<input className={field} type="time" value={exam.time} onChange={e => setDraft(exams.map((item, i) => i === index ? { ...item, time: e.target.value } : item))} /></label>
              <Button type="button" variant="ghost" className="min-h-11" onClick={() => setDraft(exams.filter((_, i) => i !== index))}>{ar ? "احذف" : "Remove"}</Button>
            </div>)}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" disabled={saving || (!draft && plan.data?.row?.custom_exams != null) || (!exams.length && !saved.length)} onClick={() => void save()}>{ar ? "ثبّت خطة الامتحانات" : "Confirm exam plan"}</Button>
            {draft && <Button type="button" variant="ghost" disabled={saving} onClick={() => setDraft(null)}>{ar ? "تراجع عن التعديلات" : "Discard changes"}</Button>}
          </div>
        </>}
      </section>
    </main>
  );
}
