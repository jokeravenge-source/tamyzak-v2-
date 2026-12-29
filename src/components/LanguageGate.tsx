import { ArrowLeft, ArrowRight } from "lucide-react";
import MutamayizMascot from "@/components/MutamayizMascot";
import { safeLocalStorage } from "@/lib/safeStorage";
import StudentTour from "./StudentTour";

export type AppLanguage = "ar" | "en";
export const LANGUAGE_STORAGE_KEY = "app_language_v1";

export const LanguageGate = ({ onSelect, showWelcome = true }: {
  onSelect: (language: AppLanguage) => void;
  showWelcome?: boolean;
}) => {
  const chooseLanguage = (language: AppLanguage) => {
    safeLocalStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    onSelect(language);
  };

  // App mounts the welcome gate only when there is no saved interface language.
  if (showWelcome) return <StudentTour onFinish={chooseLanguage} />;

  return (
    <main className="tmz-home grid min-h-[100dvh] place-items-center p-4">
      <section aria-labelledby="tamayzak-language-question" className="w-full max-w-md rounded-3xl border border-border bg-card p-6 text-center shadow-lg shadow-primary/10">
        <MutamayizMascot className="mx-auto mb-5 size-24" />
        <h1 lang="ar" dir="rtl" id="tamayzak-language-question" className="text-2xl font-bold">تحب تستخدم تميّزك بأي لغة؟</h1>
        <p lang="en" dir="ltr" className="mt-2 text-muted-foreground">Which language would you like to use?</p>
        <div dir="ltr" className="mt-6 grid grid-cols-2 gap-3">
          {([{ code: "ar", title: "العربية", dir: "rtl", Icon: ArrowLeft },
             { code: "en", title: "English", dir: "ltr", Icon: ArrowRight }] as const).map(({ code, title, dir, Icon }) => (
            <button key={code} type="button" lang={code} dir={dir} onClick={() => chooseLanguage(code)}
              className="flex min-h-14 items-center justify-between gap-2 rounded-xl border border-primary/35 bg-background px-3 font-bold text-foreground hover:border-primary hover:bg-primary/10">
              {title}<Icon aria-hidden="true" className="size-4 text-primary" />
            </button>
          ))}
        </div>
        <a href="/malazam/" className="mt-4 block rounded-xl bg-primary/5 p-3 text-sm font-bold text-primary">
          <span lang="ar" dir="rtl">تصفح ملازم السادس العلمي 2027</span>
          <span lang="en" dir="ltr" className="mt-1 block">Browse the study booklet library</span>
        </a>
      </section>
    </main>
  );
};
