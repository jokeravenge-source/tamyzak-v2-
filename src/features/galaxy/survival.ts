import type { GalaxyItem, GalaxyPlacements } from "./catalog";

export const POWER_COST = { beacon: 5, solar: 0, greenhouse: 20, habitat: 25, relay: 10, telescope: 10, shuttle: 20 } as const satisfies Record<GalaxyItem, number>;
const PRIORITY = ["beacon", "habitat", "greenhouse", "relay", "telescope", "shuttle"] as const;
const clamp = (value: number) => Math.max(0, Math.min(100, Math.floor(value)));

export function colonyResources(studySeconds: number, placements: GalaxyPlacements) {
  const minutes = Math.floor(Math.max(0, studySeconds) / 60);
  const supply = Math.floor(minutes / 15);
  const reserve = Math.min(30, supply);
  const generation = 15 + (placements.solar ? 85 : 0) + Math.min(10, supply);
  let remaining = generation;
  const active: Record<GalaxyItem, boolean> = { beacon: false, solar: !!placements.solar, greenhouse: false, habitat: false, relay: false, telescope: false, shuttle: false };
  for (const id of PRIORITY) {
    if (placements[id] && remaining >= POWER_COST[id]) {
      active[id] = true;
      remaining -= POWER_COST[id];
    }
  }
  const research = active.habitat ? Math.min(5, 1 + Math.floor(minutes / 120)) : 0;
  const oxygen = clamp(20 + reserve + (active.greenhouse ? 30 : 0) + (active.habitat ? 25 : 0) + research);
  const food = clamp(20 + reserve + (active.greenhouse ? 45 : 0) + research);
  const water = clamp(25 + reserve + (active.habitat ? 30 : 0) + (active.greenhouse ? 10 : 0) + research);
  const safety = clamp(20 + reserve + (active.beacon ? 15 : 0) + (active.relay ? 10 : 0) + (active.habitat ? 20 : 0) + (active.telescope ? 10 : 0));
  return { minutes, supply, generation, remaining, demand: generation - remaining, active, research,
    levels: { energy: clamp(generation), oxygen, food, water, safety } };
}

export type ColonyResources = ReturnType<typeof colonyResources>;
