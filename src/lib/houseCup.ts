import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

import type { House } from "./houseColors";
export type Member = { house: House; wearing: boolean };
export type Score = { house: House; points: number; members: number; mine: number; captain: string | null; isCaptain: boolean };
export type CupRegistration = { perHouseLimit: number; closed: boolean };
type Result = { member: Member | null; board?: Score[]; registration?: CupRegistration };
export type CupAction = "outfit" | "board" | "join" | "wear" | "remove";
export class CupNotReady extends Error {}
export class CupRegistrationFull extends Error {
  constructor(public registration: CupRegistration) { super("cup_registration_closed"); }
}

export async function cupRequest(action: CupAction) {
  const rpc = supabase.rpc as unknown as (name: "house_cup", args: { _action: CupAction }) =>
    Promise<{ data: Result | null; error: unknown }>;
  const { data, error } = await rpc.call(supabase, "house_cup", { _action: action });
  // PostgREST reports a missing RPC before the competition migration goes live.
  if (error && typeof error === "object" && "code" in error && error.code === "PGRST202") {
    throw new CupNotReady("house_cup_not_installed");
  }
  if (!error && action === "join" && !data?.member && data?.registration?.closed) {
    throw new CupRegistrationFull(data.registration);
  }
  if (error || !data || (action === "board" && data.board?.length !== 4)
    || (action !== "board" && action !== "outfit" && !data.member)) throw new Error("cup_unavailable");
  return data;
}
export const outfitKey = (id: string) => ["cup-outfit", id] as const;
export function useCupOutfit(id: string) {
  return useQuery({ queryKey: outfitKey(id), enabled: !!id, staleTime: 300000, retry: false,
    queryFn: async () => (await cupRequest("outfit")).member });
}
