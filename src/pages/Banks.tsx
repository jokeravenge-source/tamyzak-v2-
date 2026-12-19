import { ArrowLeft, ArrowRight, BookMarked, Files } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";

const entries = [
  { key: "malazam", ar: "الملازم", en: "Booklets", Icon: BookMarked },
  { key: "summaries", ar: "الملخصات", en: "Summaries", Icon: Files },
] as const;
type Entry = typeof entries[number]["key"];

export default function Banks({ language, onBack, onSelect }: {
  language: AppLanguage;
  onBack: () => void;
  onSelect: (entry: Entry) => void;
}) {
  const rtl = language === "ar";
  const Back = rtl ? ArrowRight : ArrowLeft;
  const Next = rtl ? ArrowLeft : ArrowRight;
  return (
    <main dir={rtl ? "rtl" : "ltr"} className="mx-auto min-h-screen max-w-2xl px-4 pb-28 pt-6 sm:px-6">
      <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <Back size={17} aria-hidden="true" />{rtl ? "رجوع" : "Back"}
      </button>
      <h1 className="mb-5 mt-5 text-2xl font-black">{rtl ? "البنوك" : "Banks"}</h1>
      <ul className="grid gap-3 sm:grid-cols-2">
        {entries.map(({ key, Icon, ar, en }) => (
          <li key={key} className="min-w-0">
            <button type="button" onClick={() => onSelect(key)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-start text-card-foreground shadow-sm hover:bg-accent/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon size={20} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1 text-sm font-bold">{rtl ? ar : en}</span>
              <Next size={16} aria-hidden="true" className="shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
