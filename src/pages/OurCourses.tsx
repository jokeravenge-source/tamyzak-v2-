import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, Upload, Plus, Trash2, Loader2, X, Zap, ImagePlus, GraduationCap, ExternalLink, CheckCircle2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import type { AppLanguage } from "@/components/LanguageGate";
import { supabase } from "@/integrations/supabase/client";
import CourseExamPlanner from "@/components/CourseExamPlanner";
import { courseSubjects, curriculumForTitle, thirdChapters, type Curriculum } from "@/lib/courseSchedule";
import { courseProgressQueryKey, matchCourseChapter } from "@/lib/courseProgressData";
import { missionsData } from "@/data/missions";

type Course = { id: string; titleAr: string; titleEn: string; descAr: string; descEn: string };
type ExamRow = { id: string; course_id: string; title: string; exam_path: string; created_at: string; chapter: string };
const makeCourse = (id: string): Course => ({
  id, titleAr: missionsData[id]?.ar ?? id, titleEn: missionsData[id]?.en ?? id, descAr: "", descEn: "",
});

// Admin-only tools remain separate from the student experience; the old
// Our Courses page, old five-day plan, lecture hubs and course cards are removed.
function CourseContentManager({ language, onBack }: { language: AppLanguage; onBack: () => void }) {
  const isAr = language === "ar";
  const [rows, setRows] = useState<ExamRow[]>([]);
  const [uploadFor, setUploadFor] = useState<Course | null>(null);
  const [manageFor, setManageFor] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  async function refresh() {
    setLoading(true);
    setFailed(false);
    try {
      const { data, error } = await supabase.from("course_exams").select("id,course_id,title,exam_path,created_at,chapter").order("created_at", { ascending: true });
      if (error) throw error;
      setRows(data ?? []);
    } catch { setFailed(true); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, []);
  async function deleteExam(exam: ExamRow) {
    if (!confirm(isAr ? "حذف هذا الامتحان؟" : "Delete this exam?")) return;
    const { data: answerPath } = await supabase.rpc("get_exam_answer_path", { _exam_id: exam.id });
    const paths = [exam.exam_path, ...(answerPath ? [answerPath] : [])];
    const { error } = await supabase.from("course_exams").delete().eq("id", exam.id);
    if (error) { toast.error(error.message); return; }
    await supabase.storage.from("course-exams").remove(paths);
    toast.success(isAr ? "تم الحذف" : "Deleted");
    await refresh();
  }
  return <main className="mx-auto max-w-4xl space-y-4 px-4 pb-28 pt-5" dir={isAr ? "rtl" : "ltr"}>
    <button onClick={onBack} className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3"><ArrowLeft className="size-4 rtl:rotate-180" />{isAr ? "رجوع" : "Back"}</button>
    <h1 className="text-2xl font-black">{isAr ? "إدارة امتحانات تميزك" : "Manage Tamayzak exams"}</h1>
    {loading ? <p role="status">{isAr ? "جاري التحميل…" : "Loading…"}</p> : failed ? <button onClick={() => void refresh()}>{isAr ? "تعذّر التحميل، حاول مجدداً." : "Couldn't load. Retry."}</button> :
      <div className="space-y-2">{courseSubjects.map(id => {
        const course = makeCourse(id);
        return <article key={id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
          <h2 className="font-bold">{isAr ? course.titleAr : course.titleEn}</h2>
          <div className="flex gap-2">
            <button onClick={() => setUploadFor(course)} className="min-h-11 rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground">{isAr ? "رفع امتحان" : "Upload exam"}</button>
            <button onClick={() => setManageFor(course)} className="min-h-11 rounded-lg border px-3 text-sm font-bold">{isAr ? "إدارة" : "Manage"} ({rows.filter(exam => exam.course_id === id).length})</button>
          </div>
        </article>;
      })}</div>}
    {uploadFor && <UploadModal course={uploadFor} isAr={isAr}
      existingChapters={[...new Set([...(thirdChapters[uploadFor.id] ?? []), ...rows.filter(exam => exam.course_id === uploadFor.id).map(exam => exam.chapter).filter(Boolean)])]}
      onClose={() => setUploadFor(null)} onDone={() => { setUploadFor(null); void refresh(); }} />}
    {manageFor && <ManageModal course={manageFor} isAr={isAr} exams={rows.filter(exam => exam.course_id === manageFor.id)}
      onClose={() => setManageFor(null)} onDelete={deleteExam} />}
  </main>;
}

export default function OurCourses({ language, userId, onBack }: { language: AppLanguage; userId?: string | null; onBack: () => void }) {
  const [admin, setAdmin] = useState(false);
  const [manage, setManage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [opened, setOpened] = useState<{ course: Course; exam: ExamRow; curriculum: Curriculum; freeMode: boolean } | null>(null);
  const queryClient = useQueryClient();
  const refreshProgress = () => { void queryClient.invalidateQueries({ queryKey: courseProgressQueryKey(userId) }); };
  useEffect(() => {
    let active = true;
    setAdmin(false);
    void supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
      if (active) setAdmin(Boolean(data));
    });
    return () => { active = false; };
  }, [userId]);

  async function openCourseExams(subject: string, chapter: string, curriculum: Curriculum, examId: string, freeMode: boolean) {
    if (loading) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.from("course_exams").select("id,course_id,title,exam_path,created_at,chapter")
        .eq("course_id", subject).eq("id", examId).single();
      if (error) throw error;
      if (!data || matchCourseChapter(subject, data.chapter, freeMode) !== chapter ||
        curriculumForTitle(data.title + (/en|english|إنكليزي|انكليزي|عربي/i.test(data.chapter) ? " " + data.chapter : "")) !== curriculum) throw new Error("Exam unavailable");
      setOpened({ course: makeCourse(subject), exam: data, curriculum, freeMode });
    } catch {
      toast.error(language === "ar" ? "تعذّر تحميل امتحان الدورة." : "Couldn't load the course exam.");
    } finally { setLoading(false); }
  }
  if (manage && admin) return <CourseContentManager language={language} onBack={() => { setManage(false); refreshProgress(); }} />;
  return <>
    <CourseExamPlanner language={language} userId={userId} onBack={onBack} onManage={admin ? () => setManage(true) : undefined} onCourseExams={openCourseExams} />
    {loading && <p role="status" className="sr-only">{language === "ar" ? "جاري تحميل الامتحان…" : "Loading exam…"}</p>}
    {opened && <CourseRunner key={opened.exam.id} course={opened.course} exams={[opened.exam]} isAr={opened.curriculum === "ar"} freeMode={opened.freeMode}
      onCompleted={refreshProgress} onClose={() => { setOpened(null); refreshProgress(); }} />}
  </>;
}

function UploadModal({
  course,
  isAr,
  existingChapters,
  onClose,
  onDone,
}: {
  course: Course;
  isAr: boolean;
  existingChapters: string[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [title, setTitle] = useState("");
  const [chapter, setChapter] = useState<string>(existingChapters[0] ?? "");
  const [newChapter, setNewChapter] = useState("");
  const [examFile, setExamFile] = useState<File | null>(null);
  const [ansFile, setAnsFile] = useState<File | null>(null);
  const [qCount, setQCount] = useState<number>(4);
  const [marks, setMarks] = useState<string[]>(["25", "25", "25", "25"]);
  const [busy, setBusy] = useState(false);
  const examRef = useRef<HTMLInputElement>(null);
  const ansRef = useRef<HTMLInputElement>(null);

  const setCount = (n: number) => {
    const c = Math.max(1, Math.min(30, Math.round(n || 1)));
    setQCount(c);
    const even = Math.round((100 / c) * 100) / 100;
    setMarks(Array.from({ length: c }, (_, i) => (marks[i] ?? String(even))));
  };
  const distributeEvenly = () => {
    const even = Math.round((100 / qCount) * 100) / 100;
    setMarks(Array.from({ length: qCount }, () => String(even)));
  };
  const marksNums = marks.slice(0, qCount).map((m) => Number(m) || 0);
  const marksTotal = Math.round(marksNums.reduce((a, b) => a + b, 0) * 100) / 100;

  const submit = async () => {
    const chapterFinal = (newChapter.trim() || chapter.trim() || "General");
    if (!title.trim() || !examFile || !ansFile) {
      toast.error(isAr ? "أكمل جميع الحقول" : "Fill all fields");
      return;
    }
    if (marksNums.some((m) => m <= 0)) {
      toast.error(isAr ? "حدد درجة صحيحة لكل سؤال" : "Set a valid mark for each question");
      return;
    }
    if (Math.abs(marksTotal - 100) > 0.5) {
      toast.error(isAr ? `مجموع الدرجات يجب أن يكون 100 (حالياً ${marksTotal})` : `Marks must total 100 (currently ${marksTotal})`);
      return;
    }
    if (examFile.type !== "application/pdf" || ansFile.type !== "application/pdf") {
      toast.error(isAr ? "الملفات يجب أن تكون PDF" : "Files must be PDFs");
      return;
    }
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const stamp = Date.now();
      const examPath = `${course.id}/${stamp}-exam.pdf`;
      const ansPath = `${course.id}/${stamp}-answer.pdf`;
      const up1 = await supabase.storage.from("course-exams").upload(examPath, examFile, { contentType: "application/pdf" });
      if (up1.error) throw up1.error;
      const up2 = await supabase.storage.from("course-exams").upload(ansPath, ansFile, { contentType: "application/pdf" });
      if (up2.error) throw up2.error;
      const { error } = await supabase.from("course_exams").insert({
        course_id: course.id,
        title: title.trim(),
        chapter: chapterFinal,
        exam_path: examPath,
        answer_path: ansPath,
        question_count: qCount,
        question_marks: marksNums,
        created_by: user.id,
      });
      if (error) throw error;
      toast.success(isAr ? "تم رفع الامتحان" : "Exam uploaded");
      onDone();
    } catch (e: any) {
      toast.error(e.message ?? "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        dir={isAr ? "rtl" : "ltr"}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-card border border-border shadow-2xl p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">
            {isAr ? `رفع امتحان - ${course.titleAr}` : `Add exam - ${course.titleEn}`}
          </h3>
          <button aria-label="Close / إغلاق" onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-secondary flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block text-xs font-semibold mb-1">{isAr ? "عنوان الامتحان" : "Exam title"}</label>
        <input aria-label={isAr ? "مثال: امتحان الفصل 1" : "e.g. Chapter 1 exam"}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          placeholder={isAr ? "مثال: امتحان الفصل 1" : "e.g. Chapter 1 exam"}
          className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm mb-3"
        />

        <label className="block text-xs font-semibold mb-1">{isAr ? "الفصل" : "Chapter"}</label>
        {existingChapters.length > 0 && (
          <select
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm mb-2"
          >
            {existingChapters.map((ch) => (
              <option key={ch} value={ch}>{ch}</option>
            ))}
          </select>
        )}
        <input aria-label={isAr ? "أو أضف فصلاً جديداً" : "Or add a new chapter"}
          value={newChapter}
          onChange={(e) => setNewChapter(e.target.value)}
          maxLength={80}
          placeholder={isAr ? "أو أضف فصلاً جديداً" : "Or add a new chapter"}
          className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm mb-3"
        />

        <label className="block text-xs font-semibold mb-1">{isAr ? "ملف الامتحان (PDF)" : "Exam PDF"}</label>
        <button
          type="button"
          onClick={() => examRef.current?.click()}
          className="w-full h-10 px-3 rounded-lg border border-dashed border-border bg-background text-sm flex items-center gap-2 mb-3 hover:bg-secondary/40"
        >
          <Upload className="w-4 h-4" />
          <span className="truncate">{examFile?.name ?? (isAr ? "اختر ملف PDF" : "Choose PDF")}</span>
        </button>
        <input ref={examRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => setExamFile(e.target.files?.[0] ?? null)} />

        <label className="block text-xs font-semibold mb-1">{isAr ? "ورقة الإجابة الصحيحة (PDF)" : "Answer key PDF"}</label>
        <button
          type="button"
          onClick={() => ansRef.current?.click()}
          className="w-full h-10 px-3 rounded-lg border border-dashed border-border bg-background text-sm flex items-center gap-2 mb-4 hover:bg-secondary/40"
        >
          <Upload className="w-4 h-4" />
          <span className="truncate">{ansFile?.name ?? (isAr ? "اختر ملف PDF" : "Choose PDF")}</span>
        </button>
        <input ref={ansRef} type="file" accept="application/pdf" className="hidden" onChange={(e) => setAnsFile(e.target.files?.[0] ?? null)} />

        <label className="block text-xs font-semibold mb-1">{isAr ? "عدد الأسئلة" : "Number of questions"}</label>
        <input
          type="number"
          min={1}
          max={30}
          value={qCount}
          onChange={(e) => setCount(Number(e.target.value))}
          className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm mb-3"
        />

        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-semibold">{isAr ? "درجة كل سؤال" : "Marks per question"}</label>
          <button type="button" onClick={distributeEvenly} className="text-[11px] font-semibold text-primary hover:underline">
            {isAr ? "توزيع متساوٍ" : "Distribute evenly"}
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2 mb-1">
          {Array.from({ length: qCount }, (_, i) => (
            <div key={i} className="flex items-center gap-1">
              <span className="text-[11px] text-muted-foreground w-6 shrink-0">{isAr ? `س${i + 1}` : `Q${i + 1}`}</span>
              <input
                type="number"
                min={0}
                step="0.5"
                value={marks[i] ?? ""}
                onChange={(e) => setMarks((prev) => { const n = [...prev]; n[i] = e.target.value; return n; })}
                className="w-full h-9 px-2 rounded-lg border border-border bg-background text-sm"
              />
            </div>
          ))}
        </div>
        <p className={`text-[11px] mb-3 ${Math.abs(marksTotal - 100) > 0.5 ? "text-destructive" : "text-muted-foreground"}`}>
          {isAr ? `المجموع: ${marksTotal} / 100` : `Total: ${marksTotal} / 100`}
        </p>

        <p className="text-[11px] text-muted-foreground mb-3">
          {isAr
            ? "سيستخدم الذكاء الاصطناعي ورقة الإجابة كمرجع لتصحيح أوراق الطلاب تلقائياً."
            : "AI will use the answer key as reference for automatic grading."}
        </p>

        <button
          onClick={submit}
          disabled={busy}
          className="w-full h-10 rounded-xl bg-primary text-primary-foreground font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          {isAr ? "رفع" : "Upload"}
        </button>
      </div>
    </div>
  );
}

function ManageModal({
  course,
  isAr,
  exams,
  onClose,
  onDelete,
}: {
  course: Course;
  isAr: boolean;
  exams: ExamRow[];
  onClose: () => void;
  onDelete: (e: ExamRow) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        dir={isAr ? "rtl" : "ltr"}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-card border border-border shadow-2xl p-5 max-h-[80vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">
            {isAr ? `امتحانات ${course.titleAr}` : `${course.titleEn} exams`}
          </h3>
          <button aria-label="Close / إغلاق" onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-secondary flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>
        {exams.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">
            {isAr ? "لا توجد امتحانات بعد" : "No exams yet"}
          </p>
        ) : (
          <div className="space-y-4">
            {Array.from(new Set(exams.map((e) => e.chapter || "General"))).map((ch) => (
              <div key={ch}>
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">{ch}</div>
                <ul className="space-y-2">
                  {exams.filter((e) => (e.chapter || "General") === ch).map((e) => (
                    <li key={e.id} className="flex items-center gap-2 p-3 rounded-lg border border-border bg-background">
                      <FileText className="w-4 h-4 text-primary shrink-0" />
                      <span className="flex-1 text-sm font-medium truncate">{e.title}</span>
                      <button
                        onClick={() => onDelete(e)}
                        className="w-8 h-8 rounded-lg hover:bg-destructive/10 text-destructive flex items-center justify-center"
                        title={isAr ? "حذف" : "Delete"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


function CourseRunner({
  course,
  isAr,
  freeMode,
  exams,
  onClose,
  onCompleted,
}: {
  course: Course;
  isAr: boolean;
  exams: ExamRow[];
  freeMode: boolean;
  onClose: () => void;
  onCompleted: () => void;
}) {
  const [selected, setSelected] = useState<ExamRow | null>(exams[0] ?? null);
  const [examUrl, setExamUrl] = useState<string | null>(null);
  const [completed, setCompleted] = useState<Record<string, { score: number | null; out_of: number | null }>>({});
  const [studentImages, setStudentImages] = useState<string[]>([]);
  const [markingComplete, setMarkingComplete] = useState(false);
  const [tgUsername, setTgUsername] = useState("");
  const [humanReason, setHumanReason] = useState("");
  const [sendingHuman, setSendingHuman] = useState(false);
  const [humanSent, setHumanSent] = useState(false);
  const [routedSubject, setRoutedSubject] = useState<string>("");
  const [groupOverride, setGroupOverride] = useState<"physics" | "chemistry" | "biology" | "math" | "">("");
  const [checking, setChecking] = useState(false);
  const [aiReview, setAiReview] = useState<any | null>(null);
  const [aiNotesText, setAiNotesText] = useState("");

  const prepareImageForGrading = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const original = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) { resolve(original); return; }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.78) || original);
      };
      img.onerror = () => resolve(original);
      img.src = original;
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

  useEffect(() => {
    if (!selected) { setExamUrl(null); return; }
    (async () => {
      const { data } = await supabase.storage.from("course-exams").createSignedUrl(selected.exam_path, 3600);
      setExamUrl(data?.signedUrl ?? null);
    })();
    setStudentImages([]);
    setHumanSent(false);
    setAiReview(null);
    setAiNotesText("");
  }, [selected]);

  // Which exams of this course the student already finished.
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await (supabase as any)
        .from("course_exam_completions")
        .select("exam_id, score, graded_out_of")
        .eq("user_id", user.id);
      const map: Record<string, { score: number | null; out_of: number | null }> = {};
      ((data ?? []) as any[]).forEach((r) => {
        map[r.exam_id] = { score: r.score === null ? null : Number(r.score), out_of: r.graded_out_of === null ? null : Number(r.graded_out_of) };
      });
      setCompleted(map);
    })();
  }, [course.id]);

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const next: string[] = [];
    for (const file of Array.from(files).slice(0, 10)) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error(isAr ? "إحدى الصور كبيرة جداً (الحد 5MB)" : "Image too large (max 5MB)");
        continue;
      }
      const dataUrl = await prepareImageForGrading(file);
      next.push(dataUrl);
    }
    setStudentImages((prev) => [...prev, ...next].slice(0, 10));
    setAiReview(null);
    setAiNotesText("");
  };

  const notesFromReview = (r: any): string => {
    const lines: string[] = [];
    if (r?.overall_feedback) lines.push(String(r.overall_feedback));
    if (Array.isArray(r?.per_question)) {
      r.per_question.forEach((q: any) => {
        const parts = [q?.feedback, q?.corrections].filter(Boolean).join(" — ");
        if (parts) lines.push(`${isAr ? "س" : "Q"}${q?.n}: ${parts}`);
      });
    }
    return lines.join("\n").slice(0, 3000);
  };

  const saveCompletion = async (exam: ExamRow) => {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (!user || authError) throw authError ?? new Error("Not signed in");
    const { error } = await supabase.from("course_exam_completions").insert({
      user_id: user.id, exam_id: exam.id, course_id: course.id,
    });
    if (error && error.code !== "23505") throw error;
    setCompleted(current => current[exam.id] ? current : { ...current, [exam.id]: { score: null, out_of: null } });
    onCompleted();
  };
  const markComplete = async () => {
    if (!selected || markingComplete || completed[selected.id]) return;
    if (!confirm(freeMode ? (isAr ? "هل حللت الامتحان؟" : "Have you solved the exam?")
      : (isAr ? "هل حللت الامتحان؟ سيُفتح الامتحان التالي بنفس المادة بعد 48 ساعة." : "Have you solved the exam? The next exam in this subject unlocks in 48 hours."))) return;
    setMarkingComplete(true);
    try {
      await saveCompletion(selected);
      toast.success(isAr ? "تم إكمال الامتحان" : "Exam completed");
    } catch (e: any) {
      toast.error(e?.message === "course_exam_cooldown" ? (isAr ? "الامتحان ليس متاحاً بعد." : "This exam is not available yet.") : (isAr ? "تعذّر حفظ الإكمال." : "Couldn't save completion."));
    } finally { setMarkingComplete(false); }
  };

  /** Step 1: the AI reviews the paper and shows the student their mistakes (no score). */
  const checkWithAi = async () => {
    if (!selected) return;
    if (!studentImages.length) {
      toast.error(isAr ? "ارفع صور ورقتك أولاً" : "Upload photos of your answer first");
      return;
    }
    setChecking(true);
    try {
      const { data, error } = await supabase.functions.invoke("grade-course-exam", {
        body: {
          examId: selected.id,
          examPath: selected.exam_path,
          studentImages,
          examTitle: selected.title,
          language: isAr ? "ar" : "en",
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setAiReview(data);
      setAiNotesText(notesFromReview(data));
    } catch (e: any) {
      let msg = e?.message ?? (isAr ? "تعذّر التحقق" : "Check failed");
      // supabase.functions.invoke hides the response body behind a generic
      // "non-2xx status code" message — read the real reason out of it.
      try {
        const res = (e as any)?.context;
        if (res && typeof res.json === "function") {
          const body = await res.clone().json();
          if (body?.error) msg = String(body.error);
        }
      } catch { /* keep generic message */ }
      toast.error(msg);
    } finally {
      setChecking(false);
    }
  };

  const getMyDegree = async () => {
    if (!selected) return;
    if (!studentImages.length) {
      toast.error(isAr ? "ارفع صور ورقتك أولاً" : "Upload photos of your answer first");
      return;
    }
    const uname = tgUsername.trim().replace(/^@+/, "");
    if (!/^[A-Za-z0-9_]{4,32}$/.test(uname)) {
      toast.error(isAr ? "اسم مستخدم تيليغرام غير صالح" : "Invalid Telegram username");
      return;
    }
    setSendingHuman(true);
    try {
      const aiNotes = aiNotesText;
      const { data, error } = await supabase.functions.invoke("send-to-human-grader", {
        body: {
          telegramUsername: uname,
          subject: isAr ? `دورات تميزك - ${course.titleAr}` : `Tamayzak Courses - ${course.titleEn}`,
          subjectCode: groupOverride || course.id,
          chapter: selected.title,
          studentImages,
          examId: selected.id,
          answerFilename: `${selected.title} - answer`,
          aiNotes,
          reason: humanReason.trim(),
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setHumanSent(true);
      setRoutedSubject((data as any)?.routed ? String((data as any)?.subjectCode ?? "") : "");
      await saveCompletion(selected);
      toast.success(isAr ? "تم الإرسال إلى المدرّس" : "Sent to the human grader");
    } catch (e: any) {
      toast.error(e?.message ?? (isAr ? "تعذّر الإرسال" : "Send failed"));
    } finally {
      setSendingHuman(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto" dir={isAr ? "rtl" : "ltr"}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={selected ? () => setSelected(null) : onClose}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-border bg-card text-sm font-medium hover:bg-secondary"
          >
            <ArrowLeft className={`w-4 h-4 ${isAr ? "rotate-180" : ""}`} />
            {isAr ? "رجوع" : "Back"}
          </button>
          <button aria-label="Close / إغلاق" onClick={onClose} className="w-9 h-9 rounded-lg hover:bg-secondary flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mb-6">
          <div className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-primary/80 mb-1">
            <Zap className="w-3.5 h-3.5" />
            {isAr ? "دورة" : "Course"}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold">{isAr ? course.titleAr : course.titleEn}</h1>
          <p className="mt-1 text-muted-foreground text-sm">{isAr ? course.descAr : course.descEn}</p>
        </div>

        {!selected ? (
          <>
            {exams.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-10 text-center text-muted-foreground">
              {isAr ? "لا توجد امتحانات بعد لهذه الدورة." : "No exams available for this course yet."}
            </div>
          ) : (
            <div className="space-y-6">
              {Array.from(new Set(exams.map((e) => e.chapter || "General"))).map((ch) => (
                <section key={ch}>
                  <h2 className="text-sm font-bold uppercase tracking-widest text-primary/80 mb-3 border-b border-border pb-2">
                    {ch}
                  </h2>
                  <ul className="space-y-3">
                    {exams.filter((e) => (e.chapter || "General") === ch).map((e) => (
                      <li key={e.id} className={`rounded-2xl border p-4 flex flex-wrap items-center gap-3 ${completed[e.id] ? "border-primary/40 bg-primary/5" : "border-border bg-card"}`}>
                        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          {completed[e.id] ? <CheckCircle2 className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                        </div>
                        <div className="flex-1 min-w-[140px]">
                          <div className="font-semibold flex items-center gap-2 flex-wrap">
                            {e.title}
                            {completed[e.id] && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                {isAr ? "مكتمل" : "Completed"}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {new Date(e.created_at).toLocaleDateString(isAr ? "ar" : "en")}
                          </div>
                        </div>
                        <button
                          onClick={() => setSelected(e)}
                          className={`h-9 px-4 rounded-lg text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 ${completed[e.id] ? "border border-border bg-card" : "bg-primary text-primary-foreground"}`}
                        >
                          <GraduationCap className="w-4 h-4" />
                          {completed[e.id] ? (isAr ? "إعادة الحل" : "Retake") : (isAr ? "حلّ وصحّح" : "Solve & grade")}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            )}
          </>
        ) : (
          <div className="space-y-5">
            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              <div className="flex items-center gap-3 p-4 border-b border-border">
                <FileText className="w-5 h-5 text-primary shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">{selected.title}</div>
                  <div className="text-xs text-muted-foreground">
                    {isAr ? "اقرأ الامتحان أدناه، حلّه على ورقة، ثم ارفع الصور." : "Read the exam below, solve on paper, then upload photos."}
                  </div>
                </div>
                {examUrl && (
                  <button
                    onClick={async () => {
                      try {
                        const filename = `${selected.title}.pdf`;
                        const { data, error } = await supabase.storage
                          .from("course-exams")
                          .createSignedUrl(selected.exam_path, 300, { download: filename });
                        if (error || !data?.signedUrl) throw error ?? new Error("download failed");
                        const a = document.createElement("a");
                        a.href = data.signedUrl;
                        a.download = filename;
                        a.rel = "noopener";
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                      } catch (e: any) {
                        toast.error(e?.message ?? (isAr ? "تعذّر التحميل" : "Download failed"));
                      }
                    }}
                    className="h-9 px-3 rounded-lg border border-border bg-secondary text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-secondary/70"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {isAr ? "تحميل PDF" : "Download PDF"}
                  </button>
                )}
              </div>
              {examUrl ? (
                <object data={examUrl} type="application/pdf" className="w-full h-[70vh] bg-muted">
                  <iframe src={examUrl} title={selected.title} className="w-full h-[70vh]" />
                </object>
              ) : (
                <div className="h-40 flex items-center justify-center text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  {isAr ? "جاري تحميل الامتحان..." : "Loading exam..."}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div><p className="font-bold">{completed[selected.id] ? (isAr ? "تم إكمال الامتحان" : "Exam completed") : (isAr ? "بعد ما تحل الامتحان بالدفتر" : "After solving the exam on paper")}</p>
              <p className="text-xs text-muted-foreground">{freeMode ? (isAr ? "تگدر تحل أي امتحان ثاني مباشرة." : "You can choose any other exam immediately.") : (isAr ? "الامتحان التالي بنفس المادة يفتح بعد يومين من الإكمال." : "The next exam in this subject unlocks 48 hours after completion.")}</p></div>
              <button type="button" disabled={markingComplete || Boolean(completed[selected.id])} onClick={() => void markComplete()} className="min-h-11 rounded-xl bg-primary px-4 font-bold text-primary-foreground disabled:opacity-60">
                {completed[selected.id] ? (isAr ? "مكتمل" : "Completed") : markingComplete ? (isAr ? "جاري الحفظ…" : "Saving…") : (isAr ? "أكملت الامتحان" : "I've completed the exam")}
              </button>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold">{isAr ? "ارفع صور إجابتك" : "Upload your answer photos"}</div>
                  <div className="text-xs text-muted-foreground">{isAr ? "حتى 10 صور، 5MB لكل صورة." : "Up to 10 photos, 5MB each."}</div>
                </div>
              </div>

              {studentImages.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {studentImages.map((src, i) => (
                    <div key={i} className="relative group aspect-square rounded-lg overflow-hidden border border-border">
                      <img src={src} alt={`answer ${i + 1}`} className="w-full h-full object-cover" />
                      <button aria-label="Delete / حذف"
                        onClick={() => setStudentImages((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <label className="flex-1 h-11 rounded-xl border border-dashed border-border bg-background hover:bg-secondary/40 inline-flex items-center justify-center gap-2 cursor-pointer text-sm font-medium">
                  <ImagePlus className="w-4 h-4" />
                  {isAr ? "إضافة صور" : "Add photos"}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleFiles(e.target.files);
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div>
                <div className="font-semibold">{isAr ? "تحقّق بالذكاء الاصطناعي" : "AI check"}</div>
                <div className="text-xs text-muted-foreground">
                  {isAr
                    ? "سيقرأ الذكاء الاصطناعي ورقتك ويعرض لك أخطاءك وملاحظاته قبل طلب الدرجة."
                    : "The AI reads your paper and shows your mistakes and notes before you request a degree."}
                </div>
              </div>

              <button
                onClick={checkWithAi}
                disabled={checking || !studentImages.length}
                className="w-full h-11 rounded-xl border border-border bg-secondary font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary/70 disabled:opacity-60"
              >
                {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
                {checking
                  ? (isAr ? "جاري التحقق..." : "Checking...")
                  : aiReview
                    ? (isAr ? "إعادة التحقق" : "Check again")
                    : (isAr ? "تحقّق من إجابتي" : "Check my answers")}
              </button>

              {aiReview && (
                <div className="space-y-3">
                  {aiReview.overall_feedback && (
                    <div className="rounded-lg border border-border bg-background px-3 py-2 text-sm whitespace-pre-wrap">
                      {String(aiReview.overall_feedback)}
                    </div>
                  )}
                  {Array.isArray(aiReview.per_question) && aiReview.per_question.map((q: any) => (
                    <div key={q?.n} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
                      <div className="font-semibold mb-1">{isAr ? `السؤال ${q?.n}` : `Question ${q?.n}`}</div>
                      {q?.feedback && <div className="text-muted-foreground whitespace-pre-wrap">{String(q.feedback)}</div>}
                      {q?.corrections && (
                        <div className="mt-1 whitespace-pre-wrap">
                          <span className="font-semibold">{isAr ? "الصحيح: " : "Correct: "}</span>
                          {String(q.corrections)}
                        </div>
                      )}
                    </div>
                  ))}
                  {Array.isArray(aiReview.improvements) && aiReview.improvements.length > 0 && (
                    <ul className="list-disc ps-5 text-sm text-muted-foreground space-y-1">
                      {aiReview.improvements.map((s: string, i: number) => <li key={i}>{String(s)}</li>)}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div>
                <div className="font-semibold">{isAr ? "احصل على درجتي" : "Get my degree"}</div>
                <div className="text-xs text-muted-foreground">
                  {isAr
                    ? "سنرسل ورقتك مع الإجابة النموذجية وملاحظات الذكاء الاصطناعي إلى المصحّح على تيليغرام."
                    : "We'll send your paper, the official answer key and the AI notes to the grader on Telegram."}
                </div>
              </div>

              {!aiReview && !humanSent && (
                <div className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                  {isAr
                    ? "راجع ورقتك بالذكاء الاصطناعي أولاً، ثم اطلب درجتك."
                    : "Review your paper with the AI first, then request your degree."}
                </div>
              )}

              {aiReview && !humanSent && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {isAr ? "اسم مستخدم تيليغرام (بدون @)" : "Telegram username (without @)"}
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground text-sm">@</span>
                      <input aria-label="ali_2007"
                        value={tgUsername}
                        onChange={(e) => setTgUsername(e.target.value)}
                        placeholder="ali_2007"
                        maxLength={32}
                        dir="ltr"
                        className="flex-1 h-10 px-3 rounded-lg border border-border bg-background text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{isAr ? "ملاحظة اختيارية" : "Optional note"}</label>
                    <Textarea
                      value={humanReason}
                      onChange={(e) => setHumanReason(e.target.value)}
                      maxLength={500}
                      className="min-h-[70px] rounded-lg text-sm"
                      dir={isAr ? "rtl" : "ltr"}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">{isAr ? "كروب المادة" : "Subject group"}</label>
                    <select
                      value={groupOverride || (["physics","chemistry","biology","math"].includes(course.id) ? course.id : "")}
                      onChange={(e) => setGroupOverride(e.target.value as typeof groupOverride)}
                      className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm"
                      dir={isAr ? "rtl" : "ltr"}
                    >
                      <option value="">{isAr ? "— اختر الكروب —" : "— Choose group —"}</option>
                      <option value="physics">{isAr ? "الفيزياء" : "Physics"}</option>
                      <option value="chemistry">{isAr ? "الكيمياء" : "Chemistry"}</option>
                      <option value="biology">{isAr ? "الأحياء" : "Biology"}</option>
                      <option value="math">{isAr ? "الرياضيات" : "Math"}</option>
                    </select>
                  </div>
                  <button
                    onClick={getMyDegree}
                    disabled={sendingHuman}
                    className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60"
                  >
                    {sendingHuman ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
                    {sendingHuman
                      ? (isAr ? "جاري الإرسال..." : "Sending...")
                      : (isAr ? "احصل على درجتي" : "Get my degree")}
                  </button>
                </>
              )}

              {humanSent && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600 dark:text-emerald-300">
                  <div>✓ {isAr ? "تم الإرسال. سيصلك التصحيح والدرجة عبر تيليغرام." : "Sent. Your grade and feedback will arrive on Telegram."}</div>
                  {routedSubject && (
                    <div className="mt-1 text-xs opacity-90">
                      {isAr
                        ? `تم التوجيه إلى كروب ${({ physics: "الفيزياء", chemistry: "الكيمياء", biology: "الأحياء", math: "الرياضيات" } as Record<string,string>)[routedSubject] ?? routedSubject} الخاص بالمصححين.`
                        : `Routed to the ${({ physics: "Physics", chemistry: "Chemistry", biology: "Biology", math: "Math" } as Record<string,string>)[routedSubject] ?? routedSubject} graders group.`}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
