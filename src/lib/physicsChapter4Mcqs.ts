import arabicQuestions from "@/data/physicsChapter4ArabicMcqs.json";
import englishQuestions from "@/data/physicsChapter4EnglishMcqs.json";

// The published rows keep the same UUIDs so attempts also work after rollout.
export function getBuiltInPhysicsCh4(language: "ar" | "en") {
  const questions = language === "ar" ? arabicQuestions : englishQuestions;
  const chapterTitle = language === "ar" ? "الموجات الكهرومغناطيسية" : "Electromagnetic Waves";
  return questions.map((row) => ({
    id: row.id,
    section: row.section,
    question: row.question,
    choices: row.choices,
    answer_index: row.answer_index,
    subject: "physics",
    chapter: 4,
    chapter_title: chapterTitle,
    explanation: "explanation" in row ? row.explanation : null,
    ...("tags" in row ? { tags: row.tags } : {}),
  }));
}
