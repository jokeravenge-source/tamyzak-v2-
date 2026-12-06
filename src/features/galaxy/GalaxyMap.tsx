import type { MouseEvent } from "react";
import type { AppLanguage } from "@/components/LanguageGate";
import { GALAXY_BIOMES, GALAXY_ITEMS, GALAXY_PLOTS, itemAtPlot, type GalaxyPlanet, type GalaxyPlot, type GalaxyPosition } from "./catalog";
import { ISLAND_MAP } from "./islandLayout";
import { DECOR, DECOR_SLOTS, type DecorItem, type DecorMap } from "./shop";
import type { ColonyResources } from "./survival";

const mapWidth = 50;
const mapHeight = 40;

export function GalaxyMap({ world, language, resources, decor, selectedPlot, selectedSlot, preview, player, placement }: {
  world: GalaxyPlanet;
  language: AppLanguage;
  resources?: ColonyResources;
  decor?: DecorMap;
  selectedPlot?: GalaxyPlot | null;
  selectedSlot?: number | null;
  preview?: { slot: number; item: DecorItem };
  player?: GalaxyPosition & { heading: number };
  placement?: { disabled: boolean; onSelect: (slot: number) => void };
}) {
  const ar = language === "ar";
  const biome = GALAXY_BIOMES[world.biome];
  const chooseSite = (event: MouseEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const scale = bounds.width / mapWidth;
    const x = (event.clientX - bounds.left) / scale - mapWidth / 2;
    const z = (event.clientY - bounds.top) / scale - mapHeight / 2;
    // Snap to the closest pad so nearby markers never intercept each other's taps.
    let distance = 22 / scale;
    let slot: number | undefined;
    for (const site of DECOR_SLOTS) {
      const next = Math.hypot(site.x - x, site.z - z);
      if (next < distance) {
        distance = next;
        slot = site.id;
      }
    }
    if (slot !== undefined) placement?.onSelect(slot);
  };

  return <svg viewBox={`-${mapWidth / 2} -${mapHeight / 2} ${mapWidth} ${mapHeight}`}
    role="img" aria-label={placement ? (ar ? "خريطة مواقع الزينة" : "Decoration site map") : (ar ? "خريطة المباني والشخصية" : "Map of buildings and player")}
    onClick={placement && !placement.disabled ? chooseSite : undefined}>
    <path d={ISLAND_MAP.land} fill={biome.land} opacity=".67" />
    <path d={ISLAND_MAP.terraces} fill={biome.peak} opacity=".27" />
    <path d={ISLAND_MAP.river} fill={biome.glow} opacity=".80" />
    <path d={ISLAND_MAP.roads} fill="#d0bea2" opacity=".75" />
    {GALAXY_PLOTS.map(({ id, x, z }) => {
      const item = itemAtPlot(world.placements, id);
      if (!item && id !== selectedPlot) return null;
      const color = id === selectedPlot ? "#ffcb78" : item && resources && !resources.active[item] ? "#e7a56f" : "#a2f2b8";
      const Icon = item ? GALAXY_ITEMS[item].icon : null;
      return <g key={id}>
        <title>{item ? GALAXY_ITEMS[item][language] : ar ? "موقع البناء المحدد" : "Selected build site"}</title>
        <rect x={x - 1.75} y={z - 1.75} width="3.5" height="3.5" rx=".85" fill="#11243b" stroke={color} strokeWidth=".34" />
        {Icon && <Icon x={x - 1.25} y={z - 1.25} width="2.5" height="2.5" color={color} strokeWidth={2.5} aria-hidden="true" />}
      </g>;
    })}
    {DECOR_SLOTS.map(({ id, x, z }) => {
      const piece = decor?.[id];
      const proposed = preview?.slot === id;
      const itemId = proposed ? preview.item : piece?.item;
      const item = itemId ? DECOR[itemId] : undefined;
      const selected = id === selectedSlot || proposed;
      if (!placement && !item && !selected) return null;
      const Icon = item?.icon;
      const highlight = selected ? "#ffe09e" : item?.color ?? "#d8ecff";
      return <g key={id} transform={`translate(${x} ${z})`} data-decor-site={id}
        data-state={proposed ? "preview" : item ? "placed" : "empty"}>
        <title>{item ? `${proposed ? (ar ? "معاينة · " : "Preview · ") : ""}${item[language]}` : (ar ? "موقع زينة " : "Decoration site ") + id.toLocaleString(ar ? "ar-IQ" : "en")}</title>
        <circle r={item && placement ? 1.52 : selected ? 1.23 : .89}
          fill={item && !placement && !proposed ? item.color : "#101d36"}
          stroke={highlight} strokeWidth={selected ? ".39" : ".24"} strokeDasharray={proposed ? ".92 .43" : undefined} />
        {Icon && placement
          ? <Icon x="-1" y="-1" width="2" height="2" color={highlight} strokeWidth={2.4} aria-hidden="true" />
          : !item && placement && <path d="M-.37 0 H.37 M0 -.37 V.37" stroke={highlight} strokeWidth=".24" strokeLinecap="round" />}
      </g>;
    })}
    {player && <g transform={`translate(${player.x} ${player.z}) rotate(${player.heading * 180 / Math.PI})`}>
      <title>{ar ? "موقعك" : "You"}</title>
      <path d="M0 -2.8 1.85 1.7 0 1 -1.85 1.7Z" fill="white" stroke="#081426" strokeWidth=".35" />
    </g>}
  </svg>;
}
