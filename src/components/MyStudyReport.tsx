import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight, Clock3, PlaneTakeoff, RefreshCw, Timer } from "lucide-react";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { supabase } from "@/integrations/supabase/client";
import type { AppLanguage } from "@/components/LanguageGate";
import { COMPANION_SESSION_SAVED, type CompanionSessionSave } from "@/lib/studyCompanion";
import { baghdadReportDate, baghdadReportBounds } from "../../supabase/functions/_shared/baghdadReportDay";
import { reportMonthDays, reportRecentSeconds, shiftReportMonth, summarizeStudyReport, type StudyReport, type StudyReportRow } from "@/lib/myStudyReport";

type ReportState = { kind: "loading" | "error" } | { kind: "ready"; report: StudyReport };

const copy = {
  ar: { title: "تقريري", subtitle: "كل وقت دراستك المحفوظ بتميزك، يوم بيوم.", back: "رجوع", refresh: "تحديث التقرير", loading: "دا نحمّل سجل دراستك…", error: "تعذّر تحميل تقريرك. جرّب مرة ثانية.", guest: "سجّل دخولك حتى تشوف تقرير دراستك.", retry: "إعادة المحاولة", total: "إجمالي وقت الدراسة", today: "اليوم", week: "آخر ٧ أيام", days: "أيام الدراسة", monthly: "التقرير الشهري", older: "الشهر السابق", newer: "الشهر التالي", monthlyTime: "وقت الدراسة بالشهر", activeDays: "أيام دراسة", empty: "ما عندك وقت دراسة محفوظ لهسه. أول سشن تحفظه راح يظهر هنا.", noStudy: "ماكو دراسة محفوظة", sessions: "عدد الجلسات", ordinary: "المؤقّت", flights: "الطيارة", note: "التقرير حسب توقيت بغداد ويعرض الوقت المحفوظ فقط. الجلسات القديمة بدون تفاصيل التركيز تُوزَّع تقديرياً حسب وقت حفظها.", hours: "س", minutes: "د", seconds: "ث" },
  en: { title: "My Report", subtitle: "All your saved study time in Tamayzak, day by day.", back: "Back", refresh: "Refresh report", loading: "Loading your study history…", error: "Couldn’t load your report. Please try again.", guest: "Sign in to see your study report.", retry: "Try again", total: "Total study time", today: "Today", week: "Last 7 days", days: "Study days", monthly: "Monthly report", older: "Previous month", newer: "Next month", monthlyTime: "Study time this month", activeDays: "study days", empty: "No study time saved yet. Your first saved session will appear here.", noStudy: "No saved study", sessions: "Sessions", ordinary: "Timer", flights: "Flights", note: "Baghdad time. Only saved study time is included. Older sessions without focus details are estimated from their save time.", hours: "h", minutes: "m", seconds: "s" },
} as const;

export default function MyStudyReport({ language, userId, onBack }: { language: AppLanguage; userId: string | null; onBack: () => void }) {
  const ar = language === "ar";
  const t = copy[language];
  const [state, setState] = useState<ReportState>({ kind: "loading" });
  const [revision, setRevision] = useState(0);
  const [today, setToday] = useState(baghdadReportDate);
  const [month, setMonth] = useState(() => baghdadReportDate().slice(0, 7));
  const refresh = () => setRevision(n => n + 1);

  useEffect(() => {
    const update = () => setToday(baghdadReportDate());
    const timer = window.setTimeout(update, Math.max(500, Date.parse(baghdadReportBounds(today).end) - Date.now() + 100));
    window.addEventListener("focus", update);
    return () => { window.clearTimeout(timer); window.removeEventListener("focus", update); };
  }, [today]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setState({ kind: "loading" });
    const load = async () => {
      try {
        const { data: { session }, error: authError } = await supabase.auth.getSession();
        if (cancelled) return;
        if (authError || session?.user.id !== userId) throw new Error("Report account unavailable");
        const rows: StudyReportRow[] = [];
        let cursor: string | undefined;
        while (!cancelled) {
          let query = supabase.from("study_sessions").select("id,created_at,duration_seconds,study_periods,flight_credit_id")
            .eq("user_id", userId).gt("duration_seconds", 0).order("id", { ascending: true }).limit(500);
          if (cursor) query = query.gt("id", cursor);
          const { data, error } = await query;
          if (cancelled) return;
          if (error || !data) throw error ?? new Error("Report unavailable");
          if (!data.length) break;
          rows.push(...data);
          const next = data[data.length - 1].id;
          if (next === cursor) throw new Error("Report pagination failed");
          cursor = next;
        }
        if (!cancelled) setState({ kind: "ready", report: summarizeStudyReport(rows) });
      } catch {
        if (!cancelled) setState({ kind: "error" });
      }
    };
    void load();
    const saved = (event: Event) => {
      if ((event as CustomEvent<CompanionSessionSave>).detail?.userId === userId) setRevision(n => n + 1);
    };
    window.addEventListener(COMPANION_SESSION_SAVED, saved);
    return () => { cancelled = true; window.removeEventListener(COMPANION_SESSION_SAVED, saved); };
  }, [userId, revision, today]);

  const report = state.kind === "ready" ? state.report : null;
  const currentMonth = today.slice(0, 7);
  const earliestMonth = report?.firstDay?.slice(0, 7) ?? currentMonth;
  const shownMonth = month < earliestMonth ? earliestMonth : month > currentMonth ? currentMonth : month;
  const dailyRows = useMemo(() => report ? reportMonthDays(report, shownMonth, today) : [], [report, shownMonth, today]);
  const monthlySeconds = dailyRows.reduce((sum, day) => sum + day.seconds, 0);
  const maxDailySeconds = Math.max(1, ...dailyRows.map(day => day.seconds));
  const number = new Intl.NumberFormat(ar ? "ar-IQ" : "en");
  const locale = ar ? "ar-IQ" : "en";
  const duration = (seconds: number) => {
    const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60;
    if (seconds === 0) return `0 ${t.minutes}`;
    return [h ? `${number.format(h)} ${t.hours}` : "", m ? `${number.format(m)} ${t.minutes}` : "", s ? `${number.format(s)} ${t.seconds}` : ""].filter(Boolean).join(" ");
  };
  const dateLabel = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const control = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-card px-3 text-sm font-bold hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const Older = ar ? ChevronRight : ChevronLeft;
  const Newer = ar ? ChevronLeft : ChevronRight;

  return (
    <main dir={ar ? "rtl" : "ltr"} className="min-h-screen min-w-0 px-4 py-6 md:py-12">
      <div className="mx-auto max-w-5xl space-y-5">
        <nav className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" className={control + " gap-2"} onClick={onBack}>
            <ArrowLeft aria-hidden className={`h-4 w-4 ${ar ? "rotate-180" : ""}`} />{t.back}
          </button>
          {userId && <button type="button" className={control} aria-label={t.refresh} onClick={refresh} disabled={state.kind === "loading"}><RefreshCw aria-hidden className="size-4" /></button>}
        </nav>
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-3xl font-black tracking-tight text-foreground md:text-4xl">{t.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t.subtitle}</p>
          </div>
          <div data-home-tone="report" className="w-16 shrink-0 sm:w-20"><FeatureIcon3D icon={ChartNoAxesColumnIncreasing} /></div>
        </header>
        {!userId ? <p className="rounded-2xl border border-border bg-card p-5" role="status">{t.guest}</p>
          : state.kind === "loading" ? <p className="rounded-2xl border border-border bg-card p-5" role="status">{t.loading}</p>
          : state.kind === "error" ? <div className="space-y-3 rounded-2xl border border-border bg-card p-5" role="status"><p>{t.error}</p><button type="button" className={control} onClick={refresh}>{t.retry}</button></div>
          : report && <>
            <section aria-label={t.total} data-home-tone="report" className="home-illustrated-card rounded-[1.6rem] border p-5 text-white sm:p-7">
              <div className="flex items-center gap-2 home-card-muted text-sm font-bold"><Clock3 aria-hidden className="size-4" />{t.total}</div>
              <p className="mt-3 break-words text-3xl font-black tabular-nums md:text-4xl">{duration(report.totalSeconds)}</p>
            </section>
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { label: t.today, value: duration(report.days.get(today)?.seconds ?? 0) },
                { label: t.week, value: duration(reportRecentSeconds(report, today, 7)) },
                { label: t.days, value: number.format(report.studyDays) },
              ].map(({ label, value }, i) => <div key={label} className={`min-w-0 rounded-2xl border border-border bg-card p-4 ${i === 2 ? "col-span-2 sm:col-span-1" : ""}`}><p className="text-xs font-semibold text-muted-foreground sm:text-sm">{label}</p><p className="mt-2 break-words text-lg font-black tabular-nums text-foreground sm:text-xl">{value}</p></div>)}
            </section>
            {report.studyDays === 0 ? <div className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">{t.empty}</div> : null}
            <p className="text-xs leading-relaxed text-muted-foreground">{t.note}</p>
            <section className="overflow-hidden rounded-[1.5rem] border border-border bg-card">
              <div className="space-y-4 p-4 sm:p-6">
                <h2 className="flex items-center gap-2 text-lg font-black"><CalendarDays aria-hidden className="size-5 text-primary" />{t.monthly}</h2>
                <div className="flex items-center justify-between gap-2">
                  <button type="button" className={control} aria-label={t.older} onClick={() => setMonth(shiftReportMonth(shownMonth, -1))} disabled={shownMonth <= earliestMonth}><Older aria-hidden className="size-5" /></button>
                  <p className="text-center font-black" aria-live="polite">{monthLabel.format(new Date(shownMonth + "-01T00:00:00Z"))}</p>
                  <button type="button" className={control} aria-label={t.newer} onClick={() => setMonth(shiftReportMonth(shownMonth, 1))} disabled={shownMonth >= currentMonth}><Newer aria-hidden className="size-5" /></button>
                </div>
                <div className="rounded-xl bg-primary/10 p-3">
                  <p className="text-xs font-semibold text-muted-foreground">{t.monthlyTime}</p>
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2"><p className="text-xl font-black text-foreground tabular-nums">{duration(monthlySeconds)}</p><p className="text-xs font-medium text-muted-foreground">{number.format(dailyRows.filter(day => day.seconds > 0).length)} {t.activeDays}</p></div>
                </div>
              </div>
              <ol className="divide-y divide-border border-t border-border">
                {dailyRows.map(day => <li key={day.date} className="space-y-2 p-4 sm:px-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <time dateTime={day.date} className="font-bold text-foreground">{dateLabel.format(new Date(day.date + "T00:00:00Z"))}{day.date === today ? ` · ${t.today}` : ""}</time>
                    <span className={`font-black tabular-nums ${day.seconds ? "text-foreground" : "text-muted-foreground"}`}>{day.seconds ? duration(day.seconds) : t.noStudy}</span>
                  </div>
                  {day.seconds > 0 && <>
                    <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${day.seconds / maxDailySeconds * 100}%` }} /></div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground">
                      <span>{t.sessions}: {number.format(day.sessions)}</span>
                      {day.roomSeconds > 0 && <span className="inline-flex items-center gap-1"><Timer aria-hidden className="size-3.5" />{t.ordinary}: {duration(day.roomSeconds)}</span>}
                      {day.flightSeconds > 0 && <span className="inline-flex items-center gap-1"><PlaneTakeoff aria-hidden className="size-3.5" />{t.flights}: {duration(day.flightSeconds)}</span>}
                    </div>
                  </>}
                </li>)}
              </ol>
            </section>
          </>}
      </div>
    </main>
  );
}
