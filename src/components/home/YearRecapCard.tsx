import { forwardRef } from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import "./homeCards.css";

/** A tappable Home recap preview. Personal statistics load only when opened. */
const YearRecapCard = forwardRef<HTMLButtonElement, { language: AppLanguage; onOpen: () => void }>(
  function YearRecapCard({ language, onOpen }, ref) {
    const ar = language === "ar";
    const Arrow = ar ? ChevronLeft : ChevronRight;
    const title = ar ? "رحلتك مع تميّزك" : "Your Tamayzak year";
    return (
      <button ref={ref} type="button" dir={ar ? "rtl" : "ltr"} data-home-tone="recap-home"
        aria-label={title + " 2026"} onClick={onOpen}
        className="home-illustrated-card group relative isolate grid min-h-[7rem] w-full min-w-0 grid-cols-[minmax(0,1fr)_4.25rem] items-center gap-3 overflow-hidden rounded-[1.4rem] border p-3.5 text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:grid-cols-[minmax(0,1fr)_5.25rem] sm:gap-4 sm:p-5">
        <span aria-hidden="true" className="pointer-events-none absolute -end-16 -top-20 -z-10 size-56 rounded-full border border-white/20 bg-white/5" />
        <span className="relative min-w-0">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-sky-100 sm:text-xs">
            <Sparkles aria-hidden="true" className="size-3.5 shrink-0" /><bdi>2026</bdi>
          </span>
          <span className="mt-1 block text-lg font-black leading-snug tracking-tight sm:text-2xl">{title}</span>
          <span className="home-card-muted mt-1 block text-xs leading-relaxed sm:text-sm">
            {ar ? "شوف ساعات دراستك وأبرز إنجازات السنة" : "See your study time and your year’s highlights"}
          </span>
          <span className="mt-2 inline-flex items-center gap-1 text-xs font-black">
            {ar ? "شوف رحلتك" : "See my year"}<Arrow aria-hidden="true" className="size-4" />
          </span>
        </span>
        <span className="relative min-w-0"><FeatureIcon3D icon={Sparkles} /></span>
      </button>
    );
  },
);
export default YearRecapCard;
