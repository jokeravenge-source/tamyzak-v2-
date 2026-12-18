import type { SupabaseClient } from "@supabase/supabase-js";
import { missionsData, missionsOrder } from "@/data/missions";
import type { BankSubject } from "@/data/subjectChapters";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { validateMalzamaPdf } from "./malazamPdf";

export type QuestionBankSubject = BankSubject | "general";
export const questionBankSubjects: { code: QuestionBankSubject; ar: string; en: string }[] = [
  ...missionsOrder.map(code => ({ code: code as BankSubject, ar: missionsData[code].ar, en: missionsData[code].en })),
  { code: "general", ar: "عام", en: "General" },
];
export const questionBankTitle = { ar: "بنك الأسئلة", en: "Question Bank" };
export const questionBankSubtitle = { ar: "ملفات PDF للأسئلة والأجوبة", en: "Separate question and answer PDFs" };
export const questionBankQueryKey = ["question-bank-pdfs"] as const;

export const getQuestionBankChapters = (subject: QuestionBankSubject) => missionsData[subject]?.chapters ?? [];
export const generalQuestionBankLabel = { ar: "عام للمادة", en: "General for this subject" };

export function parseQuestionBankChapter(subject: QuestionBankSubject, value: FormDataEntryValue | null) {
  if (subject === "general" || value === "general") return null;
  return getQuestionBankChapters(subject).find(chapter => chapter.key === value)?.key;
}

export type QuestionBankPdf = "questions" | "answers";
export type QuestionBankSet = {
  id: string;
  title: string;
  subject: QuestionBankSubject;
  chapter_key: string | null;
  is_published: boolean;
};

type QuestionBankDatabase = {
  public: Omit<Database["public"], "Tables"> & {
    Tables: Database["public"]["Tables"] & {
      question_bank_pdfs: {
        Row: QuestionBankSet & { created_at: string };
        Insert: QuestionBankSet;
        Update: Partial<Pick<QuestionBankSet, "is_published" | "chapter_key">>;
        Relationships: [];
      };
    };
  };
};

const bankClient = supabase as unknown as SupabaseClient<QuestionBankDatabase>;
const bucket = () => bankClient.storage.from("question-bank-pdfs");
const sets = () => bankClient.from("question_bank_pdfs");
const fields = "id, title, subject, chapter_key, is_published";
const pdfPath = (id: string, kind: QuestionBankPdf) => `${id}/${kind}.pdf`;

export async function listQuestionBankSets(publishedOnly: boolean) {
  const query = sets().select(fields).order("created_at", { ascending: false });
  const { data, error } = await (publishedOnly ? query.eq("is_published", true) : query);
  if (error) throw error;
  return data;
}

export async function getQuestionBankPdfUrl(id: string, kind: QuestionBankPdf) {
  const { data, error } = await bucket().createSignedUrl(pdfPath(id, kind), 300);
  if (error) throw error;
  return data.signedUrl;
}

export class QuestionBankFileError extends Error {
  constructor(readonly kind: QuestionBankPdf, readonly reason: "size" | "format") {
    super(`${kind}: ${reason}`);
  }
}

async function validatePdf(file: File, kind: QuestionBankPdf) {
  if (file.size > 50 * 1024 * 1024) throw new QuestionBankFileError(kind, "size");
  try {
    return await validateMalzamaPdf(file);
  } catch {
    throw new QuestionBankFileError(kind, "format");
  }
}

export async function addQuestionBankSet(pack: QuestionBankSet, files: Record<QuestionBankPdf, File>) {
  const [questions, answers] = await Promise.all([validatePdf(files.questions, "questions"), validatePdf(files.answers, "answers")]);
  // Retrying the form after a lost response must not create a second set.
  const current = await sets().select("id").eq("id", pack.id).maybeSingle();
  if (current.error) throw current.error;
  if (current.data) return;

  const kinds = ["questions", "answers"] as const;
  const uploadFiles = { questions, answers };
  const paths = kinds.map(kind => pdfPath(pack.id, kind));
  try {
    // A previous attempt may have lost its network connection while uploading.
    const cleanup = await bucket().remove(paths);
    if (cleanup.error) throw cleanup.error;
    for (const kind of kinds) {
      const { error } = await bucket().upload(pdfPath(pack.id, kind), uploadFiles[kind], {
        contentType: "application/pdf", upsert: false,
      });
      if (error) throw error;
    }
    const { error } = await sets().insert(pack);
    if (error) throw error;
  } catch (error) {
    // The delete policy protects a complete set even if its insert response was lost.
    await bucket().remove(paths).catch(() => undefined);
    throw error;
  }
}

export async function setQuestionBankPublished(id: string, isPublished: boolean) {
  const { error } = await sets().update({ is_published: isPublished }).eq("id", id).select("id").single();
  if (error) throw error;
}

export async function setQuestionBankChapter(id: string, chapterKey: string | null) {
  const { error } = await sets().update({ chapter_key: chapterKey }).eq("id", id).select("id").single();
  if (error) throw error;
}
