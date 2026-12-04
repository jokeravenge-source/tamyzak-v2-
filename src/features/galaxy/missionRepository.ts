import { supabase } from "@/integrations/supabase/client";
import type { SavedSession } from "./missions";

export async function getGalaxyStudySessions(account: string): Promise<SavedSession[]> {
  const sessions: SavedSession[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("study_sessions")
      .select("id, created_at, duration_seconds, subject")
      .eq("user_id", account)
      .order("created_at", { ascending: true }).order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    sessions.push(...(data ?? []));
    if (!data || data.length < pageSize) return sessions;
  }
}
