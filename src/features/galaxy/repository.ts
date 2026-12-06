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
  if (error) {
    const awaitingMigration = error.code === "PGRST202" || error.message === "galaxy_admin_only";
    throw new Error(awaitingMigration ? "galaxy_not_deployed" : error.message);
  }
  return asWorld(data);
}

export type GalaxyVisibility = "private" | "friends" | "public";
export type GalaxyStamp = "star" | "orbit" | "leaf";
export type GalaxyHost = Pick<GalaxyWorld, "biome" | "seed"> & { id: string; name: string | null; friend: boolean; buildings: number };
export type GalaxyVisit = Pick<GalaxyWorld, "biome" | "seed" | "placements"> & { name: string | null; stamp: GalaxyStamp | null };
export type GalaxyGuestbook = { visibility: GalaxyVisibility | null; entries: { name: string | null; stamp: GalaxyStamp; at: string }[] };

type GalaxySocial = {
  discover: { args: { _value: string }; result: GalaxyHost[] };
  visit: { args: { _target: string }; result: GalaxyVisit };
  stamp: { args: { _target: string; _value: GalaxyStamp }; result: GalaxyStamp };
  guestbook: { args: Record<string, never>; result: GalaxyGuestbook };
  visibility: { args: { _value: GalaxyVisibility }; result: GalaxyVisibility };
};
type GalaxySocialRpc = (name: "study_galaxy_social", args: {
  _expected_account: string; _action: keyof GalaxySocial; _target?: string; _value?: string;
}) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;

export async function galaxySocial<A extends keyof GalaxySocial>(
  account: string,
  action: A,
  args: GalaxySocial[A]["args"],
): Promise<GalaxySocial[A]["result"]> {
  const rpc = supabase.rpc as unknown as GalaxySocialRpc;
  const { data, error } = await rpc.call(supabase, "study_galaxy_social", {
    _expected_account: account,
    _action: action,
    ...args,
  });
  if (error) throw new Error(error.code === "PGRST202" ? "galaxy_not_deployed" : error.message);
  return data as GalaxySocial[A]["result"];
}
