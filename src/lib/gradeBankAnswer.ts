import { notifyCharacterAnswer } from "@/hooks/useCharacterPractice";
import { supabase } from "@/integrations/supabase/client";
import { recordMistake } from "./mistakes";
import { awardPoints, showAward } from "./points";
import { recordTopicPractice } from "./topicMastery";
import { resolveMcqChapter } from "./mcqChapters";

export type BankQuestion = {
  id: string;
  subject: string;
  chapter: number;
  chapter_title: string | null;
  question: string;
  choices: unknown;
  answer_index: number;
  explanation: string | null;
  tags?: string[];
  section?: string | null;
  source?: string | null;
};

export type BankGrade = { correct: boolean; answer_index: number; explanation: string | null; points: number };

// Practice and the chapter boss use the same receipt and question ID. Only the
// bank RPC (or the existing built-in award path) can grant points.
export async function gradeBankAnswer(row: BankQuestion, choice: number, lang: "ar" | "en", userId?: string | null): Promise<BankGrade> {
  let receipt: BankGrade | null = null;
  try {
    const { data, error } = await supabase.rpc("answer_mcq_bank", {
      _question_id: row.id, _choice_index: choice,
    });
    if (!error && data && typeof data === "object" && "correct" in data && typeof data.correct === "boolean"
        && "answer_index" in data && Number.isInteger(data.answer_index)) receipt = data as BankGrade;
  } catch { /* The loaded answer key still allows practice offline. */ }

  const correct = receipt?.correct ?? choice === row.answer_index;
  const answer_index = receipt?.answer_index ?? row.answer_index;
  const explanation = receipt?.explanation ?? row.explanation;
  let points = receipt?.points ?? 0;
  const chapter = resolveMcqChapter(row)?.n;
  notifyCharacterAnswer(correct);
  void recordTopicPractice({
    subject: row.subject, chapter: chapter ?? row.chapter, question: row.question,
    context: (row.tags ?? []).join(" "), source: "mcq_bank", correct,
  });
  if (!correct) {
    const choices = Array.isArray(row.choices) ? row.choices.map(String) : [];
    void recordMistake({
      source: "mcq_bank", refId: row.id, question: row.question, subject: row.subject,
      chapter: chapter?.toString() ?? null, language: lang, choices,
      correctAnswer: choices[answer_index], userAnswer: choices[choice], explanation,
    });
    if (receipt && navigator.vibrate) navigator.vibrate([40, 60, 40]);
  } else if (receipt) {
    if (points > 0) showAward("mcq", points, { userId });
  } else if (row.id.startsWith("builtin-")) {
    const refId = `mcq-bank:${row.id.replace(/-(?:en|ar)-/g, "-")}`;
    try { points = await awardPoints("mcq", refId); } catch { /* No confirmed award. */ }
  }
  return { correct, answer_index, explanation, points };
}
