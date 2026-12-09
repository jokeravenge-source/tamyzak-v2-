import { ExternalLink, ScrollText } from "lucide-react";
import { formatMinisterialExamSource, getMinisterialExamSources, type ExamSource } from "@/lib/ministerialExamSource";

export function MinisterialExamSource({ question, language, verifiedSources }: { question: string; language: "ar" | "en"; verifiedSources?: readonly ExamSource[] }) {
  const sources = getMinisterialExamSources(question, verifiedSources);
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
              <li key={label} dir={language === "ar" ? "rtl" : "ltr"} className="rounded-2xl border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground">
                <span>{label}</span>
                {source.paperUrl && (
                  <a href={source.paperUrl} target="_blank" rel="noopener noreferrer"
                    aria-label={`${language === "ar" ? "افتح ورقة الامتحان" : "Open exam paper"}: ${label}`}
                    className="ms-2 inline-flex min-h-11 items-center gap-1 text-primary underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                    {language === "ar" ? "ورقة الامتحان" : "Exam paper"}
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                  </a>
                )}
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
