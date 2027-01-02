import { ChevronLeft, ChevronRight, Flame, Shield, Zap } from "lucide-react";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import type { AppLanguage } from "@/components/LanguageGate";
import { POINT_RULES, STREAK_BONUSES, type UnlockAction } from "@/lib/unlocks";
import { POINT_VALUES } from "@/lib/points";
import "./homeCards.css";

export const earnPointsTitle = (language: AppLanguage) => language === "ar" ? "شلون تحصل نقاط؟" : "How do you earn points?";

export function HomeEarnPointsCard({ language, onOpen }: { language: AppLanguage; onOpen: () => void }) {
  const ar = language === "ar";
  const Arrow = ar ? ChevronLeft : ChevronRight;
  return (
    <button type="button" id="earnPoints-details-trigger" data-home-press="true" data-home-tone="points"
      dir={ar ? "rtl" : "ltr"} aria-label={earnPointsTitle(language)} onClick={onOpen}
      className="home-illustrated-card group flex min-h-24 w-full items-center gap-3 rounded-[1.4rem] border p-3.5 text-start focus-visible:!outline-offset-[-3px] sm:gap-4 sm:p-4">
      <span className="grid w-14 shrink-0 place-items-center sm:w-16"><FeatureIcon3D icon={Zap} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-black leading-snug sm:text-xl">{earnPointsTitle(language)}</span>
        <span className="home-card-muted mt-1 block text-sm leading-relaxed">{ar ? "اكتشف طرق جمع النقاط وساعد بيتك يصعد بالترتيب" : "Earn points and help your house climb the rankings"}</span>
      </span>
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full border border-white/25 bg-black/10"><Arrow className="size-5" /></span>
    </button>
  );
}

const actions: UnlockAction[] = ["daily_login", "flashcard_session", "mcq_quiz", "ministerial_set", "accuracy_bonus", "video_to_notes"];

export function HomeEarnPointsGuide({ language }: { language: AppLanguage }) {
  const ar = language === "ar";
  const number = (n: number) => n.toLocaleString(ar ? "ar-IQ" : "en");
  const rows = [
    { key: "bank", label: ar ? "بنك أسئلة MCQ" : "MCQ question bank", hint: ar ? "أول إجابة صحيحة لكل سؤال، حتى لو أخطأت بمحاولة سابقة." : "Your first correct answer to each question, even after an earlier mistake.", points: POINT_VALUES.mcq, cap: ar ? "مرة لكل سؤال" : "Once per question" },
    ...actions.map(key => {
      const rule = POINT_RULES[key];
      return { key, label: ar ? rule.ar : rule.en, hint: ar ? rule.hintAr : rule.hintEn, points: rule.points,
        cap: ar ? `${number(rule.dailyCap)} × باليوم` : `${rule.dailyCap} × per day` };
    }),
  ];
  return (
    <div className="space-y-4" dir={ar ? "rtl" : "ltr"}>
      <section aria-label={ar ? "نقاط مسابقة البيوت" : "House Cup points"} className="rounded-3xl border border-primary/25 bg-primary/5 p-4 sm:p-5">
        <div className="flex items-start gap-3"><Shield aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-primary" />
          <div className="min-w-0"><h2 className="font-black text-foreground">{ar ? "كل نقطة تكسبها بعد الانضمام تساعد بيتك" : "Earn points after joining to help your house"}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{ar ? "النقاط المكتسبة من الأنشطة بعد القرعة هي اللي تنحسب لترتيب بيتك. نقاطك السابقة ما تنتقل للبيت، ورصيدك الشخصي يبقى إلك. إذا أخذت نقاط الدخول قبل القرعة، ما تنحسب للبيت ذاك اليوم." : "Eligible points earned from activities after the draw count toward your house. Earlier points do not transfer, and your personal balance stays yours. Login points earned before the draw do not count for your house that day."}</p>
          </div>
        </div>
      </section>
      <section aria-label={ar ? "طرق جمع النقاط" : "Ways to earn points"}>
        <h2 className="mb-2 text-lg font-black">{ar ? "طرق جمع النقاط" : "Ways to earn points"}</h2>
        <ul className="grid min-w-0 gap-2 sm:grid-cols-2">
          {rows.map(row => <li key={row.key} className="flex min-w-0 items-start gap-3 rounded-2xl border border-border bg-card p-3.5 sm:p-4">
            <div className="min-w-0 flex-1"><h3 className="text-sm font-extrabold leading-relaxed">{row.label}</h3><p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">{row.hint}</p><p className="mt-2 text-xs font-semibold text-muted-foreground">{row.cap}</p></div>
            <span className="shrink-0 rounded-xl bg-primary/10 px-3 py-2 text-center font-black text-primary"><bdi>+{number(row.points)}</bdi><span className="block text-[10px] font-semibold">{ar ? "نقطة" : "points"}</span></span>
          </li>)}
        </ul>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{ar ? "الحدود اليومية بتوقيت بغداد. الحصول على النقاط يعتمد على إكمال النشاط المؤهل وشروطه، وما تنحسب الإجابات المكررة ببنك الأسئلة." : "Daily caps use Baghdad time. Awards depend on completing eligible activities under their rules; repeat correct answers in the question bank do not earn points again."}</p>
      </section>
      <section aria-label={ar ? "مكافآت الستريك" : "Streak bonuses"} className="rounded-3xl border border-border bg-card p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-black"><Flame aria-hidden="true" className="size-5 text-primary" />{ar ? "حافظ على الستريك" : "Keep your streak"}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{ar ? "داوم على النشاط المؤهل حتى توصل لمراحل المكافأة." : "Keep completing eligible activities to reach reward milestones."}</p>
        <ul className="mt-3 grid grid-cols-3 gap-2">{STREAK_BONUSES.map(({days, bonus}) => <li key={days} className="min-w-0 rounded-xl bg-primary/10 p-2 text-center"><span className="block text-xs font-semibold">{number(days)} {ar ? "أيام" : "days"}</span><bdi className="block font-black text-primary">+{number(bonus)}</bdi></li>)}</ul>
      </section>
    </div>
  );
}
