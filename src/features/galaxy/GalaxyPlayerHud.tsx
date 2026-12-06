import { UserRound } from "lucide-react";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import type { AppLanguage } from "@/components/LanguageGate";
import { useStudyStatus } from "@/hooks/useStudyStatus";
import type { ProfileCharacter } from "@/lib/profileCharacter";
import { GALAXY_BIOMES, GALAXY_ITEMS, GALAXY_PLOTS, itemAtPlot, type GalaxyPlanet, type GalaxyPlot, type GalaxyPosition } from "./catalog";
import { ISLAND_MAP } from "./islandLayout";
import { DECOR, DECOR_SLOTS, type DecorMap } from "./shop";
import type { ColonyResources } from "./survival";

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

export function GalaxyMiniMap({ world, language, resources, decor, location, heading, selectedPlot, selectedDecorSlot }: {
  world: GalaxyPlanet;
  language: AppLanguage;
  resources?: ColonyResources;
  decor?: DecorMap;
  location: GalaxyPosition;
  heading: number;
  selectedPlot: GalaxyPlot | null;
  selectedDecorSlot: number | null;
}) {
  const ar = language === "ar";
  const biome = GALAXY_BIOMES[world.biome];
  return <figure className="galaxy-player-map">
    <svg viewBox="-25 -20 50 40" role="img" aria-label={ar ? "خريطة مواقع البناء والشخصية" : "Map of buildings and player"}>
      <path d={ISLAND_MAP.land} fill={biome.land} opacity=".59" />
      <path d={ISLAND_MAP.terraces} fill={biome.peak} opacity=".25" />
      <path d={ISLAND_MAP.river} fill={biome.glow} opacity=".78" />
      <path d={ISLAND_MAP.roads} fill="#b9aa92" opacity=".74" />
      {DECOR_SLOTS.map(({ id, x, z }) => {
        const piece = decor?.[id];
        const selected = id === selectedDecorSlot;
        if (!piece && !selected) return null;
        return <circle key={id} cx={x} cy={z} r={selected ? "1.24" : ".83"}
          fill={piece ? DECOR[piece.item].color : "none"} stroke={selected ? "#ffcb78" : "#102138"} strokeWidth={selected ? ".45" : ".27"}>
          <title>{piece ? DECOR[piece.item][language] : ar ? "موقع الزينة المحدد" : "Selected decoration site"}</title>
        </circle>;
      })}
      {GALAXY_PLOTS.map(({ id, x, z }) => {
        const item = itemAtPlot(world.placements, id);
        if (!item && id !== selectedPlot) return null;
        const color = id === selectedPlot ? "#ffcb78" : item && resources && !resources.active[item] ? "#e7a56f" : "#a2f2b8";
        const Icon = item ? GALAXY_ITEMS[item].icon : null;
        return <g key={id}>
          <title>{item ? GALAXY_ITEMS[item][language] : ar ? "موقع البناء المحدد" : "Selected build site"}</title>
          <rect x={x - 2.1} y={z - 2.1} width="4.2" height="4.2" rx="1.05" fill="#102138" stroke={color} strokeWidth=".43" />
          {Icon && <Icon x={x - 1.55} y={z - 1.55} width="3.1" height="3.1" color={color} strokeWidth={2.6} aria-hidden="true" />}
        </g>;
      })}
      <g transform={"translate(" + location.x + " " + location.z + ") rotate(" + heading * 180 / Math.PI + ")"}>
        <title>{ar ? "موقعك" : "You"}</title>
        <path d="M0 -2.8 1.85 1.7 0 1 -1.85 1.7Z" fill="white" stroke="#081426" strokeWidth=".35" />
      </g>
    </svg>
  </figure>;
}
