import type { McqChapterGroup } from "./mcqChapters";
import type { BankQuestion } from "./gradeBankAnswer";

export type BossDeck = { key: string; title: string; rows: BankQuestion[] };

// Stay inside the same resolved chapter, including literature sections.
export function bossDecks(chapters: McqChapterGroup[], rows: BankQuestion[]): BossDeck[] {
  const bank = new Map(rows.map(row => [row.id, row]));
  return chapters.flatMap(({ key, title, questionIds }) => {
    if (key === "unclassified") return [];
    const seen = new Set<string>();
    const eligible: BankQuestion[] = [];
    for (const id of questionIds) {
      const row = bank.get(id);
      if (!row || !Array.isArray(row.choices) || row.choices.length < 2 ||
          !Number.isInteger(row.answer_index) || row.answer_index < 0 || row.answer_index >= row.choices.length ||
          row.choices.some(c => c == null || !String(c).trim())) continue;
      const text = row.question.trim().replace(/\s+/g, " ");
      if (!text || seen.has(text)) continue;
      seen.add(text);
      eligible.push(row);
    }
    return eligible.length ? [{ key, title, rows: eligible }] : [];
  });
}

export function bossRules(count: number) {
  const size = Math.min(10, count);
  const hearts = size >= 8 ? 3 : size >= 3 ? 2 : 1;
  return { size, hearts, target: size - hearts + 1 };
}

export function drawBossRound(deck: BossDeck) {
  const pool = [...deck.rows];
  const { size } = bossRules(pool.length);
  for (let i = 0; i < size; i++) {
    const pick = i + Math.floor(Math.random() * (pool.length - i));
    [pool[i], pool[pick]] = [pool[pick], pool[i]];
  }
  return pool.slice(0, size);
}
