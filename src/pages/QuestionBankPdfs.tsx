import { type ReactNode, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpenCheck, ChevronRight, Download, ExternalLink, FileText, Layers, ListChecks } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import {
  generalQuestionBankLabel, getQuestionBankChapters, getQuestionBankPdfUrl, listQuestionBankSets,
  questionBankQueryKey, questionBankSubjects, questionBankSubtitle, questionBankTitle,
  type QuestionBankPdf, type QuestionBankSet, type QuestionBankSubject,
} from "@/lib/questionBankPdfs";

const documentLabels = {
  questions: { ar: "ملف الأسئلة", en: "Questions PDF" },
  answers: { ar: "ملف الأجوبة", en: "Answers PDF" },
};

function PdfDialog({ pack, kind, language, close }: {
  pack: QuestionBankSet;
  kind: QuestionBankPdf;
  language: AppLanguage;
  close: () => void;
}) {
  const ar = language === "ar";
  const label = documentLabels[kind][language];
  const pdf = useQuery({
    queryKey: [...questionBankQueryKey, "pdf", pack.id, kind],
    queryFn: () => getQuestionBankPdfUrl(pack.id, kind),
    retry: false,
    gcTime: 0,
    refetchInterval: 240_000,
  });
  const download = pdf.data ? new URL(pdf.data) : null;
  download?.searchParams.set("download", `${pack.title.replace(/[\\/:*?"<>|\r\n]/g, " ")} - ${label}.pdf`);

  return (
    <Dialog open onOpenChange={open => { if (!open) close(); }}>
      <DialogContent dir={ar ? "rtl" : "ltr"} className="rounded-3xl text-start sm:max-w-sm">
        <DialogTitle className="px-5">{label}</DialogTitle>
        <DialogDescription className="break-words">{pack.title}</DialogDescription>
        {pdf.isError ? (
          <div role="alert" className="space-y-3 text-sm">
            <p>{ar ? "تعذّر فتح الملف. جرّب مرة ثانية." : "We couldn't open this PDF. Try again."}</p>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => void pdf.refetch()} disabled={pdf.isFetching}>
              {ar ? "حاول مرة ثانية" : "Retry"}
            </Button>
          </div>
        ) : pdf.data && download ? (
          <div className="flex flex-wrap gap-2">
            <Button asChild className="min-h-11 gap-2">
              <a href={pdf.data} target="_blank" rel="noreferrer"><ExternalLink size={16} /> {ar ? "افتح الـPDF" : "Open PDF"}</a>
            </Button>
            <Button asChild variant="outline" className="min-h-11 gap-2">
              <a href={download.href} target="_blank" rel="noreferrer" download><Download size={16} /> {ar ? "تنزيل" : "Download"}</a>
            </Button>
          </div>
        ) : <p role="status" className="text-sm text-muted-foreground">{ar ? "دا نجهّز الملف…" : "Preparing the PDF…"}</p>}
      </DialogContent>
    </Dialog>
  );
}

function IndexTile({ title, icon, onClick }: { title: string; icon: ReactNode; onClick: () => void }) {
  return (
    <li className="min-w-0">
      <button type="button" onClick={onClick} className="flex min-h-16 w-full min-w-0 items-center gap-3 rounded-2xl border border-border bg-card p-3 text-start font-bold text-foreground shadow-sm hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:transition-colors">
        <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">{icon}</span>
        <bdi className="min-w-0 flex-1 break-words">{title}</bdi>
        <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted-foreground rtl:rotate-180" />
      </button>
    </li>
  );
}

type Location = { subject: QuestionBankSubject; chapter?: string | null } | null;

export default function QuestionBankPdfs({ language, onBack, initialSubject }: {
  language: AppLanguage;
  onBack: () => void;
  initialSubject?: QuestionBankSubject;
}) {
  const ar = language === "ar";
  const [location, setLocation] = useState<Location>(() => initialSubject
    ? { subject: initialSubject, chapter: initialSubject === "general" ? null : undefined }
    : null);
  const [selected, setSelected] = useState<{ pack: QuestionBankSet; kind: QuestionBankPdf } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const navigating = useRef(false);
  const records = useQuery({
    queryKey: [...questionBankQueryKey, "published"],
    queryFn: () => listQuestionBankSets(true),
  });
  const subject = questionBankSubjects.find(item => item.code === location?.subject);
  const chapters = subject ? getQuestionBankChapters(subject.code) : [];
  const chapter = chapters.find(item => item.key === location?.chapter);
  const filesOpen = location?.chapter !== undefined;
  const heading = !subject ? (ar ? "اختَر المادة" : "Choose a subject")
    : chapter ? chapter[language]
      : filesOpen && subject.code !== "general" ? generalQuestionBankLabel[language] : subject[language];
  // Untagged sets from before chapters were added belong in the subject's general section.
  const packs = filesOpen ? records.data?.filter(pack => pack.subject === location.subject && (chapter
    ? pack.chapter_key === chapter.key
    : !chapters.some(item => item.key === pack.chapter_key))) ?? [] : [];

  useEffect(() => {
    if (!navigating.current) return;
    navigating.current = false;
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [location]);

  function navigate(next: Location) {
    navigating.current = true;
    setLocation(next);
  }

  function goBack() {
    if (!location) onBack();
    else if (filesOpen && location.subject !== "general") navigate({ subject: location.subject });
    else navigate(null);
  }

  return (
    <main dir={ar ? "rtl" : "ltr"} className="mx-auto min-h-screen w-full max-w-5xl space-y-5 px-4 pb-28 pt-5 sm:pt-8">
      <Button type="button" variant="ghost" className="min-h-11 gap-2" onClick={goBack}>
        <ArrowLeft size={17} className="rtl:rotate-180" /> {ar ? "رجوع" : "Back"}
      </Button>
      <header data-home-tone="continue" className="home-illustrated-card flex items-center justify-between gap-4 rounded-[1.75rem] border p-5 sm:p-6">
        <div className="min-w-0 text-start">
          <h1 className="text-2xl font-black sm:text-3xl">{questionBankTitle[language]}</h1>
          <p className="mt-1 text-sm font-semibold">{questionBankSubtitle[language]}</p>
        </div>
        <span className="w-16 shrink-0 sm:w-20"><FeatureIcon3D icon={ListChecks} /></span>
      </header>
      <div>
        {filesOpen && subject?.code !== "general" && <p className="mb-1 text-sm font-semibold text-muted-foreground">{subject?.[language]}</p>}
        <h2 ref={headingRef} tabIndex={-1} className="break-words text-lg font-black focus:outline-none sm:text-xl">{heading}</h2>
      </div>
      {!location ? (
        <ul className="grid gap-2.5 min-[420px]:grid-cols-2 lg:grid-cols-3">
          {questionBankSubjects.map(item => <IndexTile key={item.code} title={item[language]} icon={<BookOpenCheck size={20} />}
            onClick={() => navigate({ subject: item.code, chapter: item.code === "general" ? null : undefined })} />)}
        </ul>
      ) : !filesOpen ? (
        <ul className="grid gap-2.5 md:grid-cols-2">
          {chapters.map(item => <IndexTile key={item.key} title={item[language]} icon={<Layers size={20} />}
            onClick={() => navigate({ subject: location.subject, chapter: item.key })} />)}
          <IndexTile title={generalQuestionBankLabel[language]} icon={<BookOpenCheck size={20} />}
            onClick={() => navigate({ subject: location.subject, chapter: null })} />
        </ul>
      ) : records.isPending ? (
        <p role="status" className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">{ar ? "دا نحمّل بنك الأسئلة…" : "Loading the question bank…"}</p>
      ) : records.isError ? (
        <div role="alert" className="space-y-3 rounded-2xl border border-border bg-card p-5 text-sm">
          <p>{ar ? "تعذّر تحميل بنك الأسئلة." : "Couldn't load the question bank."}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void records.refetch()}>{ar ? "إعادة المحاولة" : "Retry"}</Button>
        </div>
      ) : packs.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {packs.map(pack => (
            <li key={pack.id} className="flex min-w-0 flex-col gap-4 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
              <div className="flex min-w-0 items-start gap-3">
                <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><BookOpenCheck size={21} /></span>
                <div className="min-w-0">
                  <h3 className="break-words text-base font-black">{pack.title}</h3>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <Button type="button" className="min-h-11 flex-1 gap-2" onClick={() => setSelected({ pack, kind: "questions" })}>
                  <FileText size={16} /> {documentLabels.questions[language]}
                </Button>
                <Button type="button" variant="outline" className="min-h-11 flex-1 gap-2" onClick={() => setSelected({ pack, kind: "answers" })}>
                  <BookOpenCheck size={16} /> {documentLabels.answers[language]}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">{ar ? "بعد ماكو ملفات منشورة هنا." : "There are no published files here yet."}</p>}
      {selected && <PdfDialog key={`${selected.pack.id}:${selected.kind}`} {...selected} language={language} close={() => setSelected(null)} />}
    </main>
  );
}
