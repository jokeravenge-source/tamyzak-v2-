import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, BadgeCheck, BookOpen, Check, Crown, Gift, Instagram, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useSubscription } from "@/hooks/useSubscription";
import { PremiumBadge } from "@/components/PremiumBadge";
import type { AppLanguage } from "@/components/LanguageGate";
import { PREMIUM_INSTAGRAM_URL } from "@/lib/premium";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TESLA_STORE_URL } from "@/lib/storeLinks";
import PremiumPointsRedemption from "@/components/PremiumPointsRedemption";
import PremiumPromoCodeForm from "@/components/PremiumPromoCodeForm";
import { STUDENT_PREMIUM_PLANS } from "../../supabase/functions/_shared/student-premium-plans";

const copy = {
  en: {
    back: "Back",
    badge: "Premium",
    title: "Unlock Premium",
    subtitle: "More tools for studying and practising with AI, plus extras from Tamayzak.",
    plans: "Choose a Premium plan",
    currency: "IQD",
    oneTime: "Same Premium benefits. One-time payment, no automatic renewal.",
    instructions: (plan: string) => `Tell @s_o_v_e0 you want the ${plan.toLowerCase()} plan on Instagram. We activate it after confirming payment.`,
    cta: "Contact on Instagram",
    active: "You're a Premium member",
    activeDesc: "Enjoy unlimited AI and your premium perks.",
    included: "What's included in Premium?",
    appearance: "Customisation",
    study: "Study tools",
    ai: "AI tools",
    extras: "Extras",
    tesla: "Tesla Store discount",
    teslaAction: "Contact Tesla Store on Instagram",
    features: {
      appearance: ["Animated Premium badge next to your name", "Exclusive character styles and royal crown accessory"],
      study: ["Physics laws and organic chemical equations", "English essays, gap-fill exercises and verb forms", "Arabic poetry and Islamic studies tools"],
      ai: ["Generate questions and exams, and grade written answers", "Audio tutor, notes from video, mind maps and text-to-video", "Solve physics problems and generate similar examples", "Mutamayiz without the free-plan credit limit", "Review more than one image a day with Your Paper Speaks"],
    },
  },
  ar: {
    back: "رجوع",
    badge: "بريميوم",
    title: "افتح ميزات البريميوم",
    subtitle: "أدوات أكثر للدراسة والتدريب بالذكاء الاصطناعي، ومزايا إضافية من تميّزك.",
    plans: "اختَر باقة بريميوم",
    currency: "د.ع",
    oneTime: "نفس ميزات بريميوم بالباقتين. دفعة وحدة بدون تجديد تلقائي.",
    instructions: (plan: string) => `راسل @s_o_v_e0 على إنستغرام واذكر إنك تريد اشتراك ${plan}. نفعّله بعد تأكيد الدفع.`,
    cta: "تواصل للاشتراك عبر إنستغرام",
    active: "أنت عضو بريميوم",
    activeDesc: "استمتع بذكاء اصطناعي غير محدود ومميزاتك البريميوم.",
    included: "شنو يشمل بريميوم؟",
    appearance: "التخصيص",
    study: "أدوات الدراسة",
    ai: "الذكاء الاصطناعي",
    extras: "مزايا إضافية",
    tesla: "خصم على تسلا ستور",
    teslaAction: "تواصل ويّا تسلا ستور على إنستغرام",
    features: {
      appearance: ["شارة بريميوم متحركة بجانب اسمك", "أزياء حصرية للشخصية وتاج ملكي"],
      study: ["قوانين الفيزياء ومعادلات الكيمياء العضوية", "إنشاءات الإنكليزي والإسقاطات وتصريف الأفعال", "أدوات قصائد العربي والتربية الإسلامية"],
      ai: ["توليد الأسئلة والامتحانات وتصحيح الإجابات الكتابية", "المعلّم الصوتي وملاحظات الفيديو والخريطة الذهنية والنص إلى فيديو", "حل مسائل الفيزياء وتوليد مسائل مشابهة", "متميّز بدون سقف الرصيد الخاص بالخطة المجانية", "مراجعة أكثر من صورة باليوم بـ«ورقتك تحچي»"],
    },
  },
} as const;

const benefitTabs = [
  { id: "appearance", icon: BadgeCheck, tone: "challenge" },
  { id: "study", icon: BookOpen, tone: "quick-study" },
  { id: "ai", icon: Sparkles, tone: "continue" },
  { id: "extras", icon: Gift, tone: "premium" },
] as const;

export default function Premium({ language, onBack }: { language: AppLanguage; onBack: () => void }) {
  const t = copy[language];
  const { isPremium, loading: subLoading, premiumExpiresAt, userId } = useSubscription();
  const [planId, setPlanId] = useState<(typeof STUDENT_PREMIUM_PLANS)[number]["id"]>("weekly");
  const selectedPlan = STUDENT_PREMIUM_PLANS.find(plan => plan.id === planId)!;
  const amountFormat = new Intl.NumberFormat(language === "ar" ? "ar-IQ" : "en-GB");

  useEffect(() => {
    if (subLoading) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("premium") === "success") {
      if (isPremium) toast.success(language === "ar" ? "🎉 مرحباً بك في البريميوم!" : "🎉 Welcome to Premium!");
      const url = new URL(window.location.href);
      url.searchParams.delete("premium");
      window.history.replaceState({}, "", url.toString());
    }
  }, [language, subLoading, isPremium]);

  return (
    <main className="min-h-screen bg-background px-4 pb-32 pt-3 md:pt-8" dir={language === "ar" ? "rtl" : "ltr"}>
      <section className="mx-auto max-w-lg space-y-4">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.back}
          className="grid size-11 place-items-center rounded-full border border-border bg-card text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ArrowLeft className={`size-5 ${language === "ar" ? "rotate-180" : ""}`} />
        </button>

        <header data-home-tone="premium" className="home-illustrated-card flex items-center justify-between gap-4 rounded-[1.65rem] border p-4 text-white sm:p-5">
          <div className="min-w-0">
            <h1 className="text-2xl font-black leading-snug sm:text-3xl">{t.title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-white/95">{t.subtitle}</p>
          </div>
          <span className="block w-16 shrink-0 sm:w-[4.5rem]"><FeatureIcon3D icon={Crown} /></span>
        </header>

        <div className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
          {!subLoading && !isPremium && (
            <fieldset className="relative mb-6">
              <legend className="mb-3 text-lg font-bold">{t.plans}</legend>
              <div className="grid grid-cols-1 gap-2 min-[350px]:grid-cols-2">
                {STUDENT_PREMIUM_PLANS.map((plan) => (
                  <label key={plan.id} className="relative cursor-pointer">
                    <input
                      className="peer sr-only"
                      type="radio"
                      name="student-premium-plan"
                      value={plan.id}
                      checked={plan.id === planId}
                      onChange={() => setPlanId(plan.id)}
                    />
                    <span className="flex min-h-24 flex-col justify-center gap-1 rounded-2xl border border-border bg-card/80 px-3 py-3 peer-checked:border-amber-500 peer-checked:bg-amber-500/15 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary sm:px-4">
                      <span className="text-sm font-bold">{plan.name[language]}<span className="ms-1 text-xs text-muted-foreground">· {plan.term[language]}</span></span>
                      <span className="whitespace-nowrap text-2xl font-black">{amountFormat.format(plan.amountIqd)} <span className="text-sm font-medium">{t.currency}</span></span>
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">{t.oneTime}</p>
            </fieldset>
          )}

          {subLoading ? (
            <div className="h-12 rounded-xl bg-background/40 animate-pulse" />
          ) : isPremium ? (
            <><div className="relative rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-center">
              <div className="inline-flex mb-2"><PremiumBadge size="md" /></div>
              <p className="font-semibold text-foreground">{t.active}</p>
              <p className="text-xs text-muted-foreground mt-1">{t.activeDesc}</p>
              {premiumExpiresAt && <p className="mt-2 text-sm font-bold">{language === "ar" ? "صالح لغاية" : "Valid until"} {new Date(premiumExpiresAt).toLocaleString(language === "ar" ? "ar-IQ" : "en-GB", { timeZone: "Asia/Baghdad" })} {language === "ar" ? "بتوقيت بغداد" : "Baghdad time"}</p>}
            </div><PremiumPromoCodeForm language={language} /></>
          ) : (
            <div className="space-y-2">
              <PremiumPromoCodeForm language={language} />
              <a
                href={PREMIUM_INSTAGRAM_URL}
                aria-describedby="premium-manual-activation"
                target="_blank"
                rel="noopener noreferrer"
                className="relative inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-foreground bg-card font-bold text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Instagram className="w-4 h-4" />{t.cta}
              </a>
              <p id="premium-manual-activation" className="text-xs text-center text-muted-foreground">{t.instructions(selectedPlan.name[language])}</p>
            </div>
          )}
        </div>

        <section aria-labelledby="premium-benefits-title" className="pt-2">
          <h2 id="premium-benefits-title" className="mb-3 text-xl font-black">{t.included}</h2>
          <Tabs defaultValue="ai" dir={language === "ar" ? "rtl" : "ltr"}>
            <TabsList aria-labelledby="premium-benefits-title" className="grid h-auto w-full grid-cols-2 gap-1 rounded-[1.25rem] border border-border bg-secondary/50 p-1">
              {benefitTabs.map(({ id, icon: Icon, tone }) => (
                <TabsTrigger key={id} value={id} data-home-tone={tone} className="min-h-11 gap-1.5 rounded-[1rem] px-1 text-xs font-bold sm:gap-2 sm:text-sm data-[state=active]:bg-[var(--home-card-swatch)] data-[state=active]:text-white">
                  <Icon className="size-4 shrink-0" aria-hidden="true" />{t[id]}
                </TabsTrigger>
              ))}
            </TabsList>
            {benefitTabs.map(({ id, icon: Icon, tone }) => (
              <TabsContent key={id} value={id} className="mt-3">
                {id === "extras" ? (
                  <a
                    href={TESLA_STORE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${t.tesla} · ${t.teslaAction}`}
                    className="group flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2 text-sm font-bold text-foreground transition hover:bg-secondary/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span data-home-tone="premium" className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--home-card-swatch)] text-white"><Gift className="size-4" aria-hidden="true" /></span>
                    <span>{t.tesla}</span>
                    <ArrowUpRight className="ms-auto size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </a>
                ) : (
                  <div data-home-tone={tone} className="home-illustrated-card rounded-3xl border p-4 text-white sm:p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-lg font-black">{t[id]}</h3>
                      <span className="block w-14 shrink-0"><FeatureIcon3D icon={Icon} /></span>
                    </div>
                    <ul className="mt-2 divide-y divide-white/20">
                      {t.features[id].map(feature => (
                        <li key={feature} className="flex items-center gap-2 py-2.5 text-sm leading-relaxed">
                          <Check className="size-4 shrink-0" aria-hidden="true" />{feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </section>

        {userId && <PremiumPointsRedemption key={userId} language={language} userId={userId} />}
      </section>
    </main>
  );
}
