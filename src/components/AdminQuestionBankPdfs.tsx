import { type FormEvent, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Upload } from "lucide-react";
import { toast } from "sonner";
import type { AppLanguage } from "./LanguageGate";
import { Button } from "./ui/button";
import FeatureIcon3D from "./ui/FeatureIcon3D";
import AdminQuestionBankBulk from "./AdminQuestionBankBulk";
import {
  addQuestionBankSet, generalQuestionBankLabel, getQuestionBankChapters, listQuestionBankSets, parseQuestionBankChapter,
  QuestionBankFileError, questionBankQueryKey, questionBankSubjects, questionBankTitle, setQuestionBankChapter,
  setQuestionBankPublished, type QuestionBankPdf, type QuestionBankSet, type QuestionBankSubject,
} from "@/lib/questionBankPdfs";

const fieldStyle = "min-h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function ChapterField({ id, subject, language, current }: {
  id: string;
  subject: QuestionBankSubject;
  language: AppLanguage;
  current?: string | null;
}) {
  const chapters = getQuestionBankChapters(subject);
  const ar = language === "ar";
  const value = current === undefined ? "" : chapters.find(chapter => chapter.key === current)?.key ?? "general";
  return (
    <div className="grid min-w-0 gap-2 text-sm font-bold">
      <label htmlFor={id}>{ar ? "الفصل أو الوحدة" : "Chapter or unit"}</label>
      <select id={id} className={fieldStyle} name="chapter" defaultValue={value} required>
        <option value="" disabled>{ar ? "اختَر من الفهرست" : "Choose from the checklist"}</option>
        {chapters.map(chapter => <option value={chapter.key} key={chapter.key}>{chapter[language]}</option>)}
        <option value="general">{generalQuestionBankLabel[language]}</option>
      </select>
    </div>
  );
}

export default function AdminQuestionBankPdfs({ language }: { language: AppLanguage }) {
  const ar = language === "ar";
  const pendingId = useRef<string | null>(null);
  const [uploadSubject, setUploadSubject] = useState<QuestionBankSubject>("general");
  const [editing, setEditing] = useState<string | null>(null);
  const client = useQueryClient();
  const invalidate = () => client.invalidateQueries({ queryKey: questionBankQueryKey });
  const records = useQuery({
    queryKey: [...questionBankQueryKey, "admin"],
    queryFn: () => listQuestionBankSets(false),
  });
  const upload = useMutation({
    mutationFn: ({ pack, files }: { pack: QuestionBankSet; files: Record<QuestionBankPdf, File> }) => addQuestionBankSet(pack, files),
    onSuccess: invalidate,
  });
  const changeVisibility = useMutation({
    mutationFn: (pack: QuestionBankSet) => setQuestionBankPublished(pack.id, !pack.is_published),
    onSuccess: invalidate,
    onError: () => toast.error(ar ? "تعذّر تغيير حالة النشر." : "Couldn't change publication status."),
  });
  const changeChapter = useMutation({
    mutationFn: ({ id, chapter }: { id: string; chapter: string | null }) => setQuestionBankChapter(id, chapter),
    onSuccess: async () => {
      await invalidate();
      setEditing(null);
      toast.success(ar ? "انحفظ الفصل." : "Chapter saved.");
    },
    onError: () => toast.error(ar ? "تعذّر حفظ الفصل." : "Couldn't save the chapter."),
  });
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (upload.isPending) return;
    const form = event.currentTarget;
    const input = new FormData(form);
    const title = String(input.get("title") ?? "").trim();
    const subject = input.get("subject") as QuestionBankSubject;
    const chapter = parseQuestionBankChapter(subject, input.get("chapter"));
    const questions = input.get("questions");
    const answers = input.get("answers");
    if (!title || !(questions instanceof File) || !questions.name || !(answers instanceof File) || !answers.name) {
      toast.error(ar ? "اكتب عنوان المجموعة واختَر الملفين." : "Enter a title and select both PDFs.");
      return;
    }
    if (chapter === undefined) {
      toast.error(ar ? "اختَر الفصل من الفهرست." : "Choose a chapter from the checklist.");
      return;
    }
    const isPublished = input.has("published");
    pendingId.current ??= crypto.randomUUID();
    try {
      await upload.mutateAsync({
        pack: { id: pendingId.current, title, subject, chapter_key: chapter, is_published: isPublished },
        files: { questions, answers },
      });
      pendingId.current = null;
      form.reset();
      setUploadSubject("general");
      toast.success(isPublished ? (ar ? "اننشرت المجموعة للطلاب." : "Published for students.") : (ar ? "انحفظت المجموعة كمسودة." : "Draft saved."));
    } catch (error) {
      if (error instanceof QuestionBankFileError) {
        const label = error.kind === "questions" ? (ar ? "ملف الأسئلة" : "Questions file") : (ar ? "ملف الأجوبة" : "Answers file");
        toast.error(error.reason === "size"
          ? (ar ? `${label} لازم يكون حجمه ٥٠ ميغابايت أو أقل.` : `${label} must be 50 MB or smaller.`)
          : (ar ? `${label} لازم يكون PDF صالح.` : `${label} must be a valid PDF.`));
      } else {
        toast.error(ar ? "تعذّر حفظ الملفين. جرّب الرفع مرة ثانية." : "Couldn't save the two PDFs. Try again.");
      }
    }
  };
  return (
    <section dir={ar ? "rtl" : "ltr"} className="mx-auto max-w-4xl space-y-5">
      <header data-home-tone="continue" className="home-illustrated-card flex items-center justify-between gap-4 rounded-3xl border p-5">
        <h2 className="text-xl font-black sm:text-2xl">{questionBankTitle[language]}</h2>
        <span className="w-14 shrink-0 sm:w-16"><FeatureIcon3D icon={FileText} /></span>
      </header>
      <form onSubmit={submit} onChange={() => { pendingId.current = null; }} className="rounded-3xl border border-border bg-card p-4 sm:p-5">
        <fieldset disabled={upload.isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="mb-4 text-base font-black">{ar ? "إضافة مجموعة أسئلة" : "Add a question set"}</legend>
          <label className="grid min-w-0 gap-2 text-sm font-bold">
            {ar ? "عنوان المجموعة" : "Set title"}
            <input className={fieldStyle} name="title" maxLength={150} required placeholder={ar ? "مثلاً مراجعة الفصل الأول" : "For example, Chapter 1 review"} />
          </label>
          <div className="grid min-w-0 gap-2 text-sm font-bold">
            <label htmlFor="question-bank-upload-subject">{ar ? "المادة" : "Subject"}</label>
            <select id="question-bank-upload-subject" className={fieldStyle} name="subject" value={uploadSubject}
              onChange={event => setUploadSubject(event.target.value as QuestionBankSubject)}>
              {questionBankSubjects.map(subject => <option key={subject.code} value={subject.code}>{subject[language]}</option>)}
            </select>
          </div>
          {uploadSubject !== "general" && (
            <div className="sm:col-span-2">
              <ChapterField id="question-bank-upload-chapter" key={uploadSubject} subject={uploadSubject} language={language} />
            </div>
          )}
          {(["questions", "answers"] as const).map(kind => (
            <label key={kind} className="grid min-w-0 gap-2 rounded-2xl border border-border bg-muted/30 p-3 text-sm font-bold">
              {kind === "questions" ? (ar ? "ملف الأسئلة PDF" : "Questions PDF") : (ar ? "ملف الأجوبة PDF" : "Answers PDF")}
              <input className="min-h-11 w-full min-w-0 rounded-xl border border-input bg-background p-2 text-sm font-medium file:me-2 file:rounded-md file:border-0 file:bg-primary/10 file:px-2 file:py-1.5 file:font-bold file:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                name={kind} type="file" accept="application/pdf,.pdf" required aria-describedby="question-bank-upload-limit" />
            </label>
          ))}
          <p id="question-bank-upload-limit" className="text-xs text-muted-foreground sm:col-span-2">{ar ? "حد كل ملف ٥٠ ميغابايت." : "Up to 50 MB per PDF."}</p>
          <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
            <input type="checkbox" name="published" defaultChecked className="size-5 accent-primary" />
            {ar ? "انشرها للطلاب بعد الرفع" : "Publish to students after upload"}
          </label>
          <Button type="submit" className="min-h-11 gap-2 justify-self-start">
            <Upload size={17} /> {upload.isPending ? (ar ? "دا نرفع الملفين…" : "Uploading PDFs…") : (ar ? "ارفع الملفين" : "Upload both PDFs")}
          </Button>
        </fieldset>
      </form>
      <AdminQuestionBankBulk language={language} />
      {records.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">{ar ? "دا نحمّل المجموعات…" : "Loading question sets…"}</p>
      ) : records.isError ? (
        <div role="alert" className="space-y-2 rounded-2xl border border-border bg-card p-4">
          <p>{ar ? "تعذّر تحميل المجموعات." : "Couldn't load the question sets."}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void records.refetch()}>{ar ? "إعادة المحاولة" : "Retry"}</Button>
        </div>
      ) : records.data.length ? (
        <ul className="space-y-2">
          {records.data.map(pack => {
            const subject = questionBankSubjects.find(item => item.code === pack.subject)?.[language];
            const chapter = getQuestionBankChapters(pack.subject).find(item => item.key === pack.chapter_key)?.[language];
            return (
              <li key={pack.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-bold">{pack.title}</p>
                    <p className="mt-1 break-words text-sm text-muted-foreground">{subject}{pack.subject !== "general" && ` · ${chapter ?? generalQuestionBankLabel[language]}`}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{pack.is_published ? (ar ? "منشورة" : "Published") : (ar ? "مسودة" : "Draft")}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" className="min-h-11" disabled={changeVisibility.isPending}
                      onClick={() => changeVisibility.mutate(pack)}>
                      {pack.is_published ? (ar ? "أخفِ عن الطلاب" : "Unpublish") : (ar ? "انشر للطلاب" : "Publish")}
                    </Button>
                    {pack.subject !== "general" && <Button type="button" variant="ghost" className="min-h-11" aria-expanded={editing === pack.id}
                      disabled={changeChapter.isPending} onClick={() => setEditing(editing === pack.id ? null : pack.id)}>
                      {ar ? "تغيير الفصل" : "Change chapter"}
                    </Button>}
                  </div>
                </div>
                {editing === pack.id && (
                  <form onSubmit={event => {
                    event.preventDefault();
                    const chapter = parseQuestionBankChapter(pack.subject, new FormData(event.currentTarget).get("chapter"));
                    if (chapter !== undefined) changeChapter.mutate({ id: pack.id, chapter });
                  }}>
                    <fieldset disabled={changeChapter.isPending} className="grid min-w-0 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                      <ChapterField id={`question-bank-chapter-${pack.id}`} subject={pack.subject} language={language} current={pack.chapter_key} />
                      <Button type="submit" className="min-h-11">{ar ? "احفظ الفصل" : "Save chapter"}</Button>
                    </fieldset>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-sm text-muted-foreground">{ar ? "ما مرفوعة أي مجموعة بعد." : "No question sets have been uploaded yet."}</p>}
    </section>
  );
}
