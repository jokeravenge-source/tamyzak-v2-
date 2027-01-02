import { BookOpenCheck, CalendarCheck, CircleHelp, Clock3, Flame, Layers3, ListChecks, Shield, Target, Video, Zap, type LucideIcon } from "lucide-react";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import type { AppLanguage } from "@/components/LanguageGate";
import { POINT_RULES, STREAK_BONUSES, type UnlockAction } from "@/lib/unlocks";
import { POINT_VALUES } from "@/lib/points";
import "./homeCards.css";

export const earnPointsTitle = (language: AppLanguage) => language === "ar" ? "شلون تحصل نقاط؟" : "How do you earn points?";

const activities: { key: UnlockAction; icon: LucideIcon; tone: string }[] = [
  { key: "daily_login", icon: CalendarCheck, tone: "schedule" },
  { key: "flashcard_session", icon: Layers3, tone: "quick-study" },
  { key: "mcq_quiz", icon: ListChecks, tone: "continue" },
  { key: "ministerial_set", icon: BookOpenCheck, tone: "malazam" },
  { key: "accuracy_bonus", icon: Target, tone: "challenge" },
  { key: "video_to_notes", icon: Video, tone: "houdini" },
];

export function HomeEarnPointsGuide({ language }: { language: AppLanguage }) {
  const ar = language === "ar";
  const number = (n: number) => n.toLocaleString(ar ? "ar-IQ" : "en");
  return (
    <div className="mx-auto min-w-0 max-w-4xl space-y-5 sm:space-y-7" dir={ar ? "rtl" : "ltr"}>
      <section aria-label={ar ? "دليل النقاط" : "Points guide"} data-home-tone="points" className="home-surface-card relative isolate overflow-hidden rounded-[1.75rem] border p-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -end-14 -top-12 -z-10 size-64 rounded-full border border-white/15 bg-white/[0.04] shadow-[0_0_0_28px_rgba(255,255,255,.035),0_0_0_56px_rgba(255,255,255,.025)]" />
        <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_8rem] sm:gap-6">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-black/10 px-3 py-1 text-xs font-bold"><Zap aria-hidden="true" className="size-3.5 fill-white/20" />{ar ? "نقاط تميّزك" : "TAMAYZAK POINTS"}</span>
            <h2 className="mt-3 text-[clamp(1.4rem,5vw,2rem)] font-black leading-snug tracking-tight">{ar ? "كل إنجاز إله قيمة" : "Every study win counts."}</h2>
            <p className="mt-2 max-w-lg text-sm font-medium leading-relaxed text-white sm:text-base">{ar ? "مارس أنشطتك الدراسية، اجمع نقاطك، وحافظ على الستريك." : "Build study habits, earn points and keep your streak going."}</p>
          </div>
          <div aria-hidden="true" className="grid w-full place-items-center"><FeatureIcon3D icon={Zap} /></div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-white/25 pt-4 sm:gap-3">
          <div className="rounded-2xl border border-white/20 bg-black/10 p-3"><bdi className="block text-2xl font-black tabular-nums leading-none">{number(activities.length + 1)}</bdi><span className="mt-1.5 block text-xs font-semibold">{ar ? "طرق لجمع النقاط" : "Ways to earn"}</span></div>
          <div className="rounded-2xl border border-white/20 bg-black/10 p-3"><bdi className="block text-2xl font-black tabular-nums leading-none">{number(STREAK_BONUSES.length)}</bdi><span className="mt-1.5 block text-xs font-semibold">{ar ? "مراحل مكافأة الستريك" : "Streak milestones"}</span></div>
        </div>
      </section>

      <section aria-label={ar ? "نقاط مسابقة البيوت" : "House Cup points"} className="overflow-hidden rounded-3xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-start gap-3 sm:gap-4">
          <span data-home-tone="challenge" className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[var(--home-card-base)] bg-[var(--home-card-swatch)] text-white"><Shield aria-hidden="true" className="size-6" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-muted-foreground">{ar ? "كأس بيوت تميّزك" : "TAMAYZAK HOUSE CUP"}</p>
            <h2 className="mt-0.5 text-base font-black leading-relaxed text-foreground sm:text-lg">{ar ? "كل نقطة تكسبها بعد الانضمام تساعد بيتك" : "Earn points after joining to help your house"}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{ar ? "النقاط المكتسبة من الأنشطة بعد القرعة هي اللي تنحسب لترتيب بيتك. نقاطك السابقة ما تنتقل للبيت، ورصيدك الشخصي يبقى إلك. إذا أخذت نقاط الدخول قبل القرعة، ما تنحسب للبيت ذاك اليوم." : "Eligible points earned from activities after the draw count toward your house. Earlier points do not transfer, and your personal balance stays yours. Login points earned before the draw do not count for your house that day."}</p>
          </div>
        </div>
      </section>

      <section aria-label={ar ? "طرق جمع النقاط" : "Ways to earn points"}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-black tracking-tight">{ar ? "طرق جمع النقاط" : "Ways to earn points"}</h2>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground"><Clock3 aria-hidden="true" className="size-3.5" />{ar ? "حسب توقيت بغداد" : "Baghdad time"}</span>
        </div>
        <ul className="grid min-w-0 gap-2.5 sm:grid-cols-2 sm:gap-3">
          <li data-home-tone="continue" className="home-surface-card flex min-w-0 items-center gap-3 rounded-3xl border p-4 sm:col-span-2 sm:gap-4 sm:p-5">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-white/25 bg-black/10 sm:size-14"><CircleHelp aria-hidden="true" className="size-6" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold leading-snug text-white">{ar ? "لكل سؤال" : "PER QUESTION"}</p>
              <h3 className="mt-0.5 text-base font-black leading-snug sm:text-lg">{ar ? "بنك أسئلة MCQ" : "MCQ question bank"}</h3>
              <p className="mt-1 text-xs font-medium leading-relaxed text-white sm:text-sm">{ar ? "أول إجابة صحيحة لكل سؤال، حتى لو أخطأت بمحاولة سابقة." : "Your first correct answer to each question, even after an earlier mistake."}</p>
              <span className="mt-2 inline-block rounded-full border border-white/25 bg-black/10 px-2.5 py-1 text-xs font-semibold">{ar ? "مرة لكل سؤال" : "Once per question"}</span>
            </div>
            <span aria-label={ar ? `+${number(POINT_VALUES.mcq)} نقطة` : `+${number(POINT_VALUES.mcq)} points`} className="shrink-0 rounded-2xl border border-white/25 bg-black/10 px-3 py-3 text-center sm:px-5"><bdi className="block text-2xl font-black tabular-nums leading-none sm:text-3xl">+{number(POINT_VALUES.mcq)}</bdi><span className="mt-1 block text-xs font-bold">{ar ? "نقطة" : "points"}</span></span>
          </li>
          {activities.map(({key, icon: Icon, tone}) => {
            const rule = POINT_RULES[key];
            return <li key={key} className="flex min-w-0 items-start gap-3 rounded-2xl border border-border bg-card p-3.5 sm:p-4">
              <span data-home-tone={tone} className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--home-card-base)] bg-[var(--home-card-swatch)] text-white" aria-hidden="true"><Icon className="size-5" /></span>
              <div className="min-w-0 flex-1"><h3 className="text-[0.95rem] font-extrabold leading-snug text-foreground">{ar ? rule.ar : rule.en}</h3><p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">{ar ? rule.hintAr : rule.hintEn}</p><span className="mt-2 inline-flex max-w-full items-center gap-1 rounded-full border border-border px-2 py-1 text-[11px] font-bold leading-tight text-muted-foreground"><Clock3 aria-hidden="true" className="size-3 shrink-0"/><span>{ar ? `${number(rule.dailyCap)} × باليوم` : `${rule.dailyCap} × per day`}</span></span></div>
              <span className="min-w-[3.5rem] shrink-0 rounded-xl bg-primary/10 px-2.5 py-2 text-center"><bdi className="block text-lg font-black tabular-nums leading-none text-primary sm:text-xl">+{number(rule.points)}</bdi><span className="mt-1 block text-[10px] font-semibold text-muted-foreground">{ar ? "نقطة" : "points"}</span></span>
            </li>;
          })}
        </ul>
        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><CircleHelp aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><span>{ar ? "الحدود اليومية بتوقيت بغداد. الحصول على النقاط يعتمد على إكمال النشاط المؤهل وشروطه، وما تنحسب الإجابات المكررة ببنك الأسئلة." : "Daily caps use Baghdad time. Awards depend on completing eligible activities under their rules; repeat correct answers in the question bank do not earn points again."}</span></p>
      </section>

      <section aria-label={ar ? "مكافآت الستريك" : "Streak bonuses"} data-home-tone="malazam" className="home-surface-card rounded-[1.75rem] border p-4 sm:p-6">
        <div className="flex items-start gap-3"><div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-white/25 bg-black/10"><Flame aria-hidden="true" className="size-7" /></div><div className="min-w-0"><p className="text-xs font-semibold text-white">{ar ? "مكافآت متتالية" : "STREAK REWARDS"}</p><h2 className="text-xl font-black leading-snug">{ar ? "حافظ على الستريك" : "Keep your streak"}</h2><p className="mt-1 text-sm leading-relaxed text-white">{ar ? "داوم على النشاط المؤهل حتى توصل لمراحل المكافأة." : "Keep completing eligible activities to reach reward milestones."}</p></div></div>
        <ol className="relative mt-5 grid grid-cols-3 gap-2 before:pointer-events-none before:absolute before:start-[16.6%] before:end-[16.6%] before:top-5 before:h-px before:bg-white/35 before:content-[''] sm:gap-3" aria-label={ar ? "مراحل مكافآت الستريك" : "Streak reward milestones"}>
          {STREAK_BONUSES.map(({days, bonus}) => <li key={days} className="relative min-w-0 text-center"><span className="relative mx-auto grid size-10 place-items-center rounded-full border border-white/40 bg-[#824956] text-sm font-black tabular-nums sm:size-11"><bdi>{number(days)}</bdi></span><span className="mt-1.5 block text-xs font-semibold">{ar ? "أيام" : "days"}</span><span className="mt-2 block rounded-2xl border border-white/20 bg-black/10 p-2 sm:p-3"><bdi className="block text-[clamp(1rem,4vw,1.5rem)] font-black tabular-nums leading-none">+{number(bonus)}</bdi><span className="mt-1 block text-[10px] font-bold">{ar ? "نقطة" : "points"}</span></span></li>)}
        </ol>
      </section>
    </div>
  );
}
