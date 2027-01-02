import { ArrowLeft, ArrowRight } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import BankMenuIcon from "@/components/ui/BankMenuIcon";
import "@/components/home/homeCards.css";

const entries = [
  { key: "malazam", ar: "الملازم", en: "Booklets", hintAr: "تصفح ملازم المواد الدراسية", hintEn: "Browse your subject booklets", tone: "malazam" },
  { key: "summaries", ar: "الملخصات", en: "Summaries", hintAr: "راجع أهم الأفكار بسرعة", hintEn: "Review key concepts quickly", tone: "continue" },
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
      <header className="mb-5 mt-6 sm:mb-6">
        <h1 className="text-2xl font-black leading-tight tracking-tight text-foreground sm:text-3xl">{rtl ? "البنوك" : "Banks"}</h1>
        <p className="mt-1.5 text-sm font-medium leading-relaxed text-muted-foreground">{rtl ? "اختار المصدر اللي تحتاجه لدراستك." : "Choose the study resource you need."}</p>
      </header>
      <ul className="grid min-w-0 gap-3 sm:grid-cols-2">
        {entries.map(({ key, ar, en, hintAr, hintEn, tone }) => (
          <li key={key} className="min-w-0">
            <button type="button" onClick={() => onSelect(key)} aria-label={rtl ? ar : en} data-home-tone={tone}
              className="home-surface-card group relative isolate flex min-h-[8rem] w-full items-center gap-3 overflow-hidden rounded-[1.5rem] border p-3.5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-safe:transition-transform motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.98] sm:min-h-[9rem] sm:gap-3 sm:p-4">
              <span aria-hidden="true" className="pointer-events-none absolute -end-12 -top-14 -z-10 size-48 rounded-full border border-white/15 bg-white/[0.04] shadow-[0_0_0_20px_rgba(255,255,255,.035)]" />
              <span className="grid shrink-0 place-items-center motion-safe:transition-transform motion-safe:group-hover:scale-[1.06]"><BankMenuIcon name={key}/></span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-black leading-snug sm:text-lg">{rtl ? ar : en}</span>
                <span className="mt-1 block text-xs font-medium leading-relaxed text-white">{rtl ? hintAr : hintEn}</span>
                <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/10 px-2.5 py-1 text-[11px] font-bold">{rtl ? "افتح البنك" : "Open bank"}<Next size={13} aria-hidden="true" /></span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

