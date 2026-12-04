import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import HomeDailyReport from "./HomeDailyReport";
import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { ChevronLeft, ChevronRight, Copy, Crown, Timer, Trophy, Zap } from "lucide-react";
import { toast } from "sonner";
import type { AppLanguage } from "@/components/LanguageGate";
import { STUDENT_PREMIUM_PLANS } from "../../../supabase/functions/_shared/student-premium-plans";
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
const FRENCH_COURSE_TELEGRAM_USERNAME = "@xMoha19";

function PromoContent({ art, title, description }: { art: ReactElement; title: string; description?: string }) {
  return (
    <>
      <span className="min-w-0">
        <span className="block text-[clamp(1.125rem,5.4vw,1.625rem)] font-black leading-snug tracking-tight">{title}</span>
        {description && <span className="home-card-muted mt-1.5 block text-[13px] leading-relaxed sm:text-sm">{description}</span>}
      </span>
      {art}
    </>
  );
}

export default function HomeHighlights({ language, onOpenPremium, pointsGuideTitle, onOpenPointsGuide, quickStudyTitle, onOpenQuickStudy, userId, authLoading, onOpenReport, onOpenExcellenceLeague }: {
  language: AppLanguage;
  onOpenPremium: () => void;
  pointsGuideTitle: string;
  onOpenPointsGuide: () => void;
  quickStudyTitle: string;
  onOpenQuickStudy: () => void;
  userId?: string | null;
  authLoading?: boolean;
  onOpenReport: () => void;
  onOpenExcellenceLeague?: () => void;
}) {
  const isRTL = language === "ar";
  const trackRef = useRef<HTMLDivElement>(null);
  const telegramUsernameRef = useRef<HTMLElement>(null);
  const [position, setPosition] = useState({ index: 0, count: onOpenExcellenceLeague ? 6 : 5 });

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
  }, [language, Boolean(onOpenExcellenceLeague)]);

  const showCard = (index: number) => {
    const track = trackRef.current;
    const card = track?.children[index];
    if (!track || !card) return;
    const { start, rtl } = getTrackStart(track);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: track.scrollLeft + getCardOffset(card, start, rtl), behavior: reduceMotion ? "auto" : "smooth" });
  };

  const Direction = isRTL ? ChevronLeft : ChevronRight;
  const premiumTitle = isRTL ? "اشتراك بريميوم" : "Premium subscription";
  const amount = new Intl.NumberFormat(isRTL ? "ar-IQ" : "en-GB");
  const weeklyPrice = amount.format(STUDENT_PREMIUM_PLANS[0].amountIqd);
  const monthlyPrice = amount.format(STUDENT_PREMIUM_PLANS[1].amountIqd);
  const premiumPrices = isRTL
    ? `أسبوعي ${weeklyPrice} د.ع · شهري ${monthlyPrice} د.ع`
    : `Weekly ${weeklyPrice} IQD · Monthly ${monthlyPrice} IQD`;
  const frenchTitle = isRTL ? "دورة اللغة الفرنسية" : "French course";
  const frenchTeacher = isRTL ? "أ. محمد علي الكناني" : "Mohammed Ali Al-Kinani";
  const currency = isRTL ? "د.ع" : "IQD";
  const frenchPrice = `${amount.format(100_000)} ${currency}`;
  const frenchOriginalPrice = amount.format(300_000);
  const copyUsernameLabel = isRTL ? "نسخ المعرّف" : "Copy handle";

  const copyTelegramUsername = async () => {
    try {
      await navigator.clipboard.writeText(FRENCH_COURSE_TELEGRAM_USERNAME);
    } catch {
      const username = telegramUsernameRef.current;
      const selection = window.getSelection();
      let copied = false;
      if (username && selection) {
        const range = document.createRange();
        range.selectNodeContents(username);
        selection.removeAllRanges();
        selection.addRange(range);
        try {
          copied = document.execCommand("copy");
        } catch {
          // Keep the username selected for manual copying.
        }
      }
      if (!copied) {
        toast.error(isRTL ? "انسخ المعرّف الظاهر بالكارت يدويًا" : "Select and copy the username on the card manually.");
        return;
      }
      selection?.removeAllRanges();
    }
    toast.success(isRTL ? "اننسخ المعرّف. ابحث عنه بتليغرام" : "Username copied. Search for it in Telegram.");
  };

  return (
    <section className="mb-3 min-w-0" aria-labelledby="home-highlights-title">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h2 id="home-highlights-title" className="text-lg font-black leading-snug tracking-tight sm:text-2xl">{isRTL ? "مختارات تميّزك" : "Tamayzak highlights"}</h2>
        <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-muted-foreground md:hidden">
          {isRTL ? "اسحب للمزيد" : "Swipe for more"}<Direction aria-hidden="true" className="size-4" />
        </span>
      </div>
      <div
        ref={trackRef}
        className="-mx-3 flex h-[var(--highlight-height,auto)] min-w-0 snap-x snap-mandatory items-start gap-2.5 overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-px-3 px-3 pb-2 pt-0.5 [scrollbar-width:none] md:mx-0 md:grid md:h-auto md:grid-cols-2 xl:grid-cols-3 md:items-stretch md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden [&>*]:min-w-0 [&>*]:shrink-0 [&>*]:basis-[88%] [&>*]:snap-start [&>*]:snap-always [&>*:last-child]:snap-end"
        role="group"
        aria-label={isRTL ? "عروض تميّزك" : "Tamayzak highlights"}
      >
        <article
          aria-labelledby="home-french-offer-title"
          aria-describedby="home-french-offer-details"
          data-home-tone="french-offer"
          className={promoClass}
        >
          <span className="min-w-0">
            <span id="home-french-offer-title" className="block text-base font-black leading-tight">{frenchTitle}</span>
            <span className="home-card-muted mt-1 block text-xs font-semibold leading-snug">{frenchTeacher}</span>
            <span id="home-french-offer-details" className="home-card-muted mt-1 block text-[11px] leading-snug">
              {isRTL ? "منهج كامل · امتحان إلكتروني" : "Full syllabus · Online exam"}
            </span>
            <span className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 leading-tight">
              <span className="whitespace-nowrap text-sm font-black">{frenchPrice}</span>
              <del className="text-[11px] font-semibold text-white/85">{frenchOriginalPrice}</del>
            </span>
            <bdi ref={telegramUsernameRef} dir="ltr" className="mt-1.5 block w-fit select-all text-xs font-bold">{FRENCH_COURSE_TELEGRAM_USERNAME}</bdi>
          </span>
          <div className="mx-auto grid w-full max-w-32 justify-items-center gap-2">
            <span className="w-12 sm:w-14"><FeatureIcon3D number={100} /></span>
            <button
              type="button"
              onClick={() => void copyTelegramUsername()}
              aria-label={`${copyUsernameLabel} ${FRENCH_COURSE_TELEGRAM_USERNAME}`}
              className="inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xl border border-white/30 bg-white/10 px-1 py-2 text-[11px] font-bold leading-tight text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:text-xs"
            >
              <Copy aria-hidden="true" className="size-3 shrink-0" />
              {copyUsernameLabel}
            </button>
          </div>
        </article>
        {onOpenExcellenceLeague && (
          <button type="button" data-home-tone="league" onClick={onOpenExcellenceLeague} className={promoClass} aria-label={isRTL ? "دوري المتميزين" : "Excellence League"}>
            <PromoContent art={<FeatureIcon3D icon={Trophy} />} title={isRTL ? "دوري المتميزين" : "Excellence League"} description={isRTL ? "كل ساعة دراسة ترفع ترتيب مدرستك" : "Every study hour lifts your school"} />
          </button>
        )}
        <button type="button" data-home-tone="premium" onClick={onOpenPremium} className={promoClass} aria-label={premiumTitle}>
          <PromoContent art={<FeatureIcon3D icon={Crown} />} title={premiumTitle} description={premiumPrices} />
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
        <button type="button" id="quickStudy-details-trigger" data-home-tone="quick-study" onClick={onOpenQuickStudy} className={promoClass} aria-label={quickStudyTitle}>
          <PromoContent
            art={
              <span aria-hidden="true" className="home-card-art mx-auto grid aspect-square w-full max-w-[5.25rem] place-items-center rounded-[1.3rem] motion-safe:transition-transform motion-safe:group-hover:scale-105">
                <Timer className="h-auto w-3/5" />
              </span>
            }
            title={quickStudyTitle}
            description={isRTL ? "اختار المادة والفصل وابدأ المراجعة" : "Choose a subject and chapter to review"}
          />
        </button>
        <HomeDailyReport language={language} userId={userId} authLoading={authLoading} onOpen={onOpenReport} highlightClassName={promoClass} />

      </div>
      <div className="flex justify-center md:hidden" role="group" aria-label={isRTL ? "اختيار بطاقة" : "Choose a highlight card"}>
        {Array.from({ length: position.count }, (_, index) => (
          <button
            type="button"
            key={index}
            aria-label={isRTL ? `عرض البطاقة ${index + 1} من ${position.count}` : `Show card ${index + 1} of ${position.count}`}
            aria-current={index === position.index ? "true" : undefined}
            className="grid size-8 !min-h-8 place-items-center rounded-full"
            onClick={() => showCard(index)}
          >
            <span aria-hidden="true" className={`h-1.5 rounded-full transition-[width,background-color] ${index === position.index ? "w-4 bg-primary" : "w-1.5 bg-border"}`} />
          </button>
        ))}
      </div>
    </section>
  );
}
