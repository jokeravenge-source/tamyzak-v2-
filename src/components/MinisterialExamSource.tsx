import { ScrollText } from "lucide-react";
import { formatMinisterialExamSource, getMinisterialExamSources } from "@/lib/ministerialExamSource";

export function MinisterialExamSource({ question, language }: { question: string; language: "ar" | "en" }) {
  const sources = getMinisterialExamSources(question);
  const title = language === "ar" ? "سنة ودور الامتحان" : "Exam year and round";
  return (
    <div className="mt-3 space-y-1.5 text-start">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <ScrollText aria-hidden="true" className="size-3.5 shrink-0" />
        {title}
      </p>
      {sources.length ? (
        <ul aria-label={title} className="flex flex-wrap gap-1.5">
          {sources.map((source) => {
            const label = formatMinisterialExamSource(source, language);
            return (
              <li key={label} dir={language === "ar" ? "rtl" : "ltr"} className="rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground">
                {label}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">
          {language === "ar" ? "ما متوفّر توثيق للسنة والدور معاً." : "A documented year and round are not available."}
        </p>
      )}
    </div>
  );
}
