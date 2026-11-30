import { Instagram, ArrowUpRight } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import "./homeCards.css";

export const TAMAYZAK_INSTAGRAM_URL = "https://www.instagram.com/tamayzak/";

export default function HomeSocialCard({ language }: { language: AppLanguage }) {
  const ar = language === "ar";
  return (
    <a href={TAMAYZAK_INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" data-home-tone="social"
      aria-labelledby="home-social-title" aria-describedby="home-social-description"
      className="home-surface-card group flex min-h-[4.5rem] w-full min-w-0 items-center gap-3 rounded-[1.35rem] border px-3 py-3 text-start motion-safe:hover:-translate-y-0.5 sm:gap-4 sm:px-4">
      <span aria-hidden="true" className="home-card-art grid size-11 shrink-0 place-items-center rounded-xl">
        <Instagram className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span id="home-social-title" className="block text-sm font-black sm:text-base">{ar ? "تابع تميّزك على إنستغرام" : "Follow Tamayzak on Instagram"}</span>
        <span id="home-social-description" className="home-card-muted mt-0.5 block text-xs leading-relaxed"><bdi>@tamayzak</bdi> · {ar ? "آخر الأخبار والتحديثات" : "News and updates"}</span>
      </span>
      <span className="hidden shrink-0 text-xs font-bold min-[380px]:inline">{ar ? "تابعنا" : "Follow us"}</span>
      <ArrowUpRight aria-hidden="true" className={`size-4 shrink-0 ${ar ? "-scale-x-100" : ""}`} />
    </a>
  );
}
