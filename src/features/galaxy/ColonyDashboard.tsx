import { Droplets, Leaf, Shield, Wind, Zap, Rocket, SatelliteDish, Telescope, FlaskConical } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { GALAXY_ITEMS, type GalaxyPlacements } from "./catalog";
import { POWER_COST, type ColonyResources } from "./survival";

const bars = [
  { id: "energy", ar: "الطاقة", en: "Energy", Icon: Zap, color: "#facc15" },
  { id: "oxygen", ar: "الأوكسجين", en: "Oxygen", Icon: Wind, color: "#7dd3fc" },
  { id: "food", ar: "الغذاء", en: "Food", Icon: Leaf, color: "#6ee7b7" },
  { id: "water", ar: "المياه", en: "Water", Icon: Droplets, color: "#93c5fd" },
  { id: "safety", ar: "الأمان", en: "Safety", Icon: Shield, color: "#c4b5fd" },
] as const;

export function ColonyDashboard({ state, placements, language, onTravel, onCommunicate, onSurvey, compact = false }: {
  state: ColonyResources; placements: GalaxyPlacements; language: AppLanguage;
  onTravel?: () => void; onCommunicate?: () => void; onSurvey?: () => void; compact?: boolean;
}) {
  const ar = language === "ar";
  const n = new Intl.NumberFormat(ar ? "ar-IQ" : "en");
  return <section aria-label={ar ? "أنظمة البقاء" : "Survival systems"} className="rounded-2xl border border-sky-400/25 bg-gradient-to-br from-[#102b46] via-[#182744] to-[#30254b] p-3 text-white shadow-sm">
    <h2 className="flex items-center gap-2 text-sm font-black"><Shield aria-hidden="true" className="size-4 text-emerald-300"/>{ar ? "مركز قيادة المستعمرة" : "Colony command center"}</h2>
    <p className="mt-1 text-[11px] leading-relaxed text-sky-100">{ar ? "مؤشرات قدرة البقاء حسب دراستك المحفوظة والمباني العاملة. لا تنخفض بغيابك." : "Readiness based on saved study and operational buildings. No offline decay."}</p>
    <div className="mt-3 grid grid-cols-2 gap-2">
      {bars.map(({id, Icon, color, ...label}) => <div key={id} className="rounded-xl bg-black/20 p-2">
        <div className="flex items-center gap-1.5 text-xs font-bold"><Icon aria-hidden="true" className="size-4" style={{color}}/><span className="flex-1">{label[language]}</span><bdi>{n.format(state.levels[id])}%</bdi></div>
        <div role="progressbar" aria-label={label[language]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.levels[id]} className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full transition-[width] motion-reduce:transition-none" style={{width: state.levels[id] + "%", background: color}}/></div>
      </div>)}
      <div className="rounded-xl bg-black/20 p-2 text-xs"><p className="font-bold text-amber-200">{ar ? "طاقة متاحة" : "Spare power"}</p><p className="mt-1 font-black"><bdi>{n.format(state.remaining)} / {n.format(state.generation)}</bdi></p></div>
    </div>
    <p className="mt-2 text-xs text-sky-100">{ar ? "إمدادات الدراسة" : "Study supply credits"}: <bdi>{n.format(state.supply)}</bdi> · {ar ? "كل ١٥ دقيقة دراسة محفوظة = وحدة إمداد" : "1 credit per 15 saved study minutes"}</p>
    {state.missionCredits > 0 && <p className="mt-1 text-xs text-amber-200">{ar ? "منها مكافآت المهمات: " : "Includes mission rewards: "}{n.format(state.missionCredits)}</p>}
    {!compact && <div className="mt-3 space-y-1.5">{(Object.keys(GALAXY_ITEMS) as (keyof typeof GALAXY_ITEMS)[]).map(id => {
      const item = GALAXY_ITEMS[id], Icon = item.icon;
      return <div key={id} className="flex items-center gap-2 rounded-lg bg-white/5 p-2 text-xs">
        <Icon aria-hidden="true" className="size-4 shrink-0" style={{color: item.color}}/><span className="flex-1 font-semibold">{item[language]} <span className="text-sky-200">Lv. {state.buildingLevels[id]}{(state.gearLevels[id]??1)>1 ? " · G"+state.gearLevels[id] : ""}</span></span>
        <span className={state.active[id] ? "text-emerald-300" : placements[id] ? "text-amber-200" : "text-slate-300"}>{state.active[id] ? (ar ? "يعمل" : "Online") : placements[id] ? (ar ? "يحتاج طاقة" : "Needs power") : (ar ? "غير مبني" : "Not built")}</span>
        {POWER_COST[id] > 0 && <span className="text-amber-100"><bdi>{POWER_COST[id]}</bdi> W</span>}
      </div>;
    })}</div>}
    <div className="mt-3 grid gap-2">
      <div className="flex items-center gap-2 rounded-xl bg-white/10 p-2 text-xs"><FlaskConical aria-hidden="true" className="size-4 text-violet-300"/><span className="flex-1">{ar ? "مستوى الأبحاث" : "Research level"}</span><bdi>{state.research}/5</bdi></div>
      {!compact && <p className="text-[11px] text-slate-300">{ar ? "مركز أبحاث عامل + كل ساعتين دراسة ترفع المستوى (حتى ٥)." : "An operational habitat and every 2 hours of study raise research (up to 5)."}</p>}
      {onSurvey && <button type="button" disabled={!state.active.telescope} onClick={onSurvey} className="flex min-h-10 items-center gap-2 rounded-xl border border-sky-300/30 bg-white/10 px-3 text-xs font-bold disabled:opacity-40"><Telescope className="size-4"/>{ar ? "مسح مواقع الكوكب" : "Survey planet sites"}</button>}
      {onCommunicate && <button type="button" disabled={!state.active.relay} onClick={onCommunicate} className="flex min-h-10 items-center gap-2 rounded-xl border border-sky-300/30 bg-white/10 px-3 text-xs font-bold disabled:opacity-40"><SatelliteDish className="size-4"/>{ar ? "فتح الاتصالات" : "Open communications"}</button>}
      {onTravel && <button type="button" disabled={!state.active.shuttle} onClick={onTravel} className="flex min-h-10 items-center gap-2 rounded-xl border border-sky-300/30 bg-white/10 px-3 text-xs font-bold disabled:opacity-40"><Rocket className="size-4"/>{ar ? "إطلاق رحلة بين الكواكب" : "Launch planet visit"}</button>}
    </div>
  </section>;
}
