import { useEffect, useState } from "react";
import { ArrowLeft, Check, Instagram } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useSubscription } from "@/hooks/useSubscription";
import { PremiumBadge } from "@/components/PremiumBadge";
import type { AppLanguage } from "@/components/LanguageGate";
import { PREMIUM_INSTAGRAM_URL } from "@/lib/premium";
import PremiumPointsRedemption from "@/components/PremiumPointsRedemption";
import PremiumPromoCodeForm from "@/components/PremiumPromoCodeForm";
import { STUDENT_PREMIUM_PLANS } from "../../supabase/functions/_shared/student-premium-plans";

const copy = {
  en: {
    back: "Back",
    badge: "Premium",
    title: "Unlock Premium",
    subtitle: "Unlimited AI everywhere, plus exclusive looks for your character.",
    plans: "Choose a Premium plan",
    currency: "IQD",
    oneTime: "Same Premium benefits. One-time payment, no automatic renewal.",
    instructions: (plan: string) => `Tell @s_o_v_e0 you want the ${plan.toLowerCase()} plan on Instagram. We activate it after confirming payment.`,
    cta: "Contact on Instagram",
    active: "You're a Premium member",
    activeDesc: "Enjoy unlimited AI and your premium perks.",
    features: [
      "Unlimited Al-Musahhih, MCQ Generator & Video to Notes",
      "Animated Premium badge next to your name",
      "Exclusive character styles & royal crown accessory",
    ],
  },
  ar: {
    back: "رجوع",
    badge: "بريميوم",
    title: "افتح ميزات البريميوم",
    subtitle: "استخدام غير محدود للذكاء الاصطناعي وأزياء حصرية لشخصيتك.",
    plans: "اختَر باقة بريميوم",
    currency: "د.ع",
    oneTime: "نفس ميزات بريميوم بالباقتين. دفعة وحدة بدون تجديد تلقائي.",
    instructions: (plan: string) => `راسل @s_o_v_e0 على إنستغرام واذكر إنك تريد اشتراك ${plan}. نفعّله بعد تأكيد الدفع.`,
    cta: "تواصل للاشتراك عبر إنستغرام",
    active: "أنت عضو بريميوم",
    activeDesc: "استمتع بذكاء اصطناعي غير محدود ومميزاتك البريميوم.",
    features: [
      "استخدام غير محدود لمدرّب المقالات ومولد الأسئلة وملاحظات الفيديو",
      "شارة بريميوم متحركة بجانب اسمك",
      "أزياء حصرية للشخصية وتاج ملكي",
    ],
  },
} as const;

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
    <main className="min-h-screen px-4 py-12 md:py-20 pb-32 relative overflow-hidden" dir={language === "ar" ? "rtl" : "ltr"}>
      <div className="pointer-events-none absolute -top-40 -left-40 w-[28rem] h-[28rem] rounded-full bg-amber-500/20 blur-3xl animate-float motion-reduce:animate-none" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-[28rem] h-[28rem] rounded-full bg-yellow-300/20 blur-3xl animate-float motion-reduce:animate-none" style={{ animationDelay: "2s" }} />

      <button
        onClick={onBack}
        aria-label={t.back}
        className="absolute top-6 left-6 z-20 w-11 h-11 rounded-full border border-white/10 bg-secondary/60 backdrop-blur flex items-center justify-center text-muted-foreground hover:text-foreground transition"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>

      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 max-w-lg mx-auto"
      >
        <div className="text-center mb-8">
          <div className="inline-flex mb-4"><PremiumBadge size="lg" label={t.badge} /></div>
          <h1 className="text-4xl md:text-5xl font-bold gradient-text mb-3">{t.title}</h1>
          <p className="text-muted-foreground">{t.subtitle}</p>
        </div>

        {userId && <div className="mb-5"><PremiumPointsRedemption key={userId} language={language} userId={userId} /></div>}

        <motion.div
          whileHover={{ y: -4 }}
          className="relative rounded-3xl border border-amber-400/40 bg-gradient-to-br from-amber-500/10 via-secondary/60 to-yellow-300/10 backdrop-blur-xl p-8 overflow-hidden shadow-[0_20px_60px_-20px_rgba(251,191,36,0.4)]"
        >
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

          <ul className="relative space-y-3 mb-8">
            {t.features.map((f, i) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + i * 0.07 }}
                className="flex items-start gap-3 text-sm"
              >
                <div className="w-5 h-5 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3 text-amber-500" strokeWidth={3} />
                </div>
                <span className="text-foreground/90">{f}</span>
              </motion.li>
            ))}
          </ul>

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
                className="relative w-full h-12 rounded-xl font-bold text-slate-950 inline-flex items-center justify-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                style={{
                  background: "linear-gradient(110deg, #f59e0b, #fbbf24, #f59e0b)",
                  boxShadow: "0 10px 30px -10px rgba(251, 191, 36, 0.6)",
                }}
              >
                <Instagram className="w-4 h-4" />{t.cta}
              </a>
              <p id="premium-manual-activation" className="text-xs text-center text-muted-foreground">{t.instructions(selectedPlan.name[language])}</p>
            </div>
          )}
        </motion.div>

      </motion.section>
    </main>
  );
}
