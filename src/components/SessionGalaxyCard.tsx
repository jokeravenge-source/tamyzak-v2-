import { ChevronRight, Orbit, Sparkles } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";

export default function SessionGalaxyCard({ language, onOpen }: { language: AppLanguage; onOpen: () => void }) {
  const ar = language === "ar";
  return (
    <button type="button" data-home-tone="galaxy" onClick={onOpen}
      dir={ar ? "rtl" : "ltr"} aria-labelledby="sessions-galaxy-title" aria-describedby="sessions-galaxy-description"
      className="home-illustrated-card group relative isolate mt-5 grid w-full min-w-0 grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-3 overflow-hidden rounded-[1.45rem] border p-4 text-start motion-safe:transition-transform motion-safe:hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:grid-cols-[5.25rem_minmax(0,1fr)_auto] sm:gap-5 sm:p-5">
      <span aria-hidden="true" className="pointer-events-none absolute -end-16 -top-24 -z-10 size-56 rounded-full border-[24px] border-white/10" />
      <span aria-hidden="true" className="pointer-events-none absolute -end-6 -bottom-20 -z-10 size-48 rounded-full border border-white/15" />
      <FeatureIcon3D icon={Orbit} />
      <span className="min-w-0">
        <span className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-white/90">
          <Sparkles aria-hidden="true" className="size-3.5 shrink-0" />
          {ar ? "عالمك الخاص" : "Your own world"}
        </span>
        <span id="sessions-galaxy-title" className="block text-xl font-black leading-tight text-white sm:text-2xl">{ar ? "مجرة تميّزك" : "Study Galaxy"}</span>
        <span id="sessions-galaxy-description" className="home-card-muted mt-1.5 block break-words text-sm font-medium leading-relaxed">
          {ar ? "شوف كوكبك وابنِ عالمك من جلسات الدراسة المحفوظة." : "Visit your planet and build your world from saved study sessions."}
        </span>
      </span>
      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 sm:size-10">
        <ChevronRight aria-hidden="true" className={`size-4 text-white ${ar ? "rotate-180" : ""}`} />
      </span>
    </button>
  );
}
