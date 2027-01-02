import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import HomeDailyReport from "./HomeDailyReport";
import { earnPointsTitle } from "./HomeEarnPoints";
import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { ChevronLeft, ChevronRight, GraduationCap, Zap } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import "./homeCards.css";

function getCardOffset(card: Element, start: number, rtl: boolean) {
  const bounds = card.getBoundingClientRect();
  return (rtl ? bounds.right : bounds.left) - start;
}

function getTrackStart(track: HTMLElement) {
  const style = getComputedStyle(track);
  const bounds = track.getBoundingClientRect();
  const rtl = style.direction === "rtl";
  const padding = parseFloat(rtl ? style.paddingRight : style.paddingLeft);
  const start = rtl ? bounds.right - padding : bounds.left + padding;
  return { start, rtl, style };
}

const promoClass = "home-illustrated-card group grid min-h-[8.5rem] grid-cols-[minmax(0,1fr)_37%] items-center gap-2 overflow-hidden rounded-[1.4rem] border px-3.5 py-3 text-start transition-colors focus-visible:!outline-offset-[-3px] sm:min-h-40 sm:gap-3 sm:px-5";

function PromoContent({ art, title, description }: { art: ReactElement; title: string; description?: string }) {
  return (
    <>
      <span className="min-w-0">
        <span className="home-promo-title block">{title}</span>
        {description && <span className="home-card-muted home-promo-description mt-1.5 block">{description}</span>}
      </span>
      {art}
    </>
  );
}

export default function HomeHighlights({ language, pointsGuideTitle, onOpenEarnPoints, onOpenPointsGuide, onOpenCourses, userId, authLoading, onOpenReport }: {
  language: AppLanguage;
  pointsGuideTitle: string;
  onOpenEarnPoints: () => void;
  onOpenPointsGuide: () => void;
  onOpenCourses: () => void;
  userId?: string | null;
  authLoading?: boolean;
  onOpenReport: () => void;
}) {
  const isRTL = language === "ar";
  const trackRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ index: 0, count: 4 });

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const wide = window.matchMedia("(min-width: 768px)");
    let frame = 0;

    const measure = () => {
      frame = 0;
      const count = track.children.length;
      const { start, rtl, style } = getTrackStart(track);
      let index = 0;
      let nearest = Infinity;
      for (const [candidate, card] of Array.from(track.children).entries()) {
        const distance = Math.abs(getCardOffset(card, start, rtl));
        if (distance < nearest) {
          nearest = distance;
          index = candidate;
        }
      }
      if (wide.matches || !track.clientWidth || !count) {
        track.style.removeProperty("--highlight-height");
      } else {
        const cardHeight = track.children[index].getBoundingClientRect().height;
        const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
        track.style.setProperty("--highlight-height", `${Math.ceil(cardHeight + padding)}px`);
      }
      setPosition((current) => current.index === index && current.count === count ? current : { index, count });
    };

    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(measure); };
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    const watchCards = () => {
      resize?.disconnect();
      resize?.observe(track);
      for (const card of track.children) resize?.observe(card);
    };
    const changes = new MutationObserver(() => {
      watchCards();
      schedule();
    });
    changes.observe(track, { childList: true });
    watchCards();
    measure();
    track.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      changes.disconnect();
      resize?.disconnect();
      track.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.cancelAnimationFrame(frame);
    };
  }, [language]);

  const showCard = (index: number) => {
    const track = trackRef.current;
    const card = track?.children[index];
    if (!track || !card) return;
    const { start, rtl } = getTrackStart(track);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: track.scrollLeft + getCardOffset(card, start, rtl), behavior: reduceMotion ? "auto" : "smooth" });
  };

  const Direction = isRTL ? ChevronLeft : ChevronRight;
  return (
    <section className="min-w-0" aria-labelledby="home-highlights-title">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 id="home-highlights-title" className="study-title">{isRTL ? "مختارات تميّزك" : "Tamayzak highlights"}</h2>
        <span className="home-secondary-copy flex shrink-0 items-center gap-1 text-xs font-semibold md:hidden">
          {isRTL ? "اسحب للمزيد" : "Swipe for more"}<Direction aria-hidden="true" className="size-4" />
        </span>
      </div>
      <div
        ref={trackRef}
        className={`-mx-3 flex h-[var(--highlight-height,auto)] min-w-0 snap-x snap-mandatory items-start gap-2.5 overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-px-3 px-3 pb-2 pt-0.5 [scrollbar-width:none] md:mx-0 md:grid md:h-auto ${position.count === 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3"} md:items-stretch md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden [&>*]:min-w-0 [&>*]:shrink-0 [&>*]:basis-[88%] [&>*]:snap-start [&>*]:snap-always [&>*:last-child]:snap-end`}
        role="group"
        aria-label={isRTL ? "مختارات تميّزك" : "Tamayzak highlights"}
      >
        <button type="button" id="earnPoints-details-trigger" data-home-tone="points" dir={isRTL ? "rtl" : "ltr"} onClick={onOpenEarnPoints} className={promoClass} aria-label={earnPointsTitle(language)}>
          <PromoContent art={<FeatureIcon3D icon={Zap} />} title={earnPointsTitle(language)}
            description={isRTL ? "اجمع نقاطك وساعد بيتك يصعد بالترتيب" : "Earn points and help your house climb the rankings"} />
        </button>
        <button type="button" data-home-tone="schedule" onClick={onOpenCourses} className={promoClass}>
          <PromoContent art={<FeatureIcon3D icon={GraduationCap} />} title={isRTL ? "دورات تميّزك" : "Tamayzak Courses"}
            description={isRTL ? "اختَر موادك وثبّت جدول امتحاناتك" : "Choose your subjects and confirm your exam plan"} />
        </button>
        <button type="button" id="points-details-trigger" data-home-tone="points" onClick={onOpenPointsGuide} className={promoClass} aria-label={pointsGuideTitle}>
          <PromoContent
            art={
              <FeatureIcon3D icon={Zap} />
            }
            title={pointsGuideTitle}
            description={isRTL ? "تعرف على النقاط والمراتب والمكافآت" : "Learn points, ranks and rewards"}
          />
        </button>
        <HomeDailyReport language={language} userId={userId} authLoading={authLoading} onOpen={onOpenReport} highlightClassName={promoClass} />

      </div>
      <div className="-mb-2 -mt-1 flex justify-center md:hidden" role="group" aria-label={isRTL ? "اختيار بطاقة" : "Choose a highlight card"}>
        {Array.from({ length: position.count }, (_, index) => (
          <button
            type="button"
            key={index}
            aria-label={isRTL ? `عرض البطاقة ${index + 1} من ${position.count}` : `Show card ${index + 1} of ${position.count}`}
            aria-current={index === position.index ? "true" : undefined}
            className="grid size-11 place-items-center rounded-full"
            onClick={() => showCard(index)}
          >
            <span aria-hidden="true" className={`h-1.5 rounded-full motion-safe:transition-[width,background-color] ${index === position.index ? "w-4 bg-primary" : "w-1.5 bg-border"}`} />
          </button>
        ))}
      </div>
    </section>
  );
}
