import { useEffect, useMemo, useRef, useState } from "react";
import { useFeatureUsed } from "@/hooks/useFeatureUsed";
import { rememberStudyChapter } from "@/lib/studyCompanion";
import { getQuickStudySelectionForChapter } from "@/lib/quickStudySources";
import { useCharacterPractice } from "@/hooks/useCharacterPractice";
import { useAhmedFlashcardOverrides } from "@/hooks/useAhmedFlashcardOverrides";
import { applyAhmedFlashcardOverrides } from "@/lib/ahmedFlashcardOverrides";
import type { StudyTextBlock } from "@/components/TextStudyContent";
import { supabase } from "@/integrations/supabase/client";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Shuffle, RotateCcw, Bookmark, BookmarkCheck, Star, ExternalLink, Ellipsis } from "lucide-react";
import { Plus, X, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { setRedoRequired, clearRedoAndZombie } from "@/components/ZombieGuard";
import { awardPoints } from "@/lib/points";
import { awardAction } from "@/lib/unlocks";
import PointsHint from "@/components/PointsHint";
import SeoHead from "@/components/SeoHead";
import { flashcards } from "@/data/flashcards";
import { flashcardsCh1Ar } from "@/data/flashcardsCh1Ar";
import { flashcardsCh2Ar } from "@/data/flashcardsCh2Ar";
import { flashcardsCh3Ar } from "@/data/flashcardsCh3Ar";
import { flashcardsCh4Ar } from "@/data/flashcardsCh4Ar";
import { flashcardsCh5Ar } from "@/data/flashcardsCh5Ar";
import { flashcardsCh6Ar } from "@/data/flashcardsCh6Ar";
import { flashcardsCh7Ar } from "@/data/flashcardsCh7Ar";
import { flashcardsCh8Ar } from "@/data/flashcardsCh8Ar";
import { flashcardsBioCh1Ar } from "@/data/flashcardsBioCh1Ar";
import { flashcardsBioCh2Ar } from "@/data/flashcardsBioCh2Ar";
import { flashcardsBioCh5Ar } from "@/data/flashcardsBioCh5Ar";
import { flashcardsBioCh1En } from "@/data/flashcardsBioCh1En";
import { flashcardsBioCh2En } from "@/data/flashcardsBioCh2En";
import { flashcardsBioCh1NadiaEn, nadiaBioCh1TopicRanges } from "@/data/flashcardsBioCh1NadiaEn";
import { flashcardsBioCh1NadiaAr } from "@/data/flashcardsBioCh1NadiaAr";
import { flashcardsBioCh2NadiaEn, nadiaBioCh2TopicRanges } from "@/data/flashcardsBioCh2NadiaEn";
import { flashcardsBioCh2NadiaAr } from "@/data/flashcardsBioCh2NadiaAr";
import { flashcardsBioCh3En } from "@/data/flashcardsBioCh3En";
import { flashcardsBioCh3Ar } from "@/data/flashcardsBioCh3Ar";
import { flashcardsBioCh3NadiaEn, nadiaBioCh3TopicRanges } from "@/data/flashcardsBioCh3NadiaEn";
import { flashcardsBioCh3NadiaAr } from "@/data/flashcardsBioCh3NadiaAr";
import { flashcardsBioCh4NadiaEn, nadiaBioCh4TopicRanges } from "@/data/flashcardsBioCh4NadiaEn";
import { flashcardsBioCh4NadiaAr } from "@/data/flashcardsBioCh4NadiaAr";
import { flashcardsBioCh5En } from "@/data/flashcardsBioCh5En";
import { flashcardsBioCh5NadiaEn, nadiaBioCh5TopicRanges } from "@/data/flashcardsBioCh5NadiaEn";
import { flashcardsBioCh5NadiaAr } from "@/data/flashcardsBioCh5NadiaAr";
import { flashcardsChemCh1En } from "@/data/flashcardsChemCh1En";
import { ahmedNadawiChemCh1Cards, ahmedNadawiChemCh1Topics } from "@/data/flashcardsChemCh1AhmedNadawi";
import { ahmedNadawiChemCh1CardsAr, ahmedNadawiChemCh1TopicsAr } from "@/data/flashcardsChemCh1AhmedNadawiAr";
import { ahmedNadawiChemCh2Cards, ahmedNadawiChemCh2Topics } from "@/data/flashcardsChemCh2AhmedNadawi";
import { ahmedNadawiChemCh2CardsAr } from "@/data/flashcardsChemCh2AhmedNadawiAr";
import { ahmedNadawiChemCh3Cards, ahmedNadawiChemCh3Topics } from "@/data/flashcardsChemCh3AhmedNadawi";
import { ahmedNadawiChemCh3CardsEn, ahmedNadawiChemCh3TopicsEn } from "@/data/flashcardsChemCh3AhmedNadawiEn";
import { ahmedNadawiChemCh4Cards, ahmedNadawiChemCh4Topics } from "@/data/flashcardsChemCh4AhmedNadawi";
import { ahmedNadawiChemCh4CardsAr } from "@/data/flashcardsChemCh4AhmedNadawiAr";
import { ahmedNadawiChemCh5Cards, ahmedNadawiChemCh5Topics } from "@/data/flashcardsChemCh5AhmedNadawi";
import { ahmedNadawiChemCh5CardsAr } from "@/data/flashcardsChemCh5AhmedNadawiAr";
import { ahmedNadawiChemCh6Cards, ahmedNadawiChemCh6Topics } from "@/data/flashcardsChemCh6AhmedNadawi";
import { ahmedNadawiChemCh6CardsAr } from "@/data/flashcardsChemCh6AhmedNadawiAr";
import { ahmedNadawiChemCh7Cards, ahmedNadawiChemCh7Topics } from "@/data/flashcardsChemCh7AhmedNadawi";
import { ahmedNadawiChemCh7CardsAr } from "@/data/flashcardsChemCh7AhmedNadawiAr";
import { ahmedNadawiChemCh8Cards, ahmedNadawiChemCh8Topics } from "@/data/flashcardsChemCh8AhmedNadawi";
import { ahmedNadawiChemCh8CardsAr } from "@/data/flashcardsChemCh8AhmedNadawiAr";
import { flashcardsChemCh2En } from "@/data/flashcardsChemCh2En";
import { flashcardsChemCh3En } from "@/data/flashcardsChemCh3En";
import { flashcardsChemCh3WijdanEn, wijdanChemCh3TopicRanges } from "@/data/flashcardsChemCh3WijdanEn";
import { flashcardsChemCh3WijdanAr } from "@/data/flashcardsChemCh3WijdanAr";
import { flashcardsChemCh4En } from "@/data/flashcardsChemCh4En";
import { flashcardsChemCh5En } from "@/data/flashcardsChemCh5En";
import { flashcardsChemCh6En } from "@/data/flashcardsChemCh6En";
import { flashcardsChemCh1Ar } from "@/data/flashcardsChemCh1Ar";
import { flashcardsChemCh2Ar } from "@/data/flashcardsChemCh2Ar";
import { flashcardsChemCh3Ar } from "@/data/flashcardsChemCh3Ar";
import { flashcardsChemCh4Ar } from "@/data/flashcardsChemCh4Ar";
import { flashcardsChemCh5Ar } from "@/data/flashcardsChemCh5Ar";
import { flashcardsChemCh6Ar } from "@/data/flashcardsChemCh6Ar";
import { flashcardsArabicTaajjubAr } from "@/data/flashcardsArabicTaajjubAr";
import { flashcardsArabicTawkeedAr } from "@/data/flashcardsArabicTawkeedAr";
import { flashcardsArabicTaqdimAr } from "@/data/flashcardsArabicTaqdimAr";
import { flashcardsArabicNidaAr } from "@/data/flashcardsArabicNidaAr";
import { flashcardsArabicIstifhamAr } from "@/data/flashcardsArabicIstifhamAr";
import { flashcardsIslamicMeaningsAr } from "@/data/flashcardsIslamicMeaningsAr";
import { flashcardsEngGrammar1 } from "@/data/flashcardsEngGrammar1";
import { flashcardsEngGrammar1Nadawi2027 } from "@/data/flashcardsEngGrammar1Nadawi2027";
import { flashcardsEngGrammar2 } from "@/data/flashcardsEngGrammar2";
import { flashcardsEngGrammar2Nadawi2027 } from "@/data/flashcardsEngGrammar2Nadawi2027";
import { flashcardsEngGrammar3 } from "@/data/flashcardsEngGrammar3";
import { flashcardsEngGrammar4 } from "@/data/flashcardsEngGrammar4";
import { flashcardsEngGrammar5 } from "@/data/flashcardsEngGrammar5";
import { flashcardsEngGrammar6 } from "@/data/flashcardsEngGrammar6";
import { flashcardsEngGrammar7 } from "@/data/flashcardsEngGrammar7";
import { flashcardsEngGrammar8 } from "@/data/flashcardsEngGrammar8";
import { flashcardsEngParagraphs } from "@/data/flashcardsEngParagraphs";
import { getEnglishLiteratureDeck } from "@/data/englishLiteratureFlashcards";
import { getFrenchFlashcardDeck } from "@/data/frenchFlashcardDecks";
import {
  applyFrenchFlashcardOverrides,
  type FrenchFlashcardOverride,
} from "@/lib/frenchFlashcardOverrides";
import { flashcardsMathCh1Ar } from "@/data/flashcardsMathCh1Ar";
import { flashcardsMathCh2Ar } from "@/data/flashcardsMathCh2Ar";
import { flashcardsCh1 } from "@/data/flashcardsCh1";
import { flashcardsCh2 } from "@/data/flashcardsCh2";
import { flashcardsCh4 } from "@/data/flashcardsCh4";
import { flashcardsCh5 } from "@/data/flashcardsCh5";
import { flashcardsCh6 } from "@/data/flashcardsCh6";
import { flashcardsCh7 } from "@/data/flashcardsCh7";
import { flashcardsCh8 } from "@/data/flashcardsCh8";
import { DAILY_FLASHCARD_TARGET_KEY, dailyRotate, todayKey, type WeeklyLearningProfile } from "@/lib/weeklyLearning";
import { Flashcard } from "@/components/Flashcard";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AppLanguage } from "@/components/LanguageGate";
import type { AppSubject } from "@/pages/Subjects";
import { groupFlashcardsByTopic } from "@/lib/flashcardTopics";
import { recordTopicPractice } from "@/lib/topicMastery";
import { recordMistake } from "@/lib/mistakes";
import { explicitTopics, type TopicGroup } from "@/lib/flashcardTopics";
import { buildPresetGroups } from "@/lib/flashcardTopicPresets";
import { englishGrammarTopicRanges } from "@/data/englishGrammarTopicRanges";
import { useTodos } from "@/lib/todoTopicProgress";
import {
  cardKey as srsCardKey,
  defaultState,
  loadDeckStates,
  previewInterval,
  rateCard,
  type SrsRating,
  type SrsState,
} from "@/lib/srs";
import {
  BIOLOGY_FLASHCARD_TEACHER_STORAGE_KEY,
  CHEMISTRY_FLASHCARD_TEACHER_STORAGE_KEY,
  PREVIOUS_SUBJECT_STORAGE_KEY,
} from "@/pages/Subjects";
import CrossfadeSubjectTheme from "@/components/CrossfadeSubjectTheme";


const decks: Record<string, { title: string; eyebrow: string; cards: typeof flashcards }> = {
  "1": { title: "Flashcards", eyebrow: "Ch 01 · Capacitors", cards: flashcardsCh1 },
  "2": { title: "Flashcards", eyebrow: "Ch 02 · Electromagnetic Induction", cards: flashcardsCh2 },
  "3": { title: "Flashcards", eyebrow: "Ch 03 · Alternating Current", cards: flashcards },
  "4": { title: "Flashcards", eyebrow: "Ch 04 · Electromagnetic Waves", cards: flashcardsCh4 },
  "5": { title: "Flashcards", eyebrow: "Ch 05 · Physical Optics", cards: flashcardsCh5 },
  "6": { title: "Flashcards", eyebrow: "Ch 06 · Modern Physics", cards: flashcardsCh6 },
  "7": { title: "Flashcards", eyebrow: "Ch 07 · Solid State Electronics", cards: flashcardsCh7 },
  "8": { title: "Flashcards", eyebrow: "Ch 08 · Atomic Spectra and Laser", cards: flashcardsCh8 },
};

const SUBJECT_LABEL: Record<string, Record<string, string>> = {
  ar: { physics: "الفيزياء", chemistry: "الكيمياء", biology: "الأحياء", english: "الإنجليزية", french: "الفرنسية", arabic: "العربية", islamic: "التربية الإسلامية", math: "الرياضيات", revision: "المراجعة" },
  en: { physics: "Physics", chemistry: "Chemistry", biology: "Biology", english: "English", french: "French", arabic: "Arabic", islamic: "Islamic", math: "Mathematics", revision: "Revision" },
};

const copy = {
  en: { chapters: "Chapters", of: "of", shuffle: "Shuffle", reset: "Reset" },
  ar: { chapters: "الفصول", of: "من", shuffle: "خلط", reset: "إعادة" },
};

const Index = ({ language, subject, userId }: { language: AppLanguage; subject: AppSubject; userId?: string | null }) => {
  useFeatureUsed("flashcards");
  const { chapter = "3" } = useParams();
  const baseDeck = decks[chapter] ?? decks["3"];
  const biologyFlashcardTeacher = typeof window !== "undefined"
    ? sessionStorage.getItem(BIOLOGY_FLASHCARD_TEACHER_STORAGE_KEY)
    : null;
  const isNadiaBiologyDeck = subject === "biology"
    && (chapter === "1" || chapter === "2" || chapter === "3" || chapter === "4" || chapter === "5")
    && biologyFlashcardTeacher === "nadia-al-nuaimi";
  const chemistryFlashcardTeacher = typeof window !== "undefined"
    ? sessionStorage.getItem(CHEMISTRY_FLASHCARD_TEACHER_STORAGE_KEY)
    : null;
  const isAhmedNadawiDeck = subject === "chemistry" && chemistryFlashcardTeacher === "ahmed-al-nadawi";
  const ahmedOverrides = useAhmedFlashcardOverrides();
  const isWijdanChemistryDeck = subject === "chemistry"
    && chapter === "3"
    && chemistryFlashcardTeacher === "wijdan";
  const [extraRows, setExtraRows] = useState<{ id: string; q: string; a: string }[]>([]);
  const extraCards = useMemo(() => extraRows.map((r) => ({ q: r.q, a: r.a })), [extraRows]);
  const [frenchOverrides, setFrenchOverrides] = useState<FrenchFlashcardOverride[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const SAVED_KEY = "saved_flashcards_v1";
  type SavedCard = { q: string; a: string; subject: string; chapter: string };
  const [saved, setSaved] = useState<SavedCard[]>(() => {
    try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); } catch { return []; }
  });
  const [savedView, setSavedView] = useState(false);
  const persistSaved = (next: SavedCard[]) => {
    setSaved(next);
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  };
  useEffect(() => {
    let active = true;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
      if (active) setIsAdmin(!!data);
    })();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (subject === "arabic" && (chapter === "1" || chapter === "7")) {
      setExtraRows([]);
      return;
    }
    let active = true;
    supabase
      .from("custom_flashcards")
      .select("id, question, answer")
      .eq("subject", subject)
      .eq("chapter", String(chapter))
      .eq("language", language)
      .eq("approved", true)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (!active) return;
        setExtraRows((data ?? []).map((r) => ({ id: r.id, q: r.question, a: r.answer })));
      });
    return () => { active = false; };
  }, [subject, chapter, language]);

  useEffect(() => {
    if (subject !== "french") {
      setFrenchOverrides([]);
      return;
    }
    let active = true;
    supabase
      .from("french_flashcard_overrides")
      .select("*")
      .eq("chapter", Number(chapter))
      .order("card_index", { ascending: true })
      .then(({ data }) => {
        if (active) setFrenchOverrides((data ?? []) as FrenchFlashcardOverride[]);
      });
    return () => { active = false; };
  }, [subject, chapter]);

  const loading = isAhmedNadawiDeck && ahmedOverrides.isPending;
  const useRemote = false;

  const deck = useMemo(
    () => {
      // Ahmed Al-Nadawi: dedicated source-matched decks in both languages.
      if (isAhmedNadawiDeck) {
        const sourceCards = chapter === "1" ? (language === "ar" ? ahmedNadawiChemCh1CardsAr : ahmedNadawiChemCh1Cards)
            : chapter === "2" ? (language === "ar" ? ahmedNadawiChemCh2CardsAr : ahmedNadawiChemCh2Cards)
            : chapter === "3" ? (language === "ar" ? ahmedNadawiChemCh3Cards : ahmedNadawiChemCh3CardsEn)
            : chapter === "4" ? (language === "ar" ? ahmedNadawiChemCh4CardsAr : ahmedNadawiChemCh4Cards)
            : chapter === "5" ? (language === "ar" ? ahmedNadawiChemCh5CardsAr : ahmedNadawiChemCh5Cards)
            : chapter === "6" ? (language === "ar" ? ahmedNadawiChemCh6CardsAr : ahmedNadawiChemCh6Cards)
            : chapter === "7" ? (language === "ar" ? ahmedNadawiChemCh7CardsAr : ahmedNadawiChemCh7Cards)
            : chapter === "8" ? (language === "ar" ? ahmedNadawiChemCh8CardsAr : ahmedNadawiChemCh8Cards) : [];
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar" ? `الكيمياء · الفصل ${chapter} · أحمد النداوي` : `Chemistry · Chapter ${chapter} · Ahmed Al-Nadawi`,
          cards: applyAhmedFlashcardOverrides(sourceCards as readonly { id?: string; q: string; a: string; topic?: string; answerBlocks?: StudyTextBlock[] }[], Number(chapter), language, ahmedOverrides.data ?? []),
        };
      }
      if (subject === "biology" && chapter === "1") {
        if (isNadiaBiologyDeck) {
          return {
            title: "بطاقات تعليمية",
            eyebrow: language === "ar"
              ? "الأحياء · الفصل الأول · الخلية والانقسام · نادية النعيمي"
              : "Biology · Chapter 1 · The Cell & Cell Division · Nadia Al-Nuaimi",
            cards: language === "ar" ? flashcardsBioCh1NadiaAr : flashcardsBioCh1NadiaEn,
          };
        }
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar" ? "الأحياء · الخلية · الأستاذ محمد العنزي" : "Biology · The Cell · Teacher: Mohammed Al-Anzi",
          cards: language === "ar" ? flashcardsBioCh1Ar : flashcardsBioCh1En,
        };
      }
      if (subject === "biology" && chapter === "2") {
        if (isNadiaBiologyDeck) {
          return {
            title: "بطاقات تعليمية",
            eyebrow: language === "ar"
              ? "الأحياء · الفصل الثاني · الأنسجة · نادية النعيمي"
              : "Biology · Chapter 2 · Tissues · Nadia Al-Nuaimi",
            cards: language === "ar" ? flashcardsBioCh2NadiaAr : flashcardsBioCh2NadiaEn,
          };
        }
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar" ? "الأحياء · الأنسجة · الأستاذ محمد العنزي" : "Biology · Tissues · Teacher: Mohammed Al-Anzi",
          cards: language === "ar" ? flashcardsBioCh2Ar : flashcardsBioCh2En,
        };
      }
      if (subject === "biology" && chapter === "3") {
        if (isNadiaBiologyDeck) {
          return {
            title: "بطاقات تعليمية",
            eyebrow: language === "ar"
              ? "الأحياء · الفصل الثالث · التكاثر · نادية النعيمي"
              : "Biology · Chapter 3 · Reproduction · Nadia Al-Nuaimi",
            cards: language === "ar" ? flashcardsBioCh3NadiaAr : flashcardsBioCh3NadiaEn,
          };
        }
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar" ? "الأحياء · التكاثر · الأستاذ محمد العنزي" : "Biology · Reproduction · Teacher: Mohammed Al-Anzi",
          cards: language === "ar" ? flashcardsBioCh3Ar : flashcardsBioCh3En,
        };
      }
      if (subject === "biology" && chapter === "4" && isNadiaBiologyDeck) {
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar"
            ? "الأحياء · الفصل الرابع · التطور الجنيني · نادية النعيمي"
            : "Biology · Chapter 4 · Embryonic Development · Nadia Al-Nuaimi",
          cards: language === "ar" ? flashcardsBioCh4NadiaAr : flashcardsBioCh4NadiaEn,
        };
      }
      if (subject === "biology" && chapter === "5") {
        if (isNadiaBiologyDeck) {
          return {
            title: "بطاقات تعليمية",
            eyebrow: language === "ar"
              ? "الأحياء · الفصل الخامس · الوراثة · نادية النعيمي"
              : "Biology · Chapter 5 · Genetics · Nadia Al-Nuaimi",
            cards: language === "ar" ? flashcardsBioCh5NadiaAr : flashcardsBioCh5NadiaEn,
          };
        }
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar" ? "الأحياء · الوراثة · الأستاذ محمد العنزي" : "Biology · Genetics · Teacher: Mohammed Al-Anzi",
          cards: language === "ar" ? flashcardsBioCh5Ar : flashcardsBioCh5En,
        };
      }

      if (subject === "chemistry") {
        if (isWijdanChemistryDeck) {
          return {
            title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
            eyebrow: language === "ar"
              ? "الكيمياء · الفصل الثالث · الاتزان الأيوني · ست وجدان"
              : "Chemistry · Chapter 3 · Ionic Equilibrium · Miss Wijdan",
            cards: language === "ar" ? flashcardsChemCh3WijdanAr : flashcardsChemCh3WijdanEn,
          };
        }
        const chemEn: Record<string, typeof flashcards> = {
          "1": flashcardsChemCh1En, "2": flashcardsChemCh2En, "3": flashcardsChemCh3En,
          "4": flashcardsChemCh4En, "5": flashcardsChemCh5En, "6": flashcardsChemCh6En,
        };
        const chemAr: Record<string, typeof flashcards> = {
          "1": flashcardsChemCh1Ar, "2": flashcardsChemCh2Ar, "3": flashcardsChemCh3Ar,
          "4": flashcardsChemCh4Ar, "5": flashcardsChemCh5Ar, "6": flashcardsChemCh6Ar,
        };
        const cards = (language === "ar" ? chemAr : chemEn)[chapter];
        if (cards) {
          return {
            title: "بطاقات تعليمية",
            eyebrow: language === "ar"
              ? `الكيمياء · الفصل ${chapter} · الأستاذ احمد النداوي`
              : `Chemistry · Chapter ${chapter} · Teacher: Ahmed Al-Nadawi`,
            cards,
          };
        }
      }

      if (subject === "arabic" && chapter === "1") {
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar" ? "العربية · الأدب" : "Arabic · Literature",
          cards: [],
        };
      }

      if (subject === "arabic" && chapter === "2") {
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar" ? "العربية · التعجب" : "Arabic · Exclamation",
          cards: flashcardsArabicTaajjubAr,
        };
      }

      if (subject === "arabic" && chapter === "3") {
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar" ? "العربية · التوكيد" : "Arabic · Tawkeed",
          cards: flashcardsArabicTawkeedAr,
        };
      }

      if (subject === "arabic" && chapter === "4") {
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar" ? "العربية · التقديم والتاخير" : "Arabic · Taqdim wa Ta'kheer",
          cards: flashcardsArabicTaqdimAr,
        };
      }

      if (subject === "arabic" && chapter === "5") {
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar" ? "العربية · النداء" : "Arabic · Nida",
          cards: flashcardsArabicNidaAr,
        };
      }

      if (subject === "arabic" && chapter === "6") {
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar" ? "العربية · الاستفهام" : "Arabic · Istifham",
          cards: flashcardsArabicIstifhamAr,
        };
      }

      if (subject === "arabic" && chapter === "7") {
        return {
          title: "بطاقات تعليمية",
          eyebrow: language === "ar"
            ? "العربية · الأدب · سنوات · معاني · تراث أدبي"
            : "Arabic · Literature · Years · Meanings · Heritage",
          cards: [],
        };
      }

      if (subject === "islamic" && chapter === "1") {
        return {
          title: "بطاقات تعليمية",
          eyebrow: "التربية الإسلامية · المعاني",
          cards: flashcardsIslamicMeaningsAr,
        };
      }

      const engCat = typeof window !== "undefined" ? localStorage.getItem("app_english_category_v1") : null;

      if (subject === "english" && engCat === "literature") {
        const literatureDeck = getEnglishLiteratureDeck(chapter);
        if (literatureDeck) {
          return {
            title: language === "ar" ? "بطاقات الأدب الإنكليزي" : "English Literature Flashcards",
            eyebrow: language === "ar"
              ? `الإنجليزية · الأدب · ${literatureDeck.titleAr}`
              : `English · Literature · ${literatureDeck.title}`,
            cards: [...literatureDeck.cards],
          };
        }
      }

      if (subject === "english" && engCat === "paragraphs" && chapter === "1") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar" ? "الإنجليزية · قطع الكتاب" : "English · Textbook Passages",
          cards: flashcardsEngParagraphs,
        };
      }

      if (subject === "english" && chapter === "1") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar"
            ? "الإنجليزية · القواعد · الوحدة 1 · محمد النداوي"
            : "English · Grammar · Unit 1 · Mohammed Al-Nadawi",
          cards: [...flashcardsEngGrammar1, ...flashcardsEngGrammar1Nadawi2027],
        };
      }

      if (subject === "english" && engCat === "grammar" && chapter === "2") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar"
            ? "الإنجليزية · القواعد · الوحدة 2 · محمد النداوي"
            : "English · Grammar · Unit 2 · Mohammed Al-Nadawi",
          cards: [...flashcardsEngGrammar2, ...flashcardsEngGrammar2Nadawi2027],
        };
      }

      if (subject === "english" && engCat === "grammar" && chapter === "3") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar" ? "الإنجليزية · القواعد · الوحدة 3" : "English · Grammar · Unit 3",
          cards: flashcardsEngGrammar3,
        };
      }

      if (subject === "english" && engCat === "grammar" && chapter === "4") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar"
            ? "الإنجليزية · القواعد · الوحدة 4 · محمد النداوي"
            : "English · Grammar · Unit 4 · Mohammed Al-Nadawi",
          cards: flashcardsEngGrammar4,
        };
      }

      if (subject === "english" && engCat === "grammar" && chapter === "5") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar"
            ? "الإنجليزية · القواعد · الوحدة 5 · محمد النداوي"
            : "English · Grammar · Unit 5 · Mohammed Al-Nadawi",
          cards: flashcardsEngGrammar5,
        };
      }

      if (subject === "english" && engCat === "grammar" && chapter === "6") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar"
            ? "الإنجليزية · القواعد · الوحدة 6 · محمد النداوي"
            : "English · Grammar · Unit 6 · Mohammed Al-Nadawi",
          cards: flashcardsEngGrammar6,
        };
      }

      if (subject === "english" && engCat === "grammar" && chapter === "7") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar"
            ? "الإنجليزية · القواعد · الوحدة 7 · محمد النداوي"
            : "English · Grammar · Unit 7 · Mohammed Al-Nadawi",
          cards: flashcardsEngGrammar7,
        };
      }

      if (subject === "english" && engCat === "grammar" && chapter === "8") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar"
            ? "الإنجليزية · القواعد · الوحدة 8 · محمد النداوي"
            : "English · Grammar · Unit 8 · Mohammed Al-Nadawi",
          cards: flashcardsEngGrammar8,
        };
      }

      if (subject === "french") {
        const d = getFrenchFlashcardDeck(chapter);
        if (d) {
          return {
            title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
            eyebrow: language === "ar"
              ? `الفرنسية · ${d.titleAr} · الأستاذ محمد علي الكناني`
              : `French · ${d.titleEn} · Teacher: Mohammed Ali Al-Kinani`,
            cards: applyFrenchFlashcardOverrides(d.cards, d.chapter, frenchOverrides),
          };
        }
      }

      if (subject === "math" && chapter === "2") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow: language === "ar" ? "الرياضيات · الفصل الثاني · القطوع المخروطية" : "Mathematics · Chapter 2 · Conic Sections",
          cards: flashcardsMathCh2Ar,
        };
      }

      if (subject === "math" && chapter === "1") {
        return {
          title: language === "ar" ? "بطاقات تعليمية" : "Flashcards",
          eyebrow:
            language === "ar"
              ? "الرياضيات · الفصل الأول · الأعداد المركبة · الأستاذ احمد فتحي النداوي"
              : "Mathematics · Chapter 1 · Complex Numbers · Teacher: Ahmed Fathi Al-Nadawi",
          cards: flashcardsMathCh1Ar,
        };
      }

      if (language === "ar" && chapter === "1") {
        return { ...baseDeck, title: "بطاقات تعليمية", eyebrow: "الفصل 01 · المتسعات", cards: flashcardsCh1Ar };
      }

      if (language === "ar" && chapter === "2") {
        return { ...baseDeck, title: "بطاقات تعليمية", eyebrow: "الفصل 02 · الحث الكهرومغناطيسي", cards: flashcardsCh2Ar };
      }

      if (language === "ar" && chapter === "3") {
        return { ...baseDeck, title: "بطاقات تعليمية", eyebrow: "الفصل 03 · التيار المتناوب", cards: flashcardsCh3Ar };
      }

      if (language === "ar" && chapter === "4") {
        return { ...baseDeck, title: "بطاقات تعليمية", eyebrow: "الفصل 04 · الموجات الكهرومغناطيسية", cards: flashcardsCh4Ar };
      }

      if (language === "ar" && chapter === "5") {
        return { ...baseDeck, title: "بطاقات تعليمية", eyebrow: "الفصل 05 · البصريات الفيزيائية", cards: flashcardsCh5Ar };
      }

      if (language === "ar" && chapter === "6") {
        return { ...baseDeck, title: "بطاقات تعليمية", eyebrow: "الفصل 06 · الفيزياء الحديثة", cards: flashcardsCh6Ar };
      }

      if (language === "ar" && chapter === "7") {
        return { ...baseDeck, title: "بطاقات تعليمية", eyebrow: "الفصل 07 · إلكترونيات الحالة الصلبة", cards: flashcardsCh7Ar };
      }

      if (language === "ar" && chapter === "8") {
        return { ...baseDeck, title: "بطاقات تعليمية", eyebrow: "الفصل 08 · الأطياف الذرية والليزر", cards: flashcardsCh8Ar };
      }

      return baseDeck;
    },
    [baseDeck, chapter, isAhmedNadawiDeck, isNadiaBiologyDeck, isWijdanChemistryDeck, language, subject, ahmedOverrides.data, frenchOverrides]
  );
  const text = copy[language];
  // Explicit, source-derived topic groups for decks that are built from
  // multiple named source files. Falls back to keyword auto-detection
  // when no preset matches.
  const explicitGroups: TopicGroup[] | null = useMemo(() => {
    const englishCategory = typeof window !== "undefined"
      ? window.localStorage.getItem("app_english_category_v1")
      : null;
    if (
      subject === "english" &&
      englishGrammarTopicRanges[String(chapter)] &&
      (englishCategory ?? "grammar") === "grammar"
    ) {
      return englishGrammarTopicRanges[String(chapter)].map((topic) => ({
        key: `english-unit-${chapter}-${topic.key}`,
        label: language === "ar" ? topic.ar : topic.en,
        cards: deck.cards.slice(topic.start - 1, topic.end),
      }));
    }
    if (isAhmedNadawiDeck && chapter === "1") {
      const translatedCards = deck.cards as { q: string; a: string; topic?: string }[];
      return ahmedNadawiChemCh1Topics.map(t => ({
        key: `nadawi-${t.key}`,
        label: language === "ar" ? ahmedNadawiChemCh1TopicsAr[t.key] : t.title,
        cards: translatedCards.filter(c => c.topic === t.key),
      }));
    }
    if (isAhmedNadawiDeck && chapter === "2") {
      const chapterTwoCards = deck.cards as { q: string; a: string; topic?: string }[];
      return ahmedNadawiChemCh2Topics.map(t => ({
        key: `nadawi-ch2-${t.key}`,
        label: language === "ar" ? t.titleAr : t.title,
        cards: chapterTwoCards.filter(c => c.topic === t.key),
      }));
    }
    if (isAhmedNadawiDeck && chapter === "3") {
      const topicList = language === "en" ? ahmedNadawiChemCh3TopicsEn : ahmedNadawiChemCh3Topics;
      const chapterCards = deck.cards as { q: string; a: string; topic?: string }[];
      return topicList.map(t => ({
        key: `nadawi-ch3-${t.key}`,
        label: t.title,
        cards: chapterCards.filter(c => c.topic === t.key),
      }));
    }
    if (isAhmedNadawiDeck && chapter === "4") {
      const chapterFourCards = deck.cards as { q: string; a: string; topic?: string }[];
      return ahmedNadawiChemCh4Topics.map(t => ({
        key: `nadawi-ch4-${t.key}`,
        label: language === "ar" ? t.titleAr : t.title,
        cards: chapterFourCards.filter(c => c.topic === t.key),
      }));
    }
    if (isAhmedNadawiDeck && chapter === "5") {
      const chapterFiveCards = deck.cards as { q: string; a: string; topic?: string }[];
      return ahmedNadawiChemCh5Topics.map(t => ({
        key: `nadawi-ch5-${t.key}`,
        label: language === "ar" ? t.titleAr : t.title,
        cards: chapterFiveCards.filter(c => c.topic === t.key),
      }));
    }
    if (isAhmedNadawiDeck && chapter === "6") {
      const chapterSixCards = deck.cards as { q: string; a: string; topic?: string }[];
      return ahmedNadawiChemCh6Topics.map(t => ({
        key: `nadawi-ch6-${t.key}`,
        label: language === "ar" ? t.titleAr : t.title,
        cards: chapterSixCards.filter(c => c.topic === t.key),
      }));
    }
    if (isAhmedNadawiDeck && chapter === "7") {
      const chapterSevenCards = deck.cards as { q: string; a: string; topic?: string }[];
      return ahmedNadawiChemCh7Topics.map(t => ({
        key: `nadawi-ch7-${t.key}`,
        label: language === "ar" ? t.titleAr : t.title,
        cards: chapterSevenCards.filter(c => c.topic === t.key),
      }));
    }
    if (isAhmedNadawiDeck && chapter === "8") {
      const chapterEightCards = deck.cards as { q: string; a: string; topic?: string }[];
      return ahmedNadawiChemCh8Topics.map(t => ({
        key: `nadawi-ch8-${t.key}`,
        label: language === "ar" ? t.titleAr : t.title,
        cards: chapterEightCards.filter(c => c.topic === t.key),
      }));
    }
    // Math chapter 2 has six carefully named groups in the source deck.
    // Use them instead of auto-generated single-word topic labels.
    if (subject === "math" && chapter === "2" && language === "ar") {
      const labels: Record<string, string> = {
        "القطع المكافئ": "القطع المكافئ ومعادلته",
        "القطع الناقص": "القطع الناقص ومعادلته",
        "القطع الزائد": "القطع الزائد ومعادلته",
        "الإزاحة": "إزاحة القطع المكافئ",
        "العلاقات والقوانين": "العلاقات والقوانين الأساسية",
        "أسئلة إضافية": "تطبيقات ومسائل متنوعة",
      };
      return Object.entries(labels).map(([key, label]) => ({
        key: `math-ch2-${key}`, label,
        cards: flashcardsMathCh2Ar.filter((card) => card.topic === key),
      }));
    }
    if (isWijdanChemistryDeck) {
      const topicCards = language === "ar" ? flashcardsChemCh3WijdanAr : flashcardsChemCh3WijdanEn;
      return wijdanChemCh3TopicRanges.map((topic) => ({
        key: topic.key,
        label: language === "ar" ? topic.ar : topic.en,
        cards: topicCards.slice(topic.start - 1, topic.end),
      }));
    }
    if (isNadiaBiologyDeck) {
      const topicRanges = chapter === "1"
        ? nadiaBioCh1TopicRanges
        : chapter === "2"
          ? nadiaBioCh2TopicRanges
          : chapter === "3"
            ? nadiaBioCh3TopicRanges
            : chapter === "4"
              ? nadiaBioCh4TopicRanges
              : nadiaBioCh5TopicRanges;
      const topicCards = chapter === "1"
        ? (language === "ar" ? flashcardsBioCh1NadiaAr : flashcardsBioCh1NadiaEn)
        : chapter === "2"
          ? (language === "ar" ? flashcardsBioCh2NadiaAr : flashcardsBioCh2NadiaEn)
          : chapter === "3"
            ? (language === "ar" ? flashcardsBioCh3NadiaAr : flashcardsBioCh3NadiaEn)
            : chapter === "4"
              ? (language === "ar" ? flashcardsBioCh4NadiaAr : flashcardsBioCh4NadiaEn)
              : (language === "ar" ? flashcardsBioCh5NadiaAr : flashcardsBioCh5NadiaEn);
      return topicRanges.map((topic) => ({
        key: topic.key,
        label: language === "ar" ? topic.ar : topic.en,
        cards: topicCards.slice(topic.start - 1, topic.end),
      }));
    }
    return null;
  }, [chapter, deck.cards, isAhmedNadawiDeck, isNadiaBiologyDeck, isWijdanChemistryDeck, language, subject]);

  // Topic grouping (per-deck, auto-detected).
  const topicResult = useMemo(
    () => {
      const listExtraCards = isNadiaBiologyDeck || isWijdanChemistryDeck || isAhmedNadawiDeck ? [] : extraCards;
      if (explicitGroups) {
        const withExtras: TopicGroup[] =
          listExtraCards.length > 0
            ? [
                ...explicitGroups,
                {
                  key: "user-added",
                  label: language === "ar" ? "إضافات الطلبة" : "User-added",
                  cards: listExtraCards,
                },
              ]
            : explicitGroups;
        const preset = explicitTopics(withExtras, language);
        if (preset) return preset;
      }
      if (isAhmedNadawiDeck && !["1", "2", "3", "4", "5", "6", "7", "8"].includes(String(chapter))) return groupFlashcardsByTopic([], language);
      // Curriculum-driven preset groups (PDF: دفتر مراجعة المتميزين).
      // Custom cards belong to the original subject collection. Keep Nadia's
      // supplied list isolated so its 264 cards remain a separate deck.
      const baseCards = ([] as any[]).concat(deck.cards as any[], listExtraCards as any[]);
      const presetGroups = buildPresetGroups(subject, String(chapter), language, baseCards);
      if (presetGroups) {
        const preset = explicitTopics(presetGroups, language);
        if (preset) return preset;
      }
      return groupFlashcardsByTopic(([] as any[]).concat(deck.cards as any[], listExtraCards as any[]), language);
    },
    [deck, extraCards, isAhmedNadawiDeck, isNadiaBiologyDeck, isWijdanChemistryDeck, language, explicitGroups, subject, chapter]
  );
  const hasTopics = topicResult.topics.length > 1;
  const [topicKey, setTopicKey] = useState<string>(topicResult.allKey);
  const [dailyTarget] = useState<WeeklyLearningProfile | null>(() => {
    try {
      const parsed = JSON.parse(sessionStorage.getItem(DAILY_FLASHCARD_TARGET_KEY) || "null") as WeeklyLearningProfile | null;
      sessionStorage.removeItem(DAILY_FLASHCARD_TARGET_KEY);
      return parsed;
    } catch { return null; }
  });
  const todos = useTodos();
  useEffect(() => {
    // Deep links can select a specific topic, rather than always opening "All".
    const requestedTopic = new URLSearchParams(window.location.search).get("topic");
    if (requestedTopic) {
      const matched = topicResult.topics.find((group) =>
        group.key === requestedTopic || group.label === requestedTopic ||
        (subject === "math" && chapter === "2" && group.key === `math-ch2-${requestedTopic}`)
      );
      if (matched) { setTopicKey(matched.key); return; }
    }
    if (dailyTarget?.subject === subject && dailyTarget.chapterNumber === Number(chapter)) {
      const wanted = `${dailyTarget.topicEn} ${dailyTarget.topicAr}`.toLocaleLowerCase();
      const matched = topicResult.topics.find((group) => {
        const label = group.label.toLocaleLowerCase();
        return label !== "all" && label !== "الكل" && (wanted.includes(label) || label.split(/\s+/).some((word) => word.length > 3 && wanted.includes(word)));
      });
      setTopicKey(matched?.key ?? topicResult.allKey);
      return;
    }
    setTopicKey(topicResult.allKey);
  }, [topicResult, dailyTarget, subject, chapter]);
  const activeTopicCards = useMemo(() => {
    const t = topicResult.topics.find((g) => g.key === topicKey) ?? topicResult.topics[0];
    const cards = t?.cards ?? [];
    return dailyTarget?.subject === subject && dailyTarget.chapterNumber === Number(chapter)
      ? dailyRotate(cards, 10, `${todayKey()}:${dailyTarget.topicKey}`)
      : cards;
  }, [topicResult, topicKey, dailyTarget, subject, chapter]);

  const [cards, setCards] = useState(activeTopicCards);
  const deckProgressScope = isNadiaBiologyDeck
    ? "nadia-al-nuaimi"
    : isWijdanChemistryDeck
      ? "wijdan"
      : isAhmedNadawiDeck
        ? `ahmed-al-nadawi:${language}`
        : "default";
  const progressKey = `flashcard-progress:${subject}:${chapter}:${deckProgressScope}:${savedView ? "saved" : topicKey}`;
  const readSavedIndex = (max: number) => {
    try {
      const raw = localStorage.getItem(progressKey);
      const n = raw ? parseInt(raw, 10) : 0;
      if (!Number.isFinite(n) || n < 0) return 0;
      return Math.min(n, Math.max(0, max - 1));
    } catch { return 0; }
  };
  const [index, setIndex] = useState(() => readSavedIndex(activeTopicCards.length));
  const [direction, setDirection] = useState<"left" | "right">("right");

  /* ---------------- spaced repetition ---------------- */
  const [srs, setSrs] = useState<Map<string, SrsState>>(new Map());
  const [showRating, setShowRating] = useState(false);
  const seenCards = useRef(new Map<string, { q: string; a: string }>());
  const ratedDifficult = useRef(new Set<string>());
  const [showDifficultPicker, setShowDifficultPicker] = useState(false);
  const [selectedDifficult, setSelectedDifficult] = useState<string[]>([]);
  const [savingDifficult, setSavingDifficult] = useState(false);

  useEffect(() => {
    let active = true;
    loadDeckStates(subject, String(chapter)).then((m) => {
      if (active) setSrs(m);
    });
    return () => { active = false; };
  }, [subject, chapter]);

  const keyOf = (c: { q: string }) => srsCardKey(subject, String(chapter), c.q);

  useEffect(() => {
    seenCards.current.clear();
    ratedDifficult.current.clear();
  }, [subject, chapter, language]);

  const handleRate = async (rating: SrsRating) => {
    const current = cards[index];
    if (!current) return;
    if (rating === "forgot" || rating === "hard") {
      ratedDifficult.current.add(keyOf(current));
      void recordMistake({
        source: "flashcard",
        refId: `card:${keyOf(current)}:${language}`,
        subject,
        chapter: String(chapter),
        language,
        question: current.q,
        correctAnswer: current.a,
        userAnswer: rating === "forgot" ? (language === "ar" ? "نسيت" : "Forgot") : (language === "ar" ? "صعبة" : "Hard"),
      });
    }
    void recordTopicPractice({
      subject,
      chapter,
      question: current.q,
      context: current.a,
      source: "flashcards",
      correct: rating === "good" || rating === "easy",
    });
    const key = keyOf(current);
    const prev = srs.get(key) ?? defaultState(key);
    const updated = await rateCard({
      subject,
      chapter: String(chapter),
      language,
      card: current,
      rating,
      prev,
    });
    setSrs((m) => new Map(m).set(key, updated));

    const when = previewInterval(prev, rating, language);
    if (rating === "forgot") {
      toast(language === "ar" ? `نسيت — ستعود البطاقة بعد ${when}` : `Forgot — this card returns in ${when}`);
    } else {
      toast.success(language === "ar" ? `المراجعة القادمة بعد ${when}` : `Next review in ${when}`);
    }

    next();
  };

  const intervalHints = useMemo(() => {
    const current = cards[index];
    if (!current) return undefined;
    const st = srs.get(keyOf(current)) ?? defaultState(keyOf(current));
    return {
      forgot: previewInterval(st, "forgot", language),
      hard: previewInterval(st, "hard", language),
      good: previewInterval(st, "good", language),
      easy: previewInterval(st, "easy", language),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, index, srs, language, subject, chapter]);

  const next = () => {
    setDirection("right");
    setIndex((i) => {
      const ni = (i + 1) % cards.length;
      if (i === cards.length - 1) setShowRating(true);
      return ni;
    });
  };
  const prev = () => {
    setDirection("left");
    setIndex((i) => (i - 1 + cards.length) % cards.length);
  };
  const shuffle = () => {
    setCards([...cards].sort(() => Math.random() - 0.5));
    setIndex(0);
    setDirection("right");
  };
  const reset = () => {
    setCards(activeTopicCards);
    setIndex(0);
    setDirection("left");
  };

  // Rebuild deck only when the underlying source changes — restore saved index.
  useEffect(() => {
    const nextCards = savedView
      ? saved.map((s) => ({ q: s.q, a: s.a }))
      : activeTopicCards;
    setCards(nextCards);
    setIndex(readSavedIndex(nextCards.length));
    // intentionally exclude `saved` so bookmarking a card doesn't reset position
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTopicCards, savedView, progressKey]);

  // Persist current card position so the user resumes where they left off.
  useEffect(() => {
    try { localStorage.setItem(progressKey, String(index)); } catch { /* noop */ }
  }, [index, progressKey]);

  // When in saved view and the saved list changes (e.g. unbookmark),
  // update cards in place without snapping back to the first card.
  useEffect(() => {
    if (!savedView) return;
    setCards((prev) => {
      const next = saved.map((s) => ({ q: s.q, a: s.a }));
      setIndex((i) => Math.min(i, Math.max(0, next.length - 1)));
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const card = cards[index];
  const isViewingCard = Boolean(card) && !(useRemote && loading);
  useCharacterPractice(isViewingCard);
  useEffect(() => {
    if (!userId || !isViewingCard || savedView) return;
    const category = subject === "english" ? localStorage.getItem("app_english_category_v1") : null;
    const book = category === "literature" ? "english_literature" : subject;
    const unit = category === "paragraphs" ? "reading" : chapter;
    const selection = getQuickStudySelectionForChapter(book, unit);
    if (selection) rememberStudyChapter(userId, selection);
  }, [userId, isViewingCard, savedView, subject, chapter]);
  useEffect(() => {
    if (card && !showRating && !showDifficultPicker) seenCards.current.set(keyOf(card), card);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, subject, chapter, showRating, showDifficultPicker]);
  const cardProgress = cards.length ? ((index + 1) / cards.length) * 100 : 0;
  // Keep deck progress and weekly to-do progress separate. Mixing them made
  // the card counter appear to jump when an unrelated task was completed.
  const totalTodos = todos.length;
  const doneTodos = todos.filter((t) => t.done).length;
  const progress = cardProgress;
  const isSaved = !!card && saved.some((s) => s.q === card.q && s.a === card.a);
  const toggleSave = () => {
    if (!card) return;
    if (isSaved) {
      persistSaved(saved.filter((s) => !(s.q === card.q && s.a === card.a)));
    } else {
      persistSaved([...saved, { q: card.q, a: card.a, subject, chapter: String(chapter) }]);
    }
  };

  // Admin-only: remove a user-submitted card from this deck.
  const deletableRow = card ? extraRows.find((r) => r.q === card.q && r.a === card.a) : undefined;
  const [deleting, setDeleting] = useState(false);
  const deleteCard = async () => {
    if (!deletableRow) return;
    if (!window.confirm(language === "ar" ? "حذف هذه البطاقة نهائياً؟" : "Delete this flashcard permanently?")) return;
    setDeleting(true);
    const { error } = await supabase.from("custom_flashcards").delete().eq("id", deletableRow.id);
    setDeleting(false);
    if (error) { toast.error(error.message); return; }
    setExtraRows((rows) => rows.filter((r) => r.id !== deletableRow.id));
    toast.success(language === "ar" ? "تم حذف البطاقة" : "Flashcard deleted");
  };


  // User-submitted flashcards (await admin approval)
  const [showSubmit, setShowSubmit] = useState(false);

  const handleRating = (level: "good" | "bad") => {
    setShowRating(false);
    if (level === "good") {
      clearRedoAndZombie();
      // Award 2 points per (subject, chapter) deck — unique per user via DB constraint
      awardPoints("flashcard", `${subject}:${chapter}`);
      awardAction("flashcard_session", { subject, chapter });
      toast.success(language === "ar" ? "أحسنت! استمر." : "Great work — keep it up!");
    } else {
      setSelectedDifficult([...ratedDifficult.current].filter((key) => seenCards.current.has(key)));
      setShowDifficultPicker(true);
      setRedoRequired(subject, String(chapter), 10);
      toast.warning(
        language === "ar"
          ? "أعد البطاقات الآن — وإلا سيتحول الموقع إلى وضع الزومبي!"
          : "Redo these flashcards now — or the site will turn into zombie mode!",
        { duration: 8000 }
      );
    }
  };
  const saveDifficultCards = async () => {
    setSavingDifficult(true);
    const selected = selectedDifficult.filter((key) => !ratedDifficult.current.has(key));
    await Promise.all(selected.map(async (key) => {
      const selectedCard = seenCards.current.get(key);
      if (!selectedCard) return;
      const [, , updated] = await Promise.all([
        recordMistake({
          source: "flashcard", refId: `card:${key}:${language}`, subject,
          chapter: String(chapter), language, question: selectedCard.q,
          correctAnswer: selectedCard.a, userAnswer: language === "ar" ? "صعبة" : "Hard",
        }),
        recordTopicPractice({ subject, chapter, question: selectedCard.q, context: selectedCard.a, source: "flashcards", correct: false }),
        rateCard({ subject, chapter: String(chapter), language, card: selectedCard, rating: "hard", prev: srs.get(key) ?? defaultState(key) }),
      ]);
      setSrs((previous) => new Map(previous).set(key, updated));
      ratedDifficult.current.add(key);
    }));
    setSavingDifficult(false);
    setShowDifficultPicker(false);
    toast.success(language === "ar" ? "أُضيفت البطاقات المختارة إلى أخطائي" : "Selected cards added to My Mistakes");
  };
  const [submitQ, setSubmitQ] = useState("");
  const [submitA, setSubmitA] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submitFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitQ.trim() || !submitA.trim()) return;
    setSubmitting(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Not signed in");
      const { error } = await supabase.from("custom_flashcards").insert({
        subject,
        chapter: String(chapter),
        language,
        question: submitQ.trim(),
        answer: submitA.trim(),
        created_by: u.user.id,
        approved: false,
      });
      if (error) throw error;
      toast.success(language === "ar" ? "تم الإرسال — بانتظار موافقة المسؤول" : "Submitted — waiting for admin approval");
      setSubmitQ(""); setSubmitA(""); setShowSubmit(false);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed");
    } finally { setSubmitting(false); }
  };


  if (useRemote && (loading || cards.length === 0)) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center px-4 py-8 relative overflow-hidden" dir={language === "ar" ? "rtl" : "ltr"}>
        <Link
          to="/"
          className="absolute top-6 left-6 z-20 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 bg-secondary/60 backdrop-blur text-sm text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all duration-300"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">{text.chapters}</span>
        </Link>
        <SeoHead
          path={chapter ? `/flashcards/${chapter}` : "/flashcards"}
          title={`${deck.title}${SUBJECT_LABEL[language]?.[subject as string] ? ` — ${SUBJECT_LABEL[language]?.[subject as string]}` : ""} | ${language === "ar" ? "فلاش كاردات تميزك" : "Tamayzak flashcards"}`}
          description={language === "ar"
            ? `فلاش كاردات ${deck.title} لطلاب السادس العلمي في العراق مع مراجعة متباعدة ومتابعة تقدم على منصة تميزك.`
            : `${deck.title} flashcards for Iraq's Sixth Scientific students, with spaced repetition and progress tracking on Tamayzak.`}
        />
        <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground mb-3">{deck.eyebrow}</p>
        <h1 className="text-3xl md:text-4xl font-bold gradient-text mb-4">{deck.title}{SUBJECT_LABEL[language]?.[subject as string] ? ` — ${SUBJECT_LABEL[language]?.[subject as string]}` : ""}</h1>
        <p className="text-muted-foreground">
          {loading
            ? language === "ar" ? "جارٍ التحميل..." : "Loading..."
            : language === "ar" ? "لا توجد بطاقات بعد" : "No cards yet"}
        </p>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-background px-3 pb-12 pt-4 sm:px-6 md:pt-6" dir={language === "ar" ? "rtl" : "ltr"}>
      {/* Ambient blobs */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-96 h-96 rounded-full bg-primary/20 blur-3xl animate-float" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-accent/20 blur-3xl animate-float" style={{ animationDelay: "2s" }} />

      {/* Subject theme crossfade */}
      <CrossfadeSubjectTheme
        subject={subject}
        previousSubject={typeof window !== "undefined" ? (localStorage.getItem(PREVIOUS_SUBJECT_STORAGE_KEY) as AppSubject | null) : null}
        onComplete={() => {
          try { localStorage.removeItem(PREVIOUS_SUBJECT_STORAGE_KEY); } catch { /* ignore */ }
        }}
      />

      <Link
        to="/"
        className="fixed left-4 top-4 z-30 inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card/90 px-3 text-sm font-semibold text-foreground shadow-sm backdrop-blur-xl transition-colors hover:border-primary/40 hover:bg-secondary sm:left-6 sm:top-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span className="hidden sm:inline">{text.chapters}</span>
      </Link>

      <header className="relative z-10 mx-auto w-full max-w-3xl rounded-3xl border border-border bg-card/80 px-4 pb-4 pt-14 text-center shadow-sm backdrop-blur-xl animate-fade-up sm:px-6 sm:pt-5">
        <SeoHead
          path={chapter ? `/flashcards/${chapter}` : "/flashcards"}
          title={`${deck.title}${SUBJECT_LABEL[language]?.[subject as string] ? ` — ${SUBJECT_LABEL[language]?.[subject as string]}` : ""} | ${language === "ar" ? "فلاش كاردات تميزك" : "Tamayzak flashcards"}`}
          description={language === "ar"
            ? `فلاش كاردات ${deck.title} لطلاب السادس العلمي في العراق مع مراجعة متباعدة ومتابعة تقدم على منصة تميزك.`
            : `${deck.title} flashcards for Iraq's Sixth Scientific students, with spaced repetition and progress tracking on Tamayzak.`}
        />
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.24em] text-primary">{deck.eyebrow}</p>
        <h1 className="text-2xl font-black text-foreground sm:text-3xl">{deck.title}{SUBJECT_LABEL[language]?.[subject as string] ? ` — ${SUBJECT_LABEL[language]?.[subject as string]}` : ""}</h1>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-muted-foreground">
          <span className="text-foreground">
            {(language === "ar"
              ? { physics: "الفيزياء", chemistry: "الكيمياء", biology: "الأحياء", english: "الإنجليزية", french: "الفرنسية", arabic: "العربية", islamic: "التربية الإسلامية", math: "الرياضيات", revision: "المراجعة" }
              : { physics: "Physics", chemistry: "Chemistry", biology: "Biology", english: "English", french: "French", arabic: "Arabic", islamic: "Islamic", math: "Mathematics", revision: "Revision" }
            )[subject]}
          </span>
          <span className="opacity-40">·</span>
          <span>{language === "ar" ? `الفصل ${chapter}` : `Chapter ${chapter}`}</span>
        </p>
        <div className="mt-3 flex justify-center">
          <PointsHint action="flashcard_session" language={language === "ar" ? "ar" : "en"} />
        </div>
        <div className="mt-4 inline-flex min-w-28 flex-col rounded-2xl border border-border bg-background/60 px-5 py-3">
          <strong className="block text-lg font-black tabular-nums text-foreground">{cards.length}</strong>
          <span className="text-[10px] font-semibold text-muted-foreground">{language === "ar" ? "بطاقة" : "Cards"}</span>
        </div>
      </header>

      {hasTopics && !savedView && (
        <nav
          className="relative z-10 mx-auto mt-4 w-full max-w-3xl rounded-2xl border border-border bg-card/75 p-3 shadow-sm backdrop-blur-xl"
          aria-label={language === "ar" ? "المواضيع" : "Topics"}
        >
          <div className="mb-2 flex items-center justify-between gap-3 px-1">
            <span className="text-xs font-bold text-foreground">
              {language === "ar" ? "اختر الموضوع" : "Choose a topic"}
            </span>
            <span className="text-[10px] font-medium text-muted-foreground">
              {topicResult.topics.length} {language === "ar" ? "مواضيع" : "topics"}
            </span>
          </div>
          <div className="flex touch-pan-x snap-x snap-proximity scroll-px-1 gap-2 overflow-x-auto overscroll-x-contain scroll-smooth pb-1 [scrollbar-color:hsl(var(--primary)/0.35)_transparent] [scrollbar-width:thin]">
            {topicResult.topics.map((t) => {
              const active = t.key === topicKey;
              return (
                <button
                  key={t.key}
                  onClick={() => setTopicKey(t.key)}
                  className={
                    "shrink-0 snap-start rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-200 " +
                    (active
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-background/70 text-muted-foreground hover:border-primary/40 hover:text-foreground")
                  }
                >
                  {t.label}
                  <span className="ms-1 opacity-65">{t.cards.length}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <section
        className="relative z-10 mx-auto my-5 flex w-full max-w-3xl flex-col items-center gap-4 overflow-hidden"
        style={(() => {
          // Subject-tinted flashcard back. Overrides only the back gradient
          // and ensures readable foreground, while keeping the user's chosen
          // theme for the front face and everything else.
          const tints: Partial<Record<AppSubject, { from: string; to: string }>> = {
            physics:   { from: "217 91% 55%", to: "199 95% 50%" }, // blue
            chemistry: { from: "0 80% 55%",   to: "12 85% 58%"  }, // red
            biology:   { from: "142 70% 38%", to: "158 65% 45%" }, // green
          };
          const t = tints[subject];
          if (!t) return undefined;
          return {
            ["--gradient-card-back" as any]: `linear-gradient(135deg, hsl(${t.from}), hsl(${t.to}))`,
            ["--card-back-fg" as any]: "0 0% 100%",
          } as React.CSSProperties;
        })()}
      >
        {card ? (
          <>
            <Flashcard
              question={card.q}
              answer={card.a}
              index={index}
              total={cards.length}
              direction={direction}
              language={language}
              onRate={savedView ? undefined : handleRate}
              intervalHints={intervalHints}
              comfortableScrolling={isNadiaBiologyDeck || isAhmedNadawiDeck}
            />
            {subject === "math" && chapter === "1" && (
              <a
                href="https://t.me/math_05_a/932"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-full max-w-xl items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <ExternalLink className="size-4" />
                Review the full answer
              </a>
            )}
          </>
        ) : (
          <div className="flex min-h-72 w-full flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/70 px-6 text-center shadow-sm">
            <Bookmark className="mb-3 size-8 text-muted-foreground" />
            <h2 className="font-bold text-foreground">
              {language === "ar" ? "لا توجد بطاقات هنا بعد" : "No cards here yet"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {language === "ar" ? "ارجع إلى كل البطاقات أو أضف بطاقة جديدة." : "Return to all cards or submit a new one."}
            </p>
          </div>
        )}

        {/* Controls */}
        <div className="flex w-full max-w-xl items-center gap-3 rounded-2xl border border-border bg-card/80 p-2 shadow-sm backdrop-blur-xl" dir="ltr">
          <button
            onClick={prev}
            disabled={!card}
            aria-label="Previous card"
            className="group flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:border-primary/40 hover:bg-primary hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="size-5" />
          </button>

          <div className="min-w-0 flex-1 px-1 text-center">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>{language === "ar" ? "تقدم البطاقات" : "Card progress"}</span>
              <span className="font-mono tabular-nums text-foreground">
                {card ? index + 1 : 0} / {cards.length}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progress}%`, background: "var(--gradient-primary)" }}
              />
            </div>
          </div>

          <button
            onClick={next}
            disabled={!card}
            aria-label="Next card"
            className="group flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-foreground transition-colors hover:border-primary/40 hover:bg-primary hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </section>

      <footer
        className="relative z-10 mx-auto flex w-full max-w-3xl flex-col gap-2 rounded-2xl border border-border bg-card/80 p-2 shadow-sm backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between"
        dir={language === "ar" ? "rtl" : "ltr"}
      >
        <div className="flex min-w-0 flex-1 items-center justify-center gap-1 overflow-x-auto sm:justify-end">
          <Button
            variant="ghost"
            size="icon"
            onClick={shuffle}
            disabled={!card}
            className="h-9 w-9 shrink-0"
            aria-label={text.shuffle}
            title={text.shuffle}
          >
            <Shuffle className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={reset}
            disabled={!card}
            className="h-9 w-9 shrink-0"
            aria-label={text.reset}
            title={text.reset}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>

          <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden="true" />

          <Button variant="ghost" size="sm" onClick={toggleSave} className="shrink-0 gap-2" disabled={!card}>
            {isSaved ? <BookmarkCheck className="h-4 w-4 text-primary" /> : <Bookmark className="h-4 w-4" />}
            {language === "ar" ? (isSaved ? "محفوظة" : "حفظ") : (isSaved ? "Saved" : "Save")}
          </Button>
          <Button
            variant={savedView ? "default" : "ghost"}
            size="sm"
            onClick={() => setSavedView((v) => !v)}
            className="shrink-0 gap-2"
          >
            <Star className="h-4 w-4" />
            {language === "ar"
              ? (savedView ? "كل البطاقات" : `المحفوظة (${saved.length})`)
              : (savedView ? "All cards" : `Saved (${saved.length})`)}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0"
                aria-label={language === "ar" ? "إجراءات إضافية" : "More actions"}
                title={language === "ar" ? "إجراءات إضافية" : "More actions"}
              >
                <Ellipsis className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onSelect={() => setShowSubmit(true)} className="gap-2">
                <Plus className="h-4 w-4" />
                {language === "ar" ? "أضف بطاقة" : "Submit card"}
              </DropdownMenuItem>
              {isAdmin && (
                <DropdownMenuItem
                  onSelect={() => void deleteCard()}
                  disabled={!deletableRow || deleting}
                  className="gap-2 text-destructive focus:text-destructive"
                >
                  {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  {language === "ar" ? "حذف البطاقة" : "Delete card"}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

      </footer>

      {showSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4" onClick={() => !submitting && setShowSubmit(false)}>
          <form onSubmit={submitFlashcard} onClick={(e) => e.stopPropagation()} dir={language === "ar" ? "rtl" : "ltr"} className="w-full max-w-md rounded-3xl border border-white/10 bg-secondary p-6 space-y-4 animate-fade-up">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold gradient-text">
                {language === "ar" ? "أرسل بطاقة جديدة" : "Submit a flashcard"}
              </h2>
              <button aria-label="Close / إغلاق" type="button" onClick={() => setShowSubmit(false)} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
            </div>
            <p className="text-xs text-muted-foreground">
              {language === "ar"
                ? `سيُراجع المسؤول بطاقتك قبل ظهورها. (${subject} · ${chapter} · ${language.toUpperCase()})`
                : `An admin will review your card before it appears. (${subject} · Ch ${chapter} · ${language.toUpperCase()})`}
            </p>
            <div>
              <label className="text-xs text-muted-foreground">{language === "ar" ? "السؤال *" : "Question *"}</label>
              <textarea required value={submitQ} onChange={(e) => setSubmitQ(e.target.value)} rows={2} maxLength={500} className="mt-1 w-full px-3 py-2 rounded-xl bg-background/60 border border-white/10 focus:border-primary/60 outline-none text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">{language === "ar" ? "الإجابة *" : "Answer *"}</label>
              <textarea required value={submitA} onChange={(e) => setSubmitA(e.target.value)} rows={4} maxLength={2000} className="mt-1 w-full px-3 py-2 rounded-xl bg-background/60 border border-white/10 focus:border-primary/60 outline-none text-sm" />
            </div>
            <button type="submit" disabled={submitting || !submitQ.trim() || !submitA.trim()} className="w-full h-11 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-semibold disabled:opacity-60 inline-flex items-center justify-center gap-2">
              {submitting
                ? <><Loader2 className="w-4 h-4 animate-spin" /> {language === "ar" ? "جارٍ الإرسال…" : "Submitting…"}</>
                : <><Plus className="w-4 h-4" /> {language === "ar" ? "إرسال للموافقة" : "Submit for approval"}</>}
            </button>
          </form>
        </div>
      )}

      {showRating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
          <div dir={language === "ar" ? "rtl" : "ltr"} className="w-full max-w-md rounded-3xl border border-white/10 bg-secondary p-6 space-y-5 animate-fade-up text-center">
            <h2 className="text-2xl font-bold gradient-text">
              {language === "ar" ? "كيف كان مستواك؟" : "How did you do?"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {language === "ar" ? "قيّم نفسك بصراحة بعد إنهاء البطاقات." : "Rate yourself honestly after finishing the deck."}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => handleRating("good")}
                className="flex-1 h-12 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
              >
                {language === "ar" ? "جيد 👍" : "Good 👍"}
              </button>
              <button
                onClick={() => handleRating("bad")}
                className="flex-1 h-12 rounded-xl border border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 font-semibold"
              >
                {language === "ar" ? "سيئ 👎" : "Bad 👎"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showDifficultPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 px-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-5 shadow-xl" dir={language === "ar" ? "rtl" : "ltr"}>
            <h2 className="text-xl font-bold">{language === "ar" ? "أي بطاقات كانت صعبة؟" : "Which cards were difficult?"}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{language === "ar" ? "اختر البطاقات لتظهر بأسئلتها وإجاباتها في أخطائي. البطاقات التي قيّمتها نسيت أو صعبة محفوظة مسبقاً." : "Select the cards to save with their questions and answers in My Mistakes. Cards rated Forgot or Hard are already saved."}</p>
            <div className="mt-4 max-h-[50vh] space-y-2 overflow-y-auto">
              {[...seenCards.current].map(([key, seen]) => (
                <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3 text-sm">
                  <input type="checkbox" className="mt-1 accent-primary" checked={selectedDifficult.includes(key)} onChange={() => setSelectedDifficult((old) => old.includes(key) ? old.filter((item) => item !== key) : [...old, key])} />
                  <span className="flex-1">{seen.q}</span>
                </label>
              ))}
            </div>
            <div className="mt-5 flex gap-2">
              <Button onClick={() => void saveDifficultCards()} disabled={savingDifficult || selectedDifficult.length === 0} className="flex-1">{savingDifficult ? (language === "ar" ? "جارٍ الحفظ…" : "Saving…") : (language === "ar" ? "احفظ البطاقات" : "Save cards")}</Button>
              <Button variant="outline" disabled={savingDifficult} onClick={() => setShowDifficultPicker(false)}>{language === "ar" ? "تخطي" : "Skip"}</Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export default Index;
