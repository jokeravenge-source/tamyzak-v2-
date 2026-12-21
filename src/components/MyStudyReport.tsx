import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight, PlaneTakeoff, RefreshCw, Timer } from "lucide-react";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { supabase } from "@/integrations/supabase/client";
import type { AppLanguage } from "@/components/LanguageGate";
import { COMPANION_SESSION_SAVED, type CompanionSessionSave } from "@/lib/studyCompanion";
import { baghdadReportDate, baghdadReportBounds } from "../../supabase/functions/_shared/baghdadReportDay";
import { reportMonthDays, reportRecentDays, reportSubjectTotals, shiftReportMonth, summarizeStudyReport, type StudyReport, type StudyReportRow } from "@/lib/myStudyReport";
import { SUBJECTS_ORDER } from "@/data/subjectChapters";

type ReportState = { kind: "loading" | "error" } | { kind: "ready"; report: StudyReport };

const periods = ["today", "week", "month"] as const;
type Period = (typeof periods)[number];

const copy = {
  ar: {
    title: "تقرير جلساتي", back: "رجوع", refresh: "تحديث التقرير", loading: "دا نحمّل سجل دراستك…",
    error: "تعذّر تحميل تقريرك. جرّب مرة ثانية.", guest: "سجّل دخولك حتى تشوف تقرير دراستك.", retry: "إعادة المحاولة",
    period: "فترة التقرير", today: "اليوم", week: "آخر ٧ أيام", month: "الشهر", studyTime: "وقت الدراسة",
    days: "أيام الدراسة", total: "إجمالي وقت الدراسة", diary: "الدراسة يوم بيوم", older: "الشهر السابق", newer: "الشهر التالي",
    bySubject: "وقت الدراسة حسب المادة", general: "دراسة عامة", literature: "الأدب الإنكليزي",
    empty: "أول سشن تحفظه راح يظهر هنا.", noStudy: "ماكو دراسة محفوظة بهالفترة.", inactive: "إظهار الأيام بدون دراسة",
    sessions: "الجلسات", ordinary: "المؤقّت", flights: "الطيارة",
    note: "الأوقات بتوقيت بغداد وتشمل الجلسات المحفوظة. وقت الجلسات القديمة اللي ما بيها تفاصيل التركيز يُحسب تقديريًا حسب وقت حفظها.",
  },
  en: {
    title: "My study report", back: "Back", refresh: "Refresh report", loading: "Loading your study history…",
    error: "Couldn’t load your report. Please try again.", guest: "Sign in to see your study report.", retry: "Try again",
    period: "Report period", today: "Today", week: "Last 7 days", month: "Month", studyTime: "Study time",
    days: "Study days", total: "All-time study", diary: "Daily activity", older: "Previous month", newer: "Next month",
    bySubject: "Study time by subject", general: "General study", literature: "English literature",
    empty: "Your first saved session will appear here.", noStudy: "No saved study in this period.", inactive: "Show days without study",
    sessions: "Sessions", ordinary: "Timer", flights: "Flights",
    note: "Baghdad time. Includes saved sessions. Older sessions without focus details are estimated from their save time.",
  },
} as const;

export default function MyStudyReport({ language, userId, onBack }: { language: AppLanguage; userId: string | null; onBack: () => void }) {
  const ar = language === "ar";
  const t = copy[language];
  const [state, setState] = useState<ReportState>({ kind: "loading" });
  const [revision, setRevision] = useState(0);
  const [today, setToday] = useState(baghdadReportDate);
  const [period, setPeriod] = useState<Period>("week");
  const [month, setMonth] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(false);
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
          let query = supabase.from("study_sessions").select("id,subject,created_at,duration_seconds,study_periods,flight_credit_id")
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
  const selectedMonth = month ?? currentMonth;
  const shownMonth = selectedMonth < earliestMonth ? earliestMonth : selectedMonth > currentMonth ? currentMonth : selectedMonth;
  const dailyRows = useMemo(() => {
    if (!report) return [];
    return period === "month"
      ? reportMonthDays(report, shownMonth, today)
      : reportRecentDays(report, today, period === "today" ? 1 : 7);
  }, [report, period, shownMonth, today]);
  const activeDays = dailyRows.filter(day => day.seconds > 0);
  const shownDays = showInactive ? dailyRows : activeDays;
  const periodSeconds = activeDays.reduce((sum, day) => sum + day.seconds, 0);
  const subjectTotals = useMemo(() => reportSubjectTotals(dailyRows), [dailyRows]);
  const locale = ar ? "ar-IQ" : "en";
  const number = new Intl.NumberFormat(locale);
  const unit = new Intl.NumberFormat(locale, { style: "unit", unit: "minute", unitDisplay: "short" });
  const hour = new Intl.NumberFormat(locale, { style: "unit", unit: "hour", unitDisplay: "short" });
  const second = new Intl.NumberFormat(locale, { style: "unit", unit: "second", unitDisplay: "short" });
  const duration = (seconds: number) => {
    if (!seconds) return unit.format(0);
    const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60;
    return [h ? hour.format(h) : "", m ? unit.format(m) : "", s ? second.format(s) : ""].filter(Boolean).join(" ");
  };
  const dateLabel = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const shortDate = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" });
  const dayDate = (date: string) => new Date(date + "T00:00:00Z");
  const weekStart = dailyRows.at(-1)?.date;
  const periodLabel = period === "month" ? monthLabel.format(dayDate(shownMonth + "-01")) : period === "today" ? dateLabel.format(dayDate(today))
    : weekStart ? `${shortDate.format(dayDate(weekStart))} – ${shortDate.format(dayDate(today))}` : "";
  const control = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-card px-3 text-sm font-bold hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const Older = ar ? ChevronRight : ChevronLeft;
  const Newer = ar ? ChevronLeft : ChevronRight;

  return (
    <main dir={ar ? "rtl" : "ltr"} className="min-h-screen min-w-0 bg-background px-4 pb-28 pt-5 sm:px-6 md:pt-10">
      <div className="mx-auto max-w-2xl space-y-4 sm:space-y-5">
        <nav className="flex items-center justify-between gap-2">
          <button type="button" className={control + " gap-2"} onClick={onBack}>
            <ArrowLeft aria-hidden="true" className={`size-4 ${ar ? "rotate-180" : ""}`} />{t.back}
          </button>
          {userId && (
            <button type="button" className={control} aria-label={t.refresh} onClick={refresh} disabled={state.kind === "loading"}>
              <RefreshCw aria-hidden="true" className="size-4" />
            </button>
          )}
        </nav>
        <h1 className="text-2xl font-black tracking-tight text-foreground sm:text-4xl">{t.title}</h1>
        {!userId ? <p className="rounded-2xl border border-border bg-card p-5" role="status">{t.guest}</p>
          : state.kind === "loading" ? <p className="rounded-2xl border border-border bg-card p-5" role="status">{t.loading}</p>
          : state.kind === "error" ? <div className="space-y-3 rounded-2xl border border-border bg-card p-5" role="status"><p>{t.error}</p><button type="button" className={control} onClick={refresh}>{t.retry}</button></div>
          : report && <>
            <div role="group" aria-label={t.period} className="grid grid-cols-3 gap-1 rounded-2xl border border-border bg-muted p-1">
              {periods.map(option => (
                <button key={option} type="button" aria-pressed={period === option} onClick={() => { setPeriod(option); setShowInactive(false); }}
                  className={`min-h-11 rounded-xl px-1 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-3 sm:text-sm ${period === option ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground hover:bg-background"}`}>
                  {t[option]}
                </button>
              ))}
            </div>

            {period === "month" && (
              <div className="flex items-center justify-between gap-2">
                <button type="button" className={control} aria-label={t.older} onClick={() => setMonth(shiftReportMonth(shownMonth, -1))} disabled={shownMonth <= earliestMonth}><Older aria-hidden="true" className="size-5" /></button>
                <p className="text-center text-sm font-bold text-foreground">{periodLabel}</p>
                <button type="button" className={control} aria-label={t.newer} onClick={() => {
                  const next = shiftReportMonth(shownMonth, 1);
                  setMonth(next === currentMonth ? null : next);
                }} disabled={shownMonth >= currentMonth}><Newer aria-hidden="true" className="size-5" /></button>
              </div>
            )}

            <section aria-label={t.studyTime} data-home-tone="report" className="home-illustrated-card grid grid-cols-[minmax(0,1fr)_3.5rem] items-center gap-3 rounded-[1.6rem] border p-4 text-white sm:grid-cols-[minmax(0,1fr)_4.75rem] sm:p-6">
                <div className="min-w-0" aria-live="polite">
                <h2 className="text-sm font-bold home-card-muted">{t.studyTime}</h2>
                <p className="mt-1 text-3xl font-black tabular-nums [overflow-wrap:anywhere] sm:text-4xl">{duration(periodSeconds)}</p>
                {period !== "month" && <p className="mt-2 text-xs home-card-muted sm:text-sm">{periodLabel}</p>}
              </div>
              <FeatureIcon3D icon={ChartNoAxesColumnIncreasing} />
            </section>

            {subjectTotals.length > 0 && (
              <section aria-labelledby="study-report-subjects" className="rounded-[1.5rem] border border-border bg-card p-4 sm:p-5">
                <h2 id="study-report-subjects" className="text-base font-black text-foreground">{t.bySubject}</h2>
                <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                  {subjectTotals.map(([subject, seconds]) => (
                    <li key={subject} className="min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
                        <span className="font-semibold text-foreground [overflow-wrap:anywhere]">
                          {subject === "general" ? t.general : subject === "english_literature" ? t.literature : SUBJECTS_ORDER.find(item => item.code === subject)?.[language] ?? subject}
                        </span>
                        <span className="font-black tabular-nums text-foreground">{duration(seconds)}</span>
                      </div>
                      <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${seconds / periodSeconds * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="study-report-days" className="overflow-hidden rounded-[1.5rem] border border-border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3 sm:px-5">
                <h2 id="study-report-days" className="text-base font-black text-foreground">{t.diary}</h2>
                {period !== "today" && report.studyDays > 0 && dailyRows.length > activeDays.length && (
                  <button type="button" aria-pressed={showInactive} onClick={() => setShowInactive(value => !value)}
                    className={`min-h-11 rounded-xl px-2 text-start text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${showInactive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"}`}>
                    {t.inactive}
                  </button>
                )}
              </div>
              {!shownDays.length ? <p className="border-t border-border px-4 py-5 text-sm text-muted-foreground sm:px-5" role="status">{report.studyDays ? t.noStudy : t.empty}</p> : (
                <ol className="divide-y divide-border border-t border-border">
                  {shownDays.map(day => <li key={day.date} className="px-4 py-3 sm:px-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <time dateTime={day.date} className="text-sm font-bold text-foreground">{dateLabel.format(dayDate(day.date))}{day.date === today && period !== "today" ? ` · ${t.today}` : ""}</time>
                      <span className={`text-sm font-black tabular-nums ${day.seconds ? "text-foreground" : "text-muted-foreground"}`}>{duration(day.seconds)}</span>
                    </div>
                    {day.seconds > 0 && (
                      <dl className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1"><dt>{t.sessions}</dt><dd className="font-semibold">{number.format(day.sessions)}</dd></div>
                        {day.roomSeconds > 0 && <div className="flex items-center gap-1"><dt className="inline-flex items-center gap-1"><Timer aria-hidden="true" className="size-3.5" />{t.ordinary}</dt><dd className="font-semibold">{duration(day.roomSeconds)}</dd></div>}
                        {day.flightSeconds > 0 && <div className="flex items-center gap-1"><dt className="inline-flex items-center gap-1"><PlaneTakeoff aria-hidden="true" className="size-3.5" />{t.flights}</dt><dd className="font-semibold">{duration(day.flightSeconds)}</dd></div>}
                      </dl>
                    )}
                  </li>)}
                </ol>
              )}
            </section>

            <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-card p-4 text-sm">
              <div className="min-w-0"><dt className="text-muted-foreground">{t.total}</dt><dd className="font-black text-foreground [overflow-wrap:anywhere]">{duration(report.totalSeconds)}</dd></div>
              <div><dt className="text-muted-foreground">{t.days}</dt><dd className="font-black tabular-nums text-foreground">{number.format(report.studyDays)}</dd></div>
            </dl>
            <p className="text-xs leading-relaxed text-muted-foreground">{t.note}</p>
          </>}
      </div>
    </main>
  );
}
