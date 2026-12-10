import { supabase } from "@/integrations/supabase/client";
import { parseProfileUsername } from "./profileUsername";

export type DirectoryStudent = { user_id: string; display_name: string; username?: string | null };

export async function searchStudentDirectory(query: string, signal: AbortSignal): Promise<DirectoryStudent[]> {
  const term = query.trim();
  const byUsername = term.startsWith("@");
  const clean = byUsername ? parseProfileUsername(term) : term.replace(/[%_\\]/g, "").slice(0, 60);
  if (!clean || clean.length < 2) return [];
  const { data: auth } = await supabase.auth.getUser();
  if (signal.aborted) return [];
  if (!auth.user) throw new Error("AUTH_REQUIRED");
  const students = supabase.from("profiles").select("user_id,display_name,username").neq("user_id", auth.user.id);
  const matches = byUsername ? students.eq("username", clean) : students.ilike("display_name", `%${clean}%`);
  const { data, error } = await matches.order("display_name").limit(8).abortSignal(signal);
  if (error) throw error;
  return data ?? [];
}
