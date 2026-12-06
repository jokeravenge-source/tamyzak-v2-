import { AlertTriangle, ArrowRight, ShieldCheck, UserRound } from "lucide-react";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import type { AppLanguage } from "@/components/LanguageGate";
import { useStudyStatus } from "@/hooks/useStudyStatus";
import type { ProfileCharacter } from "@/lib/profileCharacter";
import type { GalaxyPlanet, GalaxyPlot, GalaxyPosition } from "./catalog";
import { GalaxyMap } from "./GalaxyMap";
import type { DecorItem, DecorMap } from "./shop";
import { COLONY_METERS, type ColonyNeed, type ColonyResources } from "./survival";

const states = {
  en: { studying: "Studying", rest: "Resting", paused: "Paused", exploring: "Exploring", orbit: "In orbit" },
  ar: { studying: "يدرس", rest: "استراحة", paused: "متوقف مؤقتاً", exploring: "يستكشف", orbit: "في المدار" },
};

export function GalaxyPlayerHud({ account, profile, title, language, walking }: {
  account: string;
  profile: ProfileCharacter | null;
  title: string;
  language: AppLanguage;
  walking: boolean;
}) {
  const status = useStudyStatus(account);
  const state = status === "ready" ? walking ? "exploring" : "orbit" : status;
  return <div className="galaxy-player-card">
    <div className="galaxy-player-portrait">
      {profile ? <CharacterAvatar gender={profile.gender} traits={profile.traits} size={40} /> : <UserRound aria-hidden="true" className="size-5 text-sky-100" />}
    </div>
    <div className="min-w-0">
      <h2 className="truncate text-sm font-black text-white sm:text-base">{title}</h2>
      <p role="status" className="galaxy-player-state" data-state={state}>
        <span aria-hidden="true" />{states[language][state]}
      </p>
    </div>
  </div>;
}

export function GalaxySurvivalHud({ resources, language, priority, onGuide }: {
  resources: ColonyResources;
  language: AppLanguage;
  priority: { need: ColonyNeed; label: string } | null;
  onGuide: () => void;
}) {
  const ar = language === "ar";
  const percent = new Intl.NumberFormat(ar ? "ar-IQ" : "en", { style: "percent" });
  const need = COLONY_METERS.find(meter => meter.id === priority?.need);
  return <section className="galaxy-life-support" aria-label={ar ? "دعم حياة الشخصية" : "Player life support"}>
    <div className="galaxy-life-meters">
      {COLONY_METERS.map(({ id, Icon, color, ...label }) => {
        const value = resources.levels[id];
        return <div key={id} className="galaxy-life-meter" data-priority={id === priority?.need}>
          <span className="galaxy-life-value"><Icon aria-hidden="true" size={13} style={{ color }} /><bdi>{percent.format(value / 100)}</bdi></span>
          <span className="galaxy-life-label">{label[language]}</span>
          <div className="galaxy-life-track" role="progressbar" aria-label={label[language]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
            <div style={{ width: value + "%", backgroundColor: color }} />
          </div>
        </div>;
      })}
    </div>
    <button type="button" className="galaxy-life-next" data-priority={!!priority} onClick={onGuide}
      aria-label={priority ? priority.label + (ar ? "، افتح دليل البقاء" : ", open survival guide") : ar ? "افتح دليل البقاء" : "Open survival guide"}>
      {priority ? <AlertTriangle aria-hidden="true" size={16} /> : <ShieldCheck aria-hidden="true" size={16} />}
      <span>{priority && need ? <><strong>{need[language]}</strong> · {priority.label}</> : (ar ? "أنظمة البقاء مستقرة" : "Life support stable")}</span>
      <ArrowRight aria-hidden="true" size={15} className="galaxy-life-arrow" />
    </button>
  </section>;
}

export function GalaxyMiniMap({ world, language, resources, decor, location, heading, selectedPlot, selectedDecorSlot, previewDecor }: {
  world: GalaxyPlanet;
  language: AppLanguage;
  resources?: ColonyResources;
  decor?: DecorMap;
  location: GalaxyPosition;
  heading: number;
  selectedPlot: GalaxyPlot | null;
  selectedDecorSlot: number | null;
  previewDecor?: DecorItem | null;
}) {
  return <figure className="galaxy-player-map">
    <GalaxyMap world={world} language={language} resources={resources} decor={decor} selectedPlot={selectedPlot}
      selectedSlot={selectedDecorSlot} player={{ ...location, heading }}
      preview={previewDecor && selectedDecorSlot !== null && !decor?.[selectedDecorSlot] ? { slot: selectedDecorSlot, item: previewDecor } : undefined} />
  </figure>;
}
