import type { GalaxyItem, GalaxyPlacements } from "./catalog";
import { buildingLevel, type MissionProgress } from "./missions";

export const POWER_COST = { beacon: 5, solar: 0, greenhouse: 20, habitat: 25, relay: 10, telescope: 10, shuttle: 20 } as const satisfies Record<GalaxyItem, number>;
const PRIORITY = ["beacon", "habitat", "greenhouse", "relay", "telescope", "shuttle"] as const;
const clamp = (value: number) => Math.max(0, Math.min(100, Math.floor(value)));

export function colonyResources(studySeconds: number, placements: GalaxyPlacements, progress?: MissionProgress, upgrades?: Partial<Record<GalaxyItem,number>>) {
  const minutes = Math.floor(Math.max(0, studySeconds) / 60);
  const missionCredits = progress?.missionCredits ?? 0;
  const supply = Math.floor(minutes / 15) + missionCredits;
  const levels = Object.fromEntries(Object.keys(POWER_COST).map(id => [id, buildingLevel(id as GalaxyItem, progress)])) as Record<GalaxyItem, number>;
  const boost = (id: GalaxyItem) => levels[id] - 1 + Math.max(0, (upgrades?.[id] ?? 1) - 1);
  const reserve = Math.min(30, supply);
  const generation = 15 + (placements.solar ? 85 + boost("solar") * 8 : 0) + Math.min(10, supply);
  let remaining = generation;
  const active: Record<GalaxyItem, boolean> = { beacon: false, solar: !!placements.solar, greenhouse: false, habitat: false, relay: false, telescope: false, shuttle: false };
  for (const id of PRIORITY) {
    if (placements[id] && remaining >= POWER_COST[id]) {
      active[id] = true;
      remaining -= POWER_COST[id];
    }
  }
  const research = active.habitat ? Math.min(5, 1 + Math.floor(minutes / 120)) : 0;
  const oxygen = clamp(20 + reserve + (active.greenhouse ? 30 + boost("greenhouse") * 4 : 0) + (active.habitat ? 25 + boost("habitat") * 3 : 0) + research);
  const food = clamp(20 + reserve + (active.greenhouse ? 45 + boost("greenhouse") * 5 : 0) + research);
  const water = clamp(25 + reserve + (active.habitat ? 30 + boost("habitat") * 4 : 0) + (active.greenhouse ? 10 + boost("greenhouse") * 2 : 0) + research);
  const safety = clamp(20 + reserve + (active.beacon ? 15 + boost("beacon") * 2 : 0) + (active.relay ? 10 + boost("relay") * 2 : 0) + (active.habitat ? 20 + boost("habitat") * 2 : 0) + (active.telescope ? 10 + boost("telescope") * 2 : 0) + (active.shuttle ? boost("shuttle") * 2 : 0));
  return { minutes, supply, missionCredits, buildingLevels: levels, gearLevels: upgrades ?? {}, generation, remaining, demand: generation - remaining, active, research,
    levels: { energy: clamp(generation), oxygen, food, water, safety } };
}

export type ColonyResources = ReturnType<typeof colonyResources>;
