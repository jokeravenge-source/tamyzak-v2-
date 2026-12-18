import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpenCheck, Download, ExternalLink, FileText, ListChecks } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import {
  getQuestionBankPdfUrl, listQuestionBankSets, questionBankQueryKey, questionBankSubjects, questionBankSubtitle, questionBankTitle,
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

export default function QuestionBankPdfs({ language, onBack, initialSubject }: {
  language: AppLanguage;
  onBack: () => void;
  initialSubject?: QuestionBankSubject;
}) {
  const ar = language === "ar";
  const [subject, setSubject] = useState<QuestionBankSubject | "all">(initialSubject ?? "all");
  const [selected, setSelected] = useState<{ pack: QuestionBankSet; kind: QuestionBankPdf } | null>(null);
  const records = useQuery({
    queryKey: [...questionBankQueryKey, "published"],
    queryFn: () => listQuestionBankSets(true),
  });
  const packs = records.data?.filter(pack => subject === "all" || pack.subject === subject) ?? [];
  return (
    <main dir={ar ? "rtl" : "ltr"} className="mx-auto min-h-screen w-full max-w-5xl space-y-5 px-4 pb-28 pt-5 sm:pt-8">
      <Button type="button" variant="ghost" className="min-h-11 gap-2" onClick={onBack}>
        <ArrowLeft size={17} className="rtl:rotate-180" /> {ar ? "رجوع" : "Back"}
      </Button>
      <header data-home-tone="continue" className="home-illustrated-card flex items-center justify-between gap-4 rounded-[1.75rem] border p-5 sm:p-6">
        <div className="min-w-0 text-start">
          <h1 className="text-2xl font-black sm:text-3xl">{questionBankTitle[language]}</h1>
          <p className="mt-1 text-sm font-semibold">{questionBankSubtitle[language]}</p>
        </div>
        <span className="w-16 shrink-0 sm:w-20"><FeatureIcon3D icon={ListChecks} /></span>
      </header>
      <div className="flex max-w-xs flex-col gap-2 text-sm font-bold">
        <label htmlFor="question-bank-subject">{ar ? "المادة" : "Subject"}</label>
        <select id="question-bank-subject" className="min-h-11 rounded-xl border border-input bg-card px-3 text-base font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={subject} onChange={event => setSubject(event.target.value as QuestionBankSubject | "all")}>
          <option value="all">{ar ? "كل المواد" : "All subjects"}</option>
          {questionBankSubjects.map(item => <option key={item.code} value={item.code}>{item[language]}</option>)}
        </select>
      </div>
      {records.isPending ? (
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
                  <h2 className="break-words text-base font-black">{pack.title}</h2>
                  <p className="mt-1 text-xs font-bold text-muted-foreground">{questionBankSubjects.find(item => item.code === pack.subject)?.[language]}</p>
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
