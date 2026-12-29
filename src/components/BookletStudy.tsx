import { lazy, Suspense, useRef, useState } from "react";
import { BookOpen, Headphones, ListChecks, Presentation } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { BoardInput } from "../../supabase/functions/_shared/whiteboard";
import { isPausedVoiceTool } from "../../supabase/functions/_shared/studyVoice";
import { SUBJECTS_ORDER } from "@/data/subjectChapters";
import { useSubscription } from "@/hooks/useSubscription";
import { isStudentToolVisible } from "@/lib/premium";
import { useHiddenStudyTools } from "@/lib/studyToolVisibility";
import { supabase } from "@/integrations/supabase/client";
import FeatureIcon3D from "./ui/FeatureIcon3D";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";

const Whiteboard = lazy(() => import("./whiteboard/WhiteboardDialog"));
const Quiz = lazy(() => import("@/pages/MCQ"));
const Podcast = lazy(() => import("@/pages/PodcastTutor"));
type Tool = "mcq" | "podcastTutor" | "mutamayiz";

export default function BookletStudy({ pdf, name, subject, page, ownerId, onClose }: {
  pdf: PDFDocumentProxy; name: string; subject?: string; page: number; ownerId: string; onClose: () => void;
}) {
  const { userId, isPremium, loading } = useSubscription();
  const hidden = useHiddenStudyTools();
  const [last, setLast] = useState(String(page));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [board, setBoard] = useState<BoardInput | null>(null);
  const [selection, setSelection] = useState<{ tool: "mcq" | "podcastTutor"; file: File } | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  const available = (tool: Tool) => !hidden.has(tool) && !isPausedVoiceTool(tool) && isStudentToolVisible(tool, isPremium);
  const code = SUBJECTS_ORDER.find(entry => entry.code === subject)?.code;
  const limit = Math.min(pdf.numPages, page + 19);
  const end = Number(last);
  const valid = Number.isInteger(end) && end >= page && end <= limit;
  const owner = !loading && userId === ownerId;

  async function prepare(tool: Tool) {
    if (!owner || busy || !available(tool)) return;
    setBusy(true);
    setError("");
    try {
      if (tool === "mutamayiz") {
        const { data, error } = await supabase.rpc("mutamayiz_is_paused");
        if (error || data !== false) {
          setError("السبورة غير متاحة حالياً. جرّب لاحقاً.");
          return;
        }
        const source = await pdf.getPage(page);
        const content = await source.getTextContent();
        const text = content.items.map(item => "str" in item ? item.str : "").join(" ").trim().slice(0, 12000);
        if (text.length < 8) {
          setError("ما لگينا نص مقروء بهالصفحة. اختَر صفحة بيها نص واضح.");
          return;
        }
        setBoard({ question: "اشرح محتوى صفحة الـPDF المحددة على السبورة.", language: "ar",
          attachment: { name, pages: [{ page, text }], selectedPage: true } });
      } else if (valid) {
        // Extract only the chosen pages locally. The next screen still requires explicit submission.
        const includePages = Array.from({ length: end - page + 1 }, (_, i) => page - 1 + i);
        const bytes = await pdf.extractPages([{ document: null, includePages }]);
        if (bytes.byteLength > (tool === "mcq" ? 100 : 20) * 1024 * 1024) {
          setError("حجم الصفحات كبير. اختَر عدد صفحات أقل.");
          return;
        }
        const file = new File([bytes.slice()], `${name} (${page}-${end}).pdf`, { type: "application/pdf" });
        setSelection({ tool, file });
      }
    } catch {
      setError("تعذّر تجهيز الصفحات. جرّب صفحة ثانية أو ارجع للقارئ.");
    } finally {
      setBusy(false);
    }
  }

  const options = [
    { tool: "mutamayiz", title: "اشرح الصفحة على السبورة", tone: "continue", icon: Presentation },
    { tool: "mcq", title: "اختبر نفسك", tone: "challenge", icon: ListChecks },
    { tool: "podcastTutor", title: "حضّر بودكاست", tone: "malazam", icon: Headphones },
  ] as const;
  const fallback = <p role="status">جاري فتح الأداة…</p>;
  if (owner && board && available("mutamayiz")) return <Suspense fallback={fallback}>
    <Whiteboard input={board} missingAttachment={false} language="ar" ownerId={ownerId}
      onClose={() => setBoard(null)} onReturnFocus={() => back.current?.focus()} />
  </Suspense>;
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent dir="rtl" aria-describedby={undefined} className={selection ? "z-[105] max-w-5xl p-0" : "z-[105] rounded-3xl"}>
      <DialogTitle className={selection ? "sr-only" : "pe-10 text-xl font-black"}>ادرس من الملزمة</DialogTitle>
      {loading ? fallback : !owner ? <p>سجّل دخولك من جديد حتى تدرس من الملزمة.</p> :
        selection && available(selection.tool) ? <Suspense fallback={fallback}>
          {selection.tool === "mcq"
            ? <Quiz language="ar" onBack={onClose} initialSubject={code} initialFile={selection.file} />
            : <Podcast language="ar" onBack={onClose} initialSubject={code} initialFile={selection.file} />}
        </Suspense> : <>
          <p className="break-words font-bold">{name} · صفحة {page}</p>
          {available("mutamayiz") && <p className="text-sm leading-6 text-muted-foreground">السبورة تستخدم نص الصفحة الحالية فقط. اضغط على الشرح لبدء الطلب.</p>}
          {(available("mcq") || available("podcastTutor")) && <label className="flex flex-wrap items-center gap-2">
            للأدوات الأخرى من صفحة {page} إلى
            <input type="number" className="h-11 w-20 rounded-xl border bg-background px-3" min={page} max={limit}
              value={last} onChange={event => setLast(event.target.value)} />
            <span className="text-sm text-muted-foreground">لغاية صفحة {limit}</span>
          </label>}
          {options.filter(option => available(option.tool)).map(({ tool, title, tone, icon }) =>
            <button type="button" key={tool} data-home-tone={tone} onClick={() => void prepare(tool)}
              disabled={busy || (tool !== "mutamayiz" && !valid)}
              className="home-illustrated-card group flex items-center gap-4 rounded-3xl border p-4 text-start font-black disabled:opacity-60">
              <span className="w-12 shrink-0"><FeatureIcon3D icon={icon} /></span>{title}
            </button>)}
          {!options.some(option => available(option.tool)) && <p>ماكو أدوات متاحة حالياً.</p>}
          {busy && <p role="status">جاري تجهيز الصفحات…</p>}
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <button type="button" ref={back} className="flex min-h-11 items-center justify-center gap-2 rounded-xl border font-bold" onClick={onClose}><BookOpen size={18} />الرجوع للقارئ</button>
        </>}
    </DialogContent>
  </Dialog>;
}
