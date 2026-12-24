import { supabase } from "@/integrations/supabase/client";
import { missionsData } from "@/data/missions";
import { curriculumForTitle, courseSubjects, isCourseChapterOpen, thirdChapters } from "./courseSchedule";
import type { CourseCompletion, CourseItem } from "./courseProgress";

export const courseProgressQueryKey = (userId?: string | null) => ["tamayzak-course-progress", userId] as const;
type PackCompletion = { pack_id: string; subject: string; completed_at: string };
export function matchCourseChapter(subject: string, value: string, allPublished = false) {
  const normalize = (s: string) => s.toLowerCase().replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))).trim();
  const raw = normalize(value);
  const chapters = missionsData[subject]?.chapters ?? [];
  const open = allPublished ? chapters.map(entry => entry.key) : thirdChapters[subject] ?? [];
  if (allPublished) {
    // Explicit labels in the legacy exam catalog; no guessing of chapter for unknown titles.
    const legacy: Record<string, Record<string, string>> = {
      biology: { "genetics": "bio-5", "الوراثة": "bio-5" },
      chemistry: { "organic chemistry": "chem-7", "الكيمياء العضوية": "chem-7" },
      math: { "space engineering": "math-6", "الهندسة": "math-6" },
      physics: { "الفصل السابع": "phys-7", "الفصل الثامن": "phys-8" },
    };
    const mapped = legacy[subject]?.[raw];
    if (mapped && open.includes(mapped)) return mapped;
    const exact = chapters.find(entry => [entry.key, entry.en, entry.ar,
      entry.en.replace(/^Chapter \d+:\s*/i, ""), entry.ar.replace(/^الفصل \d+:\s*/, "")].some(label => normalize(label) === raw));
    if (exact) return exact.key;
    const numeric = raw.match(/^(?:ch(?:apter)?|unit|الفصل|الوحدة)\s*(\d+)(?:\D.*)?$/i);
    if (numeric) {
      const matches = chapters.filter(entry => entry.key.endsWith("-" + Number(numeric[1])));
      if (matches.length === 1) return matches[0].key;
    }
    return undefined;
  }
  return open.find(key => {
    const chapter = missionsData[subject]?.chapters.find(entry => entry.key === key);
    const number = Number(key.match(/-(\d+)$/)?.[1] ?? 3);
    if (raw === key || chapter && [chapter.en, chapter.ar].some(name => raw.includes(normalize(name)))) return true;
    // A generic Chapter 3 belongs to the first chapter choice; explicit English grammar/reading keys stay distinct.
    if (key !== open[0]) return false;
    return raw === String(number) || new RegExp(`^(?:chapter|unit|الفصل|الوحدة) *${number}(?:\\D|$)`, "i").test(raw)
      || (number === 3 ? /^(?:الفصل الثالث|الوحدة الثالثة)/.test(raw) : /^(?:الفصل الأول|الوحدة الأولى)/.test(raw));
  });
}
export async function fetchCourseProgress(userId: string, allPublished = false) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || user?.id !== userId) throw authError ?? new Error("Sign-in required");
  const [packs, exams, graded, pdf] = await Promise.all([
    supabase.from("question_bank_pdfs").select("id,title,subject,chapter_key,created_at").eq("is_published", true),
    supabase.from("course_exams").select("id,title,course_id,chapter,created_at"),
    supabase.from("course_exam_completions").select("exam_id,course_id,completed_at").eq("user_id", userId),
    (supabase as any).from("course_pack_completions").select("pack_id,subject,completed_at").eq("user_id", userId),
  ]);
  for (const response of [packs, exams, graded, pdf]) if (response.error) throw response.error;
  const items: CourseItem[] = [];
  for (const pack of packs.data ?? []) {
    if (!pack.chapter_key || (allPublished
      ? !courseSubjects.includes(pack.subject) || !missionsData[pack.subject]?.chapters.some(chapter => chapter.key === pack.chapter_key)
      : !isCourseChapterOpen(pack.subject, pack.chapter_key))) continue;
    items.push({ id: pack.id, source: "pdf", subject: pack.subject, chapter: pack.chapter_key,
      curriculum: curriculumForTitle(pack.title), createdAt: pack.created_at, title: pack.title });
  }
  for (const exam of exams.data ?? []) {
    if (!courseSubjects.includes(exam.course_id)) continue;
    const chapter = matchCourseChapter(exam.course_id, exam.chapter, allPublished);
    if (!chapter) continue;
    items.push({ id: exam.id, source: "graded", subject: exam.course_id, chapter,
      curriculum: curriculumForTitle(exam.title + (/en|english|إنكليزي|انكليزي|عربي/i.test(exam.chapter) ? " " + exam.chapter : "")),
      createdAt: exam.created_at, title: exam.title });
  }
  const completions: CourseCompletion[] = [
    ...(graded.data ?? []).map(row => ({ id: row.exam_id, source: "graded" as const, subject: row.course_id, completedAt: row.completed_at })),
    ...((pdf.data ?? []) as PackCompletion[]).map(row => ({ id: row.pack_id, source: "pdf" as const, subject: row.subject, completedAt: row.completed_at })),
  ];
  return { items, completions };
}

export async function completeCoursePdf(packId: string) {
  const { error } = await (supabase as any).rpc("complete_course_pack", { p_pack_id: packId });
  if (error) throw error;
}

export type CourseExamMode = "scheduled" | "free";
export async function setCourseExamMode(mode: CourseExamMode, curriculum: "ar" | "en" | null = null) {
  const { error } = await (supabase as any).rpc("set_course_exam_mode", { p_mode: mode, p_curriculum: curriculum });
  if (error) throw error;
}
