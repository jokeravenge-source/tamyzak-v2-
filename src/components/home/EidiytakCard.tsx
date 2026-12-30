import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { useEidiytak } from "@/lib/eidiytak";
import artwork from "@/assets/eidiytak-new-year.webp";
import "./EidiytakCard.css";

export function EidiytakBanner({ language }: { language: AppLanguage }) {
  const ar = language === "ar";
  return (
    <div className="eidiytak-banner" dir={ar ? "rtl" : "ltr"}>
      <img src={artwork} alt="" width={660} height={650} loading="lazy" />
      <span className="eidiytak-banner-copy">
        <span className="eidiytak-banner-label">{ar ? "تحدّي رأس السنة" : "New Year study challenge"}</span>
        <span className="eidiytak-banner-name">{ar ? "عيديتك" : "Eidiytak"}</span>
        <strong className="eidiytak-banner-prize">{ar ? "100 دولار" : "$100"}</strong>
        <span className="eidiytak-banner-desc">{ar ? "للي يجمع أكثر ساعات دراسة" : "For the student with the most study time"}</span>
      </span>
    </div>
  );
}

export default function EidiytakCard({ language, userId, onOpen, highlightClassName }: {
  language: AppLanguage;
  userId: string | null;
  onOpen: () => void;
  highlightClassName?: string;
}) {
  const { data } = useEidiytak(userId);
  if (!data) return null;
  const ar = language === "ar";
  const Arrow = ar ? ChevronLeft : ChevronRight;
  const action = data.phase === "final" ? (ar ? "شوف النتيجة" : "See results") : (ar ? "شوف المسابقة" : "View the challenge");
  if (highlightClassName) return (
    <button type="button" data-home-tone="challenge" onClick={onOpen} aria-label={ar ? "عيديتك" : "Eidiytak"} aria-describedby="home-eidiytak-summary" className={highlightClassName}>
      <span className="min-w-0">
        <span className="block text-[clamp(1.125rem,5.4vw,1.625rem)] font-black leading-snug tracking-tight">{ar ? "عيديتك" : "Eidiytak"}</span>
        <span id="home-eidiytak-summary" className="home-card-muted mt-1.5 block text-[13px] leading-relaxed sm:text-sm">{data.phase === "final" ? action : ar ? "جائزة ١٠٠ دولار لأكثر ساعات دراسة" : "$100 for the most study time"}</span>
      </span>
      <img src={artwork} alt="" width={660} height={650} loading="lazy" className="aspect-square w-full min-w-0 rounded-xl object-cover" />
    </button>
  );
  return (
    <button type="button" className="eidiytak-card w-full text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring" onClick={onOpen}>
      <EidiytakBanner language={language} />
      <span className="eidiytak-card-action flex min-h-11 items-center justify-between gap-2 px-4 py-2 text-sm font-extrabold">
        {action}<Arrow aria-hidden="true" className="size-4" />
      </span>
    </button>
  );
}
