import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, Atom } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";

const ClassicPhysicsActivities = lazy(() => import("./ClassicPhysicsActivities"));
const labPath = "/physics-lab-3d/index.html";

const copy = {
  ar: {
    back: "رجوع",
    title: "أنشطة الفيزياء",
    options: "عرض الأنشطة",
    lab: "المختبر ثلاثي الأبعاد",
    classic: "أنشطة تميّزك",
    loading: "جارٍ تحميل الأنشطة…",
    unavailable: "تعذّر تحميل المختبر.",
    open: "افتح المختبر بصفحة مستقلة",
  },
  en: {
    back: "Back",
    title: "Physics Activities",
    options: "Activity view",
    lab: "3D Lab (Arabic)",
    classic: "Tamayzak Activities",
    loading: "Loading activities…",
    unavailable: "The lab could not load.",
    open: "Open the lab in a separate page",
  },
} as const;

function PhysicsLab({ language }: { language: AppLanguage }) {
  const t = copy[language];
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;

      if (event.data?.type === "physics-lab:resize") {
        const nextHeight = event.data.height;
        if (Number.isSafeInteger(nextHeight) && nextHeight > 0) setHeight(nextHeight);
      }
      if (event.data?.type === "physics-lab:scroll-to-top") {
        frame.current?.scrollIntoView({ block: "start" });
      }
    }

    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);

  return (
    <section aria-label={t.lab} className="relative overflow-hidden rounded-3xl border border-border bg-card">
      {!height && !failed && (
        <p role="status" className="absolute inset-x-0 top-0 p-5 text-center text-sm text-muted-foreground">
          {t.loading}
        </p>
      )}
      {failed ? (
        <div className="space-y-2 p-5 text-sm">
          <p role="status">{t.unavailable}</p>
          <a href={labPath} target="_blank" rel="noreferrer" className="font-bold text-primary underline underline-offset-4">
            {t.open}
          </a>
        </div>
      ) : (
        <iframe
          ref={frame}
          src={`${labPath}?embedded=1`}
          title={t.lab}
          lang="ar"
          className="block w-full scroll-mt-3 border-0"
          style={{ height: height || 480, visibility: height ? "visible" : "hidden" }}
          onLoad={(event) => {
            const lab = event.currentTarget.contentDocument;
            if (!lab?.documentElement.classList.contains("lab-embedded")) {
              setFailed(true);
            } else {
              setHeight(Math.ceil(lab.body.getBoundingClientRect().height));
            }
          }}
        />
      )}
    </section>
  );
}

export default function PhysicsActivities({ language, onBack }: { language: AppLanguage; onBack: () => void }) {
  const isRTL = language === "ar";
  const t = copy[language];
  const [view, setView] = useState<"lab" | "classic">(isRTL ? "lab" : "classic");

  return (
    <main dir={isRTL ? "rtl" : "ltr"} className="min-h-screen bg-background pb-28">
      <div className="mx-auto max-w-7xl px-3 pt-5 sm:px-6">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label={t.back}
              title={t.back}
              onClick={onBack}
              className="grid size-11 shrink-0 place-items-center rounded-2xl border border-border bg-card hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className={`size-5 ${isRTL ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            <div data-home-tone="subjectsHub" className="home-surface-card w-11 shrink-0 rounded-2xl border p-1">
              <FeatureIcon3D icon={Atom} />
            </div>
            <h1 className="text-lg font-black tracking-tight text-foreground sm:text-2xl">{t.title}</h1>
          </div>

          <div role="group" aria-label={t.options} className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-border bg-card p-1 sm:w-auto">
            {(["lab", "classic"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === view}
                onClick={() => setView(option)}
                className="min-h-11 rounded-xl px-3 text-sm font-bold text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {t[option]}
              </button>
            ))}
          </div>
        </header>

        {view === "lab" ? <PhysicsLab language={language} /> : (
          <Suspense fallback={<p role="status" className="p-5 text-sm text-muted-foreground">{t.loading}</p>}>
            <ClassicPhysicsActivities language={language} />
          </Suspense>
        )}
      </div>
    </main>
  );
}
