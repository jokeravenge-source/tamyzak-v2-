import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, BookOpen, ChevronLeft, ChevronRight,
  Grid2X2, Layers, MessagesSquare, RefreshCw, ScrollText, Target, Timer, BookMarked } from "lucide-react";
import MutamayizMascot from "@/components/MutamayizMascot";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import "./studyDashboard.css";

const tools = {
  subjectsHub: ["المواد", "Subjects"],
  ministerialBank: ["الوزاريات", "Past exams"],
  malazam: ["بنك الملازم", "Booklets"],
  flashcards: ["البطاقات", "Flashcards"],
  mcqBank: ["بنك الأسئلة MCQ", "MCQ bank"],
  summaries: ["الملخصات", "Summaries"],
  notes: ["ملاحظاتي", "Notes"],
  mindmap: ["الخريطة الذهنية", "Mind map"],
  youtube: ["مشغّل يوتيوب", "YouTube player"],
  mistakes: ["أخطائي", "My mistakes"],
  ourCourses: ["دورات تميّزك", "Courses"],
  biologyDrawings: ["رسومات الأحياء", "Biology drawings"],
  todo: ["جدولي", "Schedule"],
} as const;
type Tool = keyof typeof tools;

type Props = {
  language: "ar" | "en";
  name: string;
  recentKeys: string[];
  available: (key: Tool) => boolean;
  open: (key: Tool) => void;
  highlights: ReactNode;
  dueCards: number;
  dueMistakes: number;
  topic?: string;
  onPractice: () => void;
  onDueCards: () => void;
  onReview: () => void;
  onQuick: () => void;
  onAsk: () => void;
  onAll: () => void;
  gift?: ReactNode;
};

export default function StudyDashboard({ language, name, recentKeys, available, open, highlights,
  dueCards, dueMistakes, topic, onPractice, onDueCards, onReview, onQuick, onAsk, onAll, gift }: Props) {
  const ar = language === "ar";
  const label = (key: Tool) => tools[key][ar ? 0 : 1];
  const number = (n: number) => n.toLocaleString(ar ? "ar-IQ" : "en");
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const Chevron = ar ? ChevronLeft : ChevronRight;
  const firstName = name.trim().split(/\s+/)[0];
  const last = recentKeys.find((key): key is Tool =>
    Object.prototype.hasOwnProperty.call(tools, key) && key !== "todo" && key !== "subjectsHub" && available(key as Tool));
  const canReview = available("mistakes");
  const savedCards = canReview && available("flashcards") && dueCards > 0;
  const focus = topic && available("mcqBank") ? topic : "";
  const shortcuts = [
    { key: "subjectsHub", Icon: BookOpen, tone: "subjectsHub" },
    { key: "malazam", Icon: BookMarked, tone: "malazam" },
    { key: "ministerialBank", Icon: ScrollText, tone: "points" },
    { key: "flashcards", Icon: Layers, tone: "challenge" },
  ] as const;
  const links = [
    ...shortcuts.filter(({ key }) => available(key)).map(({ key, Icon, tone }) => ({
      key, Icon, tone, title: label(key), action: key === "flashcards" && savedCards ? onDueCards : () => open(key),
    })),
    { key: "quick", Icon: Timer, title: ar ? "عندي ١٥ دقيقة" : "15-min review", tone: "quick-study", action: onQuick },
    { key: "more", Icon: Grid2X2, title: ar ? "كل الأدوات" : "All tools", tone: "more", action: onAll },
  ];
  const review = [
    ...(canReview ? [{ Icon: RefreshCw, tone: "mistakes", title: ar ? "راجع أخطاءك" : "Review mistakes",
      detail: dueMistakes > 0 ? (ar ? `المستحق اليوم • ${number(dueMistakes)}` : `${dueMistakes} due today`)
        : (ar ? "افتح سجل الأخطاء" : "Open your mistake history"), action: () => open("mistakes") }] : []),
    { Icon: Target, tone: "schedule", title: focus ? (ar ? "موضوع يحتاج مراجعة" : "Topic to practise")
      : (ar ? "مراجعة مقترحة" : "Suggested review"), detail: focus || (ar ? "اختَر أسئلة أو بطاقات للمراجعة" : "Choose questions or cards"),
      action: focus ? onPractice : onReview },
  ];
  return (
    <div className="study-start" dir={ar ? "rtl" : "ltr"}>
      <section className="study-hero" aria-labelledby="study-greeting" data-home-tone="continue">
        <div aria-hidden="true" className="study-orbit">
          <svg viewBox="0 0 200 200" className="absolute inset-0 size-full overflow-visible" fill="none">
            <g stroke="#c9f8ff" strokeOpacity=".46" transform="rotate(-26 100 100)">
              <ellipse cx="100" cy="100" rx="101" ry="58" />
              <ellipse cx="100" cy="100" rx="125" ry="80" opacity=".45" />
            </g>
            <g fill="#d4fcff">
              <path d="M34 29l3 10 10 3-10 3-3 10-3-10-10-3 10-3zM171 131l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" />
              <circle cx="139" cy="27" r="3"/><circle cx="46" cy="176" r="2"/><circle cx="12" cy="106" r="2"/>
            </g>
          </svg>
          <MutamayizMascot className="size-[75%]" />
        </div>
        <div className="relative me-[32%]">
          <h2 id="study-greeting" className="truncate text-2xl font-black leading-relaxed sm:text-3xl">
            {ar ? "هلا" : "Hi"}{firstName && <>{ar ? "، " : ", "}<bdi>{firstName}</bdi></>}!
          </h2>
          <p className="mt-1 text-sm font-semibold leading-relaxed text-blue-50 sm:text-base">
            {last ? <>{ar ? "آخر أداة دراسية" : "Last study tool"} · <bdi>{label(last)}</bdi></>
              : ar ? "جاهز لجلسة دراسة جديدة؟" : "Ready for a study session?"}
          </p>
        </div>
        <div className="relative mt-5 flex flex-wrap items-center gap-2 sm:gap-3">
          <button type="button" className="study-primary" onClick={() => last ? open(last) : available("subjectsHub") ? open("subjectsHub") : onAll()}>
            {last ? (ar ? "كمّل دراستك" : "Continue studying") : (ar ? "ابدأ دراستك" : "Start studying")}
            <Arrow aria-hidden="true" className="size-4" />
          </button>
          <button type="button" className="study-ask" onClick={onAsk}>
            <MessagesSquare aria-hidden="true" className="size-4" />{ar ? "اسأل متميّز" : "Ask متميّز"}
          </button>
        </div>
      </section>
      {highlights}
      <section aria-labelledby="home-shortcuts">
        <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
          <h2 className="study-title" id="home-shortcuts">{ar ? "وصول سريع" : "Quick access"}</h2>
          {gift}
        </div>
        <div className="study-shortcuts">
          {links.map(({ key, title, tone, Icon, action }) => (
            <button key={key} data-home-tone={tone} type="button" id={key === "quick" ? "quickStudy-details-trigger" : undefined}
              onClick={action} className="study-panel group flex min-w-0 flex-col items-center justify-start gap-3 px-1 py-3.5 text-center sm:py-4">
              <span className="study-glyph"><FeatureIcon3D icon={Icon} /></span>
              <span className="text-xs font-extrabold leading-relaxed sm:text-sm">{title}</span>
            </button>
          ))}
        </div>
      </section>
      <section aria-labelledby="home-review">
        <h2 className="study-title mb-3" id="home-review">{ar ? "ركّز بمراجعتك" : "Focus your review"}</h2>
        <div className="grid gap-2.5 sm:grid-flow-col sm:auto-cols-fr sm:gap-4">
          {review.map(({ title, detail, tone, Icon, action }) => (
            <button key={tone} data-home-tone={tone} type="button" className="study-panel group flex min-w-0 items-center gap-3 p-4 text-start" onClick={action}>
              <span className="study-glyph"><FeatureIcon3D icon={Icon} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold sm:text-base">{title}</span>
                <span className="mt-1 block break-words text-xs font-semibold leading-relaxed text-muted-foreground sm:text-sm">{detail}</span>
              </span>
              <Chevron aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
