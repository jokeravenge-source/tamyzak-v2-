import { ArrowLeft, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { studyVoicePausedMessage } from "../../supabase/functions/_shared/studyVoice";

export default function PausedVoiceTool({ title, language, onBack }: {
  title: string;
  language: "ar" | "en";
  onBack: () => void;
}) {
  const ar = language === "ar";
  return (
    <main dir={ar ? "rtl" : "ltr"} className="mx-auto max-w-2xl px-4 pb-28 pt-8 sm:px-6">
      <section className="rounded-[1.5rem] border border-border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
        <div data-home-tone="continue" className="mb-5 w-16"><FeatureIcon3D icon={Lock} /></div>
        <h1 className="text-2xl font-black">{title}</h1>
        <p className="mt-2 text-muted-foreground">{studyVoicePausedMessage[language]}</p>
        <Button type="button" onClick={onBack} variant="outline" className="mt-6 min-h-11">
          <ArrowLeft aria-hidden className={ar ? "rotate-180" : undefined} />
          {ar ? "رجوع" : "Back"}
        </Button>
      </section>
    </main>
  );
}
