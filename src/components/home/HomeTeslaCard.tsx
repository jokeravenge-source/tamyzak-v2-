import { ArrowUpRight, Zap } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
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
      className="home-surface-card home-tesla-preview group block w-full min-w-0 overflow-hidden rounded-[1.4rem] border p-3 text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:hover:-translate-y-0.5 sm:p-4"
    >
      <span className="flex min-w-0 flex-wrap items-center justify-between gap-2 px-0.5 pb-3">
        <span className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center [&>*]:scale-75">
            <FeatureIcon3D icon={Zap} />
          </span>
          <span id="home-tesla-brand" className="text-sm font-extrabold">{ar ? "تيسلا ستور" : "Tesla Store"}</span>
        </span>
        <bdi id="home-tesla-price" className="rounded-full border border-[#E6BEC0] bg-[#FBE8E7] px-3 py-1 text-sm font-black text-[#961222]">
          {ar ? "٣٠٬٠٠٠ د.ع" : "30,000 IQD"}
        </bdi>
      </span>
      <span className="grid min-w-0 grid-cols-1 gap-3 min-[360px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] sm:gap-4">
        <span className="block aspect-[4/3] overflow-hidden rounded-[1rem] bg-[#292629] sm:aspect-[16/10]">
          <img src={bundlePhoto} alt="" width={544} height={470} className="size-full object-cover object-center" loading="lazy" decoding="async" />
        </span>
        <span className="flex min-w-0 flex-col items-start justify-center gap-2 py-0.5">
          <span id="home-tesla-title" className="text-base font-black leading-snug sm:text-xl">
            {ar ? "بكج الطلاب" : "Student Bundle"}
          </span>
          <span id="home-tesla-description" className="block text-xs leading-relaxed text-[#5E5555] sm:text-sm">
            <span className="block">{ar ? "كيبورد وماوس، ستاند دوّار، قلم جوكر" : "Keyboard and mouse, rotating stand, Joker stylus"}</span>
            <span className="mt-1 block">{ar ? "سماعة واحدة: تايب سي أو ٣٫٥ ملم" : "One headset: USB-C or 3.5 mm"}</span>
          </span>
          <span className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#A21122] px-2.5 py-1.5 text-xs font-extrabold text-white">
            {ar ? "شوف البكج" : "View bundle"}
            <ArrowUpRight aria-hidden="true" className={`size-3.5 shrink-0 ${ar ? "-scale-x-100" : ""}`} />
          </span>
        </span>
      </span>
    </a>
  );
}
