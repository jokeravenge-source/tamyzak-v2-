import { CheckCircle2, ClipboardList, FlaskConical, Rocket } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { GALAXY_ITEMS, type GalaxyPlacements } from "./catalog";
import { BUILDING_SUBJECT, buildingLevel, TECH_IDS, TECH_SUBJECTS, UPGRADE_MINUTES, type MissionProgress } from "./missions";
const titles = { supply: {ar: "تأمين الإمدادات", en: "Secure supplies"}, repair: {ar: "صيانة المستعمرة", en: "Colony maintenance"}, research: {ar: "مهمة الأبحاث", en: "Research mission"} } as const;

export function GalaxyMissions({ progress, language, placements, onStudy }: {progress: MissionProgress; language: AppLanguage; placements: GalaxyPlacements; onStudy: () => void}) {
  const ar = language === "ar";
  const n = new Intl.NumberFormat(ar ? "ar-IQ" : "en");
  return <section className="rounded-2xl border border-indigo-400/30 bg-gradient-to-br from-[#182447] via-[#24284e] to-[#30274f] p-3 text-white">
    <h2 className="flex items-center gap-2 text-sm font-black"><ClipboardList className="size-4 text-sky-200"/>{ar ? "مهمات اليوم" : "Daily space missions"}</h2>
    <p className="mt-1 text-xs text-sky-100">{ar ? "تتجدد بتوقيت بغداد. المكافآت تلقائية من جلساتك المحفوظة؛ لا عقوبة على عدم إكمال المهمة." : "Resets in Baghdad time. Rewards are automatic from saved sessions; no penalties for missed missions."}</p>
    <div className="mt-3 space-y-2">{progress.missions.map(mission => {
      const done = mission.seconds >= mission.target;
      return <article key={mission.id} className="rounded-xl border border-white/10 bg-black/20 p-2.5">
        <div className="flex items-center justify-between gap-2 text-xs font-bold"><span>{titles[mission.id][language]}{mission.id === "research" ? " · " + TECH_SUBJECTS[progress.focus][language] : ""}</span><span className="text-amber-200">+{n.format(mission.reward)}</span></div>
        <p className="mt-1 text-xs text-slate-200">{n.format(Math.min(Math.floor(mission.seconds / 60), mission.target / 60))} / {n.format(mission.target / 60)} {ar ? "دقيقة" : "min"}</p>
        <progress className="galaxy-colony-progress mt-1 block h-1.5 w-full" aria-label={titles[mission.id][language]} value={Math.min(mission.seconds,mission.target)} max={mission.target}/>
        {done && <p className="mt-1 flex items-center gap-1 text-xs font-bold text-emerald-300"><CheckCircle2 className="size-3.5"/>{ar ? "مكتملة · المكافأة محسوبة" : "Completed · reward credited"}</p>}
      </article>;
    })}</div>
    <button type="button" onClick={onStudy} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-sky-300/15 text-sm font-bold"><Rocket className="size-4"/>{ar ? "ابدأ الدراسة" : "Start studying"}</button>
    <p className="mt-2 text-xs text-amber-200">{ar ? "إمدادات المهمات المتراكمة" : "Lifetime mission credits"}: {n.format(progress.missionCredits)}</p>
    <h3 className="mt-4 flex items-center gap-2 border-t border-white/15 pt-3 text-sm font-black"><FlaskConical className="size-4 text-violet-300"/>{ar ? "شجرة التكنولوجيا" : "Technology tree"}</h3>
    {TECH_IDS.map(subject => {
      const meta = TECH_SUBJECTS[subject], minutes = Math.floor(progress.totals[subject]/60);
      const level = Math.min(5, 1 + Math.floor(minutes/UPGRADE_MINUTES));
      const buildings = (Object.keys(BUILDING_SUBJECT) as (keyof typeof BUILDING_SUBJECT)[]).filter(id => BUILDING_SUBJECT[id] === subject);
      return <div key={subject} className="mt-2 rounded-xl bg-white/5 p-2 text-xs">
        <div className="flex justify-between gap-2 font-bold"><span style={{color: meta.color}}>{meta[language]}</span><span>Lv. {level}/5</span></div>
        <progress aria-label={meta[language]} value={level === 5 ? UPGRADE_MINUTES : minutes%UPGRADE_MINUTES} max={UPGRADE_MINUTES} className="galaxy-colony-progress mt-2 block h-1.5 w-full"/>
        <p className="mt-1 text-slate-200">{level === 5 ? (ar ? "المستوى الأقصى" : "Max level") : (ar ? "متبقي للتطوير: " : "Next upgrade: ") + n.format(UPGRADE_MINUTES-minutes%UPGRADE_MINUTES) + (ar ? " دقيقة" : " min")}</p>
        <p className="mt-1 text-slate-300">{buildings.map(id => GALAXY_ITEMS[id][language] + (placements[id] ? " ✓" : "") + " (Lv. " + buildingLevel(id, progress) + ")").join(" · ")}</p>
      </div>;
    })}
    <p className="mt-2 text-[11px] text-sky-100">{ar ? "كل ساعة دراسة بالمادة ترفع مستوى مبانيها تلقائياً حتى ٥؛ التأثير يعمل بعد البناء والتشغيل." : "Every hour of subject study upgrades its technology automatically to level 5; benefits apply after building and powering it."}</p>
  </section>;
}
