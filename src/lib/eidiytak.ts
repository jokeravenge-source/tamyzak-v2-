import { useQuery } from "@tanstack/react-query";
import type { CharacterTraits, Gender } from "@/components/CharacterAvatar";
import type { AppLanguage } from "@/components/LanguageGate";
import { supabase } from "@/integrations/supabase/client";

export type EidiytakLeader = {
  place: number;
  seconds: number;
  name: string | null;
  mine: boolean;
  // Optional so older contest RPC responses still render safely.
  gender?: Gender | null;
  traits?: Partial<CharacterTraits> | null;
};

export type EidiytakState = {
  phase: "upcoming" | "open" | "review" | "final";
  startsAt: string;
  endsAt: string;
  joined: boolean;
  seconds: number;
  place: number | null;
  entrantCount: number;
  tiedFirst: boolean;
  leaders: EidiytakLeader[];
};

type EidiytakRpc = (
  name: "get_eidiytak" | "join_eidiytak" | "finalize_eidiytak",
  args?: { _include_board: boolean },
) => Promise<{ data: EidiytakState | null; error: { message: string } | null }>;

export async function eidiytakRequest(action: "read" | "join" | "finalize", board = true) {
  const rpc = supabase.rpc as unknown as EidiytakRpc;
  const { data, error } = await (action === "read"
    ? rpc.call(supabase, "get_eidiytak", { _include_board: board })
    : rpc.call(supabase, action === "join" ? "join_eidiytak" : "finalize_eidiytak"));
  if (error || !data) throw new Error(error?.message ?? "eidiytak_unavailable");
  return data;
}

export function useEidiytak(userId: string | null, board = false) {
  return useQuery({
    queryKey: ["eidiytak", userId, board],
    queryFn: () => eidiytakRequest("read", board),
    enabled: !!userId,
    staleTime: 60_000,
    refetchInterval: board ? 60_000 : false,
    retry: false,
  });
}

export function contestDate(value: string, language: AppLanguage) {
  return new Intl.DateTimeFormat(language === "ar" ? "ar-IQ" : "en-GB", {
    timeZone: "Asia/Baghdad", dateStyle: "medium", timeStyle: "short", hourCycle: "h23",
  }).format(new Date(value));
}

export function contestTime(seconds: number, language: AppLanguage) {
  const number = new Intl.NumberFormat(language === "ar" ? "ar-IQ" : "en-GB", { minimumIntegerDigits: 2 });
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(part => number.format(part)).join(":");
}
