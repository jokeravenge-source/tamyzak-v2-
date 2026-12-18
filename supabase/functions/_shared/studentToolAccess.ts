// Availability shared by the student interface and the assistant's tool catalog.
const PREMIUM_TOOLS = new Set([
  "mcq", "essay", "videoNotes", "podcastTutor", "mindmap", "textToVideo",
  "subjectTutor", "physicsProblemSolver", "problemGenerator", "examGenerator",
  "physicsLaws", "organicEquations", "islamicSurahs",
  "hadithChecker", "poemsChecker", "englishEssays", "englishIsqat",
  "englishVerbForms",
]);

export const FREE_DAY_ENDS_AT = Date.parse("2026-10-31T21:00:00Z");

export function isPremiumTool(menu: string | null, now = Date.now()): boolean {
  return menu !== null && now >= FREE_DAY_ENDS_AT && PREMIUM_TOOLS.has(menu);
}

export function isStudentToolVisible(menu: string | null, isPremium = false, winterPhysicsLaws = false, hasReadingTrial = false): boolean {
  if (menu === "englishReadingPractice") return isPremium || hasReadingTrial;
  return menu !== "premium" && (!isPremiumTool(menu) || isPremium || (menu === "physicsLaws" && winterPhysicsLaws));
}
