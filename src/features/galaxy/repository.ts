import { supabase } from "@/integrations/supabase/client";
import { GALAXY_BIOMES, GALAXY_ITEMS, GALAXY_PLOTS, type GalaxyBiome, type GalaxyItem, type GalaxyPlacements, type GalaxyPlot } from "./catalog";

export type GalaxyReward = { id: GalaxyItem; minutes: number; days: number; unlocked: boolean };
export type GalaxyWorld = {
  biome: GalaxyBiome;
  seed: number;
  studySeconds: number;
  studyDays: number;
  items: GalaxyReward[];
  placements: GalaxyPlacements;
};

export type GalaxyPlacement = { item: GalaxyItem; plot: GalaxyPlot | 0 };

type GalaxyRpc = (name: "study_galaxy", args: { _expected_account: string; _item?: GalaxyItem; _plot?: GalaxyPlot | 0 }) =>
  PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;

const own = (record: object, key: unknown) => typeof key === "string" && Object.prototype.hasOwnProperty.call(record, key);
const isCount = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0;

function asWorld(data: unknown): GalaxyWorld {
  const world = data as GalaxyWorld | null;
  if (!world || !own(GALAXY_BIOMES, world.biome) || !isCount(world.seed) ||
    !isCount(world.studySeconds) || !isCount(world.studyDays) ||
    !Array.isArray(world.items) || !world.items.length || world.items.some(item =>
      !item || !own(GALAXY_ITEMS, item.id) || !isCount(item.minutes) || !isCount(item.days) || typeof item.unlocked !== "boolean") ||
    !world.placements || Array.isArray(world.placements) || typeof world.placements !== "object" ||
    Object.entries(world.placements).some(([id, plot]) =>
      !world.items.some(item => item.id === id && item.unlocked) || !GALAXY_PLOTS.some(site => site.id === plot))) {
    throw new Error("galaxy_invalid_world");
  }
  return world;
}

export async function getGalaxyWorld(account: string, change?: GalaxyPlacement): Promise<GalaxyWorld> {
  const rpc = supabase.rpc as unknown as GalaxyRpc;
  const { data, error } = await rpc.call(supabase, "study_galaxy", {
    _expected_account: account,
    ...(change ? { _item: change.item, _plot: change.plot } : {}),
  });
  if (error) throw new Error(error.code === "PGRST202" ? "galaxy_not_deployed" : error.message);
  return asWorld(data);
}
