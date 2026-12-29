import { ArrowUpRight } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import bundlePhoto from "@/assets/tesla-student-bundle.webp";
import "./homeCards.css";

const TESLA_STUDENT_BUNDLE_URL = "https://www.instagram.com/p/Dg2Q4TElgHs/";

export default function HomeTeslaCard({ language }: { language: AppLanguage }) {
  const ar = language === "ar";
  return (
    <a
      href={TESLA_STUDENT_BUNDLE_URL}
      target="_blank"
      rel="noopener noreferrer"
      data-home-tone="tesla"
      dir={ar ? "rtl" : "ltr"}
      aria-labelledby="home-tesla-brand home-tesla-title"
      aria-describedby="home-tesla-description home-tesla-price"
      className="study-panel flex w-full items-center gap-3 p-3 text-start hover:border-primary/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:gap-5"
    >
      <img src={bundlePhoto} alt="" width={540} height={540} className="size-16 shrink-0 rounded-xl bg-white object-contain sm:size-20" loading="lazy" decoding="async" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span id="home-tesla-brand" className="text-xs font-bold text-muted-foreground">{ar ? "تيسلا ستور" : "Tesla Store"}</span>
          <span id="home-tesla-title" className="text-sm font-black sm:text-base">{ar ? "بكج الطلاب" : "Student Bundle"}</span>
          <bdi id="home-tesla-price" className="text-sm font-extrabold text-foreground">{ar ? "٣٠٬٠٠٠ د.ع" : "30,000 IQD"}</bdi>
        </span>
        <span id="home-tesla-description" className="mt-1 block text-xs leading-relaxed text-muted-foreground">
          {ar ? "كيبورد وماوس، ستاند دوّار، قلم جوكر وسماعة تايب سي أو ٣٫٥ ملم" : "Keyboard, mouse, rotating stand, Joker stylus and a USB-C or 3.5 mm headset"}
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-primary">
        <span className="hidden sm:inline">{ar ? "شوف البكج" : "View bundle"}</span>
        <ArrowUpRight aria-hidden="true" className={ar ? "size-5 -scale-x-100" : "size-5"} />
      </span>
    </a>
  );
}
