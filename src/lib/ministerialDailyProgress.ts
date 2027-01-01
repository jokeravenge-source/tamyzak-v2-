import { supabase } from "@/integrations/supabase/client";
import { questionKey } from "@/lib/topicMastery";

export type MinisterialAssessment = {
  subject: string; chapter: number; question: string; identityQuestion?: string;
  modelAnswer: string; language: "ar" | "en"; studentAnswer?: string; good: boolean;
};
export type DailyMinisterialCounts = { total: number; good: number; needs_review: number };
type ProgressArgs = {
  record_ministerial_solved: { _subject: string; _chapter: string; _question_key: string; _good: boolean;
    _question: string; _model_answer: string; _language: "ar" | "en"; _student_answer?: string };
  daily_ministerial_solved_count: Record<string, never>;
};
type ProgressRpc = <Name extends keyof ProgressArgs>(name: Name, args: ProgressArgs[Name]) =>
  PromiseLike<{ data: unknown; error: unknown }>;
const rpc: ProgressRpc = (name, args) => (supabase.rpc as unknown as ProgressRpc).call(supabase, name, args);

/** The receipt and mistake (if needed) are saved together on the server. */
export async function saveMinisterialSolved(input: MinisterialAssessment) {
  if (!input.question.trim() || !input.modelAnswer.trim()) return false;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    const { data, error } = await rpc("record_ministerial_solved", {
      _subject: input.subject, _chapter: String(input.chapter),
      _question_key: questionKey(input.identityQuestion ?? input.question), _good: input.good,
      _question: input.question.trim().slice(0,4000), _model_answer: input.modelAnswer.slice(0,20000),
      _language: input.language, _student_answer: input.studentAnswer?.trim().slice(0,4000),
    });
    if (error || data !== true) return false;
    window.dispatchEvent(new Event("app:progress-updated"));
    return true;
  } catch { return false; }
}

export async function loadDailyMinisterialSolvedCount(): Promise<DailyMinisterialCounts | null> {
  try {
    const { data, error } = await rpc("daily_ministerial_solved_count", {});
    if (error || !data || typeof data !== "object") return null;
    const { total, good, needs_review } = data as DailyMinisterialCounts;
    if (![total, good, needs_review].every(n => typeof n === "number" && Number.isSafeInteger(n) && n >= 0)
        || total !== good + needs_review) return null;
    return { total, good, needs_review };
  } catch { return null; }
}
