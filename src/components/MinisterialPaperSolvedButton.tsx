import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { saveMinisterialSolved } from "@/lib/ministerialDailyProgress";

export default function MinisterialPaperSolvedButton({ language, subject, chapter, question }: {
  language: AppLanguage; subject: string; chapter: number; question: string;
}) {
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const ar = language === "ar";
  const save = async () => {
    setState("saving");
    setState(await saveMinisterialSolved(subject, chapter, question) ? "saved" : "error");
  };
  return (
    <div className="print:hidden">
      <button type="button" disabled={state === "saving"} onClick={() => void save()}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 text-sm font-bold text-primary hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50">
        <CheckCircle2 aria-hidden="true" className="size-4" />
        {state === "saved" ? (ar ? "تم تسجيل حل السؤال" : "Question recorded") : state === "saving" ? (ar ? "جارٍ الحفظ…" : "Saving…") : (ar ? "حلّيته على الورق" : "I solved it on paper")}
      </button>
      {state === "error" && <p role="status" className="mt-1 text-xs text-muted-foreground">
        {ar ? "تعذّر حفظ الحل. تأكد من تسجيل الدخول وحاول مرة ثانية." : "Could not record the answer. Sign in and try again."}
      </p>}
    </div>
  );
}
