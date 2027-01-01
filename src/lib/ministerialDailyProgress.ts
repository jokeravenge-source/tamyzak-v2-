import { supabase } from "@/integrations/supabase/client";
import { questionKey } from "@/lib/topicMastery";

type ProgressArgs = {
  record_ministerial_solved: { _subject: string; _chapter: string; _question_key: string };
  daily_ministerial_solved_count: Record<string, never>;
};
type ProgressRpc = <Name extends keyof ProgressArgs>(name: Name, args: ProgressArgs[Name]) =>
  PromiseLike<{ data: unknown; error: unknown }>;

const rpc: ProgressRpc = (name, args) => (supabase.rpc as unknown as ProgressRpc).call(supabase, name, args);

/** Returns true only after the server acknowledges the current user's receipt. */
export async function saveMinisterialSolved(subject: string, chapter: number, question: string) {
  if (!question.trim()) return false;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    const { data, error } = await rpc("record_ministerial_solved", {
      _subject: subject, _chapter: String(chapter), _question_key: questionKey(question),
    });
    if (error || data !== true) return false;
    window.dispatchEvent(new Event("app:progress-updated"));
    return true;
  } catch {
    return false;
  }
}

/** null means unavailable (not zero). The RPC scopes the date/account on the server. */
export async function loadDailyMinisterialSolvedCount(): Promise<number | null> {
  try {
    const { data, error } = await rpc("daily_ministerial_solved_count", {});
    return !error && typeof data === "number" && Number.isSafeInteger(data) && data >= 0 ? data : null;
  } catch {
    return null;
  }
}
