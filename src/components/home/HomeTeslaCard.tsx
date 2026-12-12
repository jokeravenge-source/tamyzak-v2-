import { ArrowUpRight, Zap } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import "./homeCards.css";

const TESLA_STUDENT_BUNDLE_URL = "https://www.instagram.com/p/Dg2Q4TElgHs/";

export default function HomeTeslaCard({ language }: { language: AppLanguage }) {
  const ar = language === "ar";
  return (
    <a href={TESLA_STUDENT_BUNDLE_URL} target="_blank" rel="noopener noreferrer" data-home-tone="tesla"
      aria-labelledby="home-tesla-title" aria-describedby="home-tesla-description"
      className="home-surface-card group flex min-h-[4.5rem] w-full min-w-0 items-center gap-3 rounded-[1.35rem] border px-3 py-3 text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:hover:-translate-y-0.5 sm:gap-4 sm:px-4">
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center [&>*]:scale-75">
        <FeatureIcon3D icon={Zap} />
      </span>
      <span className="min-w-0 flex-1">
        <span id="home-tesla-title" className="block text-sm font-black sm:text-base">{ar ? "تيسلا ستور" : "Tesla Store"}</span>
        <span id="home-tesla-description" className="home-card-muted mt-0.5 block text-xs leading-relaxed">{ar ? "شوف شنو يجي ويا بكج الطلاب" : "See what comes in the student bundle"}</span>
      </span>
      <span className="hidden shrink-0 text-xs font-bold min-[380px]:inline">{ar ? "شوف البوست" : "View post"}</span>
      <ArrowUpRight aria-hidden="true" className={`size-4 shrink-0 ${ar ? "-scale-x-100" : ""}`} />
    </a>
  );
}
