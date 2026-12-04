import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { TextStudyContent } from "@/components/TextStudyContent";
import { Button } from "@/components/ui/button";
import type { SourceCard } from "@/features/pdf-builder/bankSources";
import { getQuickStudyProgressScope, loadQuickStudyFlashcards, type QuickStudySelection } from "@/lib/quickStudySources";
import { normalizeStudySearch } from "@/lib/studySearch";
import { topicForQuestion } from "@/lib/topicMastery";

function matchCard(cards: readonly SourceCard[], selection: QuickStudySelection | null, question: string, context: string) {
  const normalized = normalizeStudySearch(question);
  const exact = cards.find(card => normalizeStudySearch(card.q) === normalized);
  if (exact || !selection) return exact;
  const { subject, chapter } = getQuickStudyProgressScope(selection);
  const topic = topicForQuestion(subject, chapter, question, context).key;
  if (topic.endsWith(":general")) return undefined;
  return cards.find(card => topicForQuestion(subject, chapter, card.q, card.topic).key === topic);
}

export default function CompanionReviewCard({ language, selection, question, context = "", answer, explanation, cards }: {
  language: AppLanguage;
  selection: QuickStudySelection | null;
  question: string;
  context?: string;
  answer: string;
  explanation?: string | null;
  cards?: readonly SourceCard[];
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const ar = language === "ar";
  const { data, isFetching } = useQuery({
    queryKey: ["companion-flashcards", selection?.subject, selection?.chapter, language],
    queryFn: ({ signal }) => selection ? loadQuickStudyFlashcards(selection, language, signal) : [],
    enabled: open && Boolean(selection) && !cards,
    staleTime: 3 * 60 * 1000,
    retry: false,
  });
  const related = open ? matchCard(cards ?? data ?? [], selection, question, context) : undefined;

  return <div className="mt-3 rounded-2xl border border-border bg-card p-3 text-start text-card-foreground" dir={ar ? "rtl" : "ltr"}>
    <p className="text-sm font-semibold">{ar ? "عادي تصير. خل نثبّت الفكرة ببطاقة." : "It happens. Let’s review the idea with a flashcard."}</p>
    <Button type="button" variant="outline" className="mt-2 min-h-11 gap-2 rounded-xl font-bold" aria-expanded={open}
      aria-controls={open ? panelId : undefined} onClick={() => setOpen(value => !value)}>
      <BookOpen aria-hidden="true" className="size-4" />
      {open ? (ar ? "اخفِ البطاقة" : "Hide flashcard") : (ar ? "راجع الفكرة" : "Review the idea")}
    </Button>
    {open && <div id={panelId} className="mt-3 space-y-2 border-t border-border pt-3 text-sm leading-7" aria-busy={isFetching}>
      {isFetching ? <p role="status" className="text-muted-foreground">{ar ? "دا نحمّل البطاقة…" : "Loading flashcard…"}</p> : <>
        <p dir="auto" className="whitespace-pre-line break-words font-bold">{related?.q ?? question}</p>
        {related?.answerBlocks?.length ? <TextStudyContent blocks={related.answerBlocks} /> :
          <p dir="auto" className="whitespace-pre-line break-words">{related?.a ?? answer}</p>}
        {!related && explanation && <p dir="auto" className="whitespace-pre-line break-words text-muted-foreground">{explanation}</p>}
      </>}
    </div>}
  </div>;
}
