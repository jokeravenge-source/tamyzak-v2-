export const malazamSections = {
  malazam: { title: "الملازم", query: null, uploadLabel: "ملزمة" },
  marked_book: { title: "الكتب المؤشّرة بتميّزك", query: "marked-books", uploadLabel: "كتاب مؤشّر" },
  curriculum_book: { title: "كتب المنهج", query: "curriculum-books", uploadLabel: "كتاب منهج" },
} as const;

export type MalazamSection = keyof typeof malazamSections;

export function parseMalazamSection(search?: string): MalazamSection {
  const query = new URLSearchParams(search).get("section");
  if (query === malazamSections.curriculum_book.query) return "curriculum_book";
  if (query === malazamSections.marked_book.query) return "marked_book";
  return "malazam";
}

export function malazamCatalogPath(subject: string | undefined, section: MalazamSection) {
  const query = malazamSections[section].query;
  return `/malazam/${subject ? `${subject}/` : ""}${query ? `?section=${query}` : ""}`;
}
