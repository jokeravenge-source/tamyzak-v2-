import { useEffect, useState } from "react";
import { ScrollText } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { useSubscription } from "@/hooks/useSubscription";
import { loadDailyMinisterialSolvedCount, type DailyMinisterialCounts } from "@/lib/ministerialDailyProgress";
import { baghdadReportBounds, baghdadReportDate } from "../../supabase/functions/_shared/baghdadReportDay";

const copy = {
  ar: { title: "الأسئلة الوزارية اللي حلّيتها اليوم", hint: "كل سؤال تقيّمه ينحسب مرة وحدة باليوم.", good: "مستواك جيد", review: "تحتاج مراجعة", loading: "جارٍ التحميل…", unavailable: "ما گدرنا نحمّل العدد هسه." },
  en: { title: "Ministerial questions solved today", hint: "Each self-rated question counts once per day.", good: "Good", review: "Need review", loading: "Loading…", unavailable: "Could not load the count right now." },
} as const;

export default function DailyMinisterialProgress({ language, refreshKey }: { language: AppLanguage; refreshKey: boolean }) {
  const { userId } = useSubscription();
  const [result, setResult] = useState<{userId: string; day: string; count: DailyMinisterialCounts | null} | null>(null);
  const t = copy[language];

  useEffect(() => {
    if (!userId) return;
    let active = true;
    let version = 0;
    let midnight: number | undefined;
    const refresh = async () => {
      const run = ++version;
      const day = baghdadReportDate();
      const count = await loadDailyMinisterialSolvedCount();
      if (active && run === version && day === baghdadReportDate()) setResult({userId, day, count});
    };
    const scheduleMidnight = () => {
      if (midnight !== undefined) window.clearTimeout(midnight);
      midnight = window.setTimeout(() => {
        if (!active) return;
        setResult(null);
        void refresh();
        scheduleMidnight();
      }, Math.max(100, Date.parse(baghdadReportBounds(baghdadReportDate()).end) - Date.now() + 100));
    };
    const onChange = () => { if (!document.hidden) { void refresh(); scheduleMidnight(); } };
    void refresh();
    scheduleMidnight();
    window.addEventListener("app:progress-updated", onChange);
    window.addEventListener("focus", onChange);
    document.addEventListener("visibilitychange", onChange);
    return () => {
      active = false;
      if (midnight !== undefined) window.clearTimeout(midnight);
      window.removeEventListener("app:progress-updated", onChange);
      window.removeEventListener("focus", onChange);
      document.removeEventListener("visibilitychange", onChange);
    };
  }, [userId, refreshKey]);

  if (!userId) return null;
  const current = result?.userId === userId && result.day === baghdadReportDate() ? result : null;
  const number = new Intl.NumberFormat(language === "ar" ? "ar-IQ" : "en");
  return (
    <section aria-labelledby="daily-ministerial-title" className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-300"><ScrollText aria-hidden="true" className="size-6" /></span>
      <div className="min-w-0 flex-1">
        <h2 id="daily-ministerial-title" className="text-sm font-black sm:text-base">{t.title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{t.hint}</p>
        {current?.count && <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold"><span className="text-emerald-600 dark:text-emerald-300">{number.format(current.count.good)} · {t.good}</span><span className="text-amber-700 dark:text-amber-300">{number.format(current.count.needs_review)} · {t.review}</span></div>}
        {!current || current.count === null ? <p role="status" className="mt-1 text-xs text-muted-foreground">{current ? t.unavailable : t.loading}</p> : null}
      </div>
      {current?.count != null && <bdi aria-live="polite" className="shrink-0 text-3xl font-black tabular-nums text-foreground sm:text-4xl">{number.format(current.count.total)}</bdi>}
    </section>
  );
}
