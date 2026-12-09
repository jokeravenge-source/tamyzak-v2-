import type { ExamSource } from "@/lib/ministerialExamSource";

const firstRoundPapers = {
  2024: "https://i.ibb.co/4g9vTBC8/image.jpg",
  2025: "https://i.ibb.co/5g7jz2s2/image.jpg",
  2026: "https://iraqedu.net/wp-content/uploads/2026/06/photo_2026-06-28_07-41-55.jpg.webp",
} as const;

/** Use only for questions checked against the corresponding Sixth Scientific chemistry paper. */
export function chemFirstRoundSource(year: keyof typeof firstRoundPapers, questionNumber: string): ExamSource {
  return { year, round: "first", questionNumber, paperUrl: firstRoundPapers[year] };
}
