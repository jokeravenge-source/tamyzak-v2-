import { ArrowUpRight, ShoppingBag, Zap } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import "./homeCards.css";

const TESLA_STORE_URL = "https://tesla-trove-order-track.lovable.app/";

export default function HomeTeslaCard({ language }: { language: AppLanguage }) {
  const ar = language === "ar";
  return (
    <a
      href={TESLA_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      data-home-tone="tesla"
      dir={ar ? "rtl" : "ltr"}
      aria-labelledby="home-tesla-brand"
      aria-describedby="home-tesla-description home-tesla-action"
      className="home-illustrated-card group relative isolate grid min-h-[7rem] w-full min-w-0 grid-cols-[minmax(0,1fr)_4.25rem] items-center gap-3 overflow-hidden rounded-[1.4rem] border p-3.5 text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:grid-cols-[minmax(0,1fr)_5.25rem] sm:gap-4 sm:p-5"
    >
      <span aria-hidden="true" className="pointer-events-none absolute -end-16 -top-20 -z-10 size-56 rounded-full border border-white/20 bg-white/5" />
      <span className="relative min-w-0">
        <span className="flex items-center gap-1.5 text-[11px] font-bold text-white sm:text-xs">
          <Zap aria-hidden="true" className="size-3.5 shrink-0 fill-current" />
          {ar ? "أجهزة وإكسسوارات للدراسة" : "Study essentials & accessories"}
        </span>
        <span id="home-tesla-brand" className="mt-1 block text-lg font-black leading-snug tracking-tight sm:text-2xl">
          {ar ? "تيسلا ستور" : "Tesla Store"}
        </span>
        <span id="home-tesla-description" className="home-card-muted mt-1 block text-xs leading-relaxed sm:text-sm">
          {ar ? "تسوّق أدوات الدراسة والإكسسوارات من متجر تيسلا." : "Explore study essentials and electronics from Tesla Store."}
        </span>
        <span id="home-tesla-action" className="mt-2 inline-flex items-center gap-1 text-xs font-black">
          {ar ? "تصفّح المتجر" : "Explore the store"}
          <ArrowUpRight aria-hidden="true" className={ar ? "size-4 -scale-x-100" : "size-4"} />
        </span>
      </span>
      <span className="relative min-w-0"><FeatureIcon3D icon={ShoppingBag} /></span>
    </a>
  );
}
