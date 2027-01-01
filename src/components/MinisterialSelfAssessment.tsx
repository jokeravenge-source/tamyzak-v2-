import { useRef, useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { saveMinisterialSolved, type MinisterialAssessment } from "@/lib/ministerialDailyProgress";

export default function MinisterialSelfAssessment(input: Omit<MinisterialAssessment, "good">) {
  const [rating, setRating] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const busy = useRef(false);
  const ar = input.language === "ar";
  const save = async (good: boolean) => {
    if (busy.current || rating === good) return;
    busy.current = true; setSaving(true); setError(false);
    const saved = await saveMinisterialSolved({ ...input, good });
    if (saved) setRating(good); else setError(true);
    busy.current = false; setSaving(false);
  };
  return (
    <section aria-label={ar ? "قيّم مستواك بهذا السؤال" : "Rate your answer"} className="rounded-2xl border border-border bg-card p-3 print:hidden sm:p-4">
      <h3 className="text-sm font-black">{ar ? "شلون كان مستواك بهذا السؤال؟" : "How well did you answer?"}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{ar ? "قيّم نفسك بعد مقارنة حلّك بالجواب النموذجي." : "Compare your answer with the model, then rate yourself."}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={rating === true} disabled={saving} onClick={() => void save(true)}
          className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-2 py-2 text-sm font-black focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50 ${rating === true ? "border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"}`}>
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />{ar ? "زين" : "Good"}
        </button>
        <button type="button" aria-pressed={rating === false} disabled={saving} onClick={() => void save(false)}
          className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-2 py-2 text-sm font-black focus-visible:ring-2 focus-visible:ring-amber-500 disabled:opacity-50 ${rating === false ? "border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300" : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>
          <RotateCcw aria-hidden="true" className="size-4 shrink-0" />{ar ? "أحتاج مراجعة" : "Need review"}
        </button>
      </div>
      {saving || error || rating !== null ? <p role="status" className="mt-2 text-xs text-muted-foreground">
        {saving ? (ar ? "جارٍ الحفظ…" : "Saving…") : error ? (ar ? "تعذّر الحفظ، تأكد من تسجيل الدخول وحاول مرة ثانية." : "Could not save. Sign in and try again.") :
          rating ? (ar ? "انحسب السؤال بتقريرك ومستواك جيد." : "Counted in your report as good.") : (ar ? "انحسب السؤال وانضاف إلى راجع أخطائك." : "Counted and added to My mistakes.")}
      </p> : null}
    </section>
  );
}
