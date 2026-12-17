import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import "./homeCards.css";

/** Home entry to the yearly recap. It loads nothing itself; the recap is fetched when opened. */
export default function YearRecapCard({ language, onOpen }: { language: AppLanguage; onOpen: () => void }) {
  const ar = language === "ar";
  const Arrow = ar ? ChevronLeft : ChevronRight;
  return (
    <button type="button" data-home-tone="recap" onClick={onOpen}
      className="home-illustrated-card group mb-4 grid min-h-[6.5rem] w-full grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-3 overflow-hidden rounded-[1.4rem] border p-3 text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:grid-cols-[minmax(0,1fr)_5.25rem] sm:gap-4 sm:p-5">
      <span className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <span className="home-card-tile hidden size-8 shrink-0 place-items-center rounded-full border min-[380px]:grid"><Arrow aria-hidden="true" className="size-5" /></span>
        <span className="min-w-0">
          <span className="block text-lg font-black leading-snug sm:text-2xl">{ar ? "رحلتك مع تميّزك 2026" : "Your Tamayzak 2026"}</span>
          <span className="home-card-muted mt-1 block text-xs leading-relaxed sm:text-sm">
            {ar ? "شوف شسويت هالسنة: دراستك، أسئلتك وتحدياتك" : "See your year: study time, questions and challenges"}
          </span>
        </span>
      </span>
      <FeatureIcon3D icon={Sparkles} />
    </button>
  );
}
