import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, useReducedMotion } from "framer-motion";
import { Crown, Sparkles, Check, ArrowRight } from "lucide-react";
import { claimPremiumCelebration, premiumCelebrationReceipt } from "@/lib/premiumCelebration";
import { PREMIUM_ACCESS_CHANGED_EVENT } from "@/lib/premium";
import type { AppLanguage } from "./LanguageGate";

type Props = { language: AppLanguage; userId: string | null; isPremium: boolean; confirmed: boolean; loading: boolean; expiresAt: string | null; subscriptionId: string | null };
type Celebration = { userId: string; expiresAt: string | null };
const particles = Array.from({ length: 24 }, (_, i) => ({
  angle: i * Math.PI * 2 / 24,
  distance: 85 + (i % 4) * 31,
  color: ["#fbbf24", "#fde68a", "#fff7d6", "#d97706"][i % 4],
}));
export default function PremiumActivationCelebration({ language, userId, isPremium, confirmed, loading, expiresAt, subscriptionId }: Props) {
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const reduced = useReducedMotion();
  const ar = language === "ar";
  useEffect(() => {
    if (!userId || loading || !confirmed || !isPremium) return;
    const receipt = premiumCelebrationReceipt(expiresAt, subscriptionId);
    if (!receipt || !claimPremiumCelebration(userId, receipt)) return;
    setCelebration({ userId, expiresAt });
    // Refresh other mounted entitlement consumers after a remote activation.
    window.dispatchEvent(new Event(PREMIUM_ACCESS_CHANGED_EVENT));
  }, [userId, isPremium, confirmed, loading, expiresAt, subscriptionId]);
  useEffect(() => {
    if (!userId || (!loading && confirmed && !isPremium)) setCelebration(null);
  }, [userId, loading, confirmed, isPremium]);
  const open = !!celebration && celebration.userId === userId;
  const until = celebration?.expiresAt && Number.isFinite(Date.parse(celebration.expiresAt))
    ? new Intl.DateTimeFormat(ar ? "ar-IQ" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Baghdad" }).format(new Date(celebration.expiresAt))
    : null;
  return <Dialog.Root open={open} onOpenChange={value => { if (!value) setCelebration(null); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[240] bg-[#090611]/85 backdrop-blur-md" />
      <Dialog.Content dir={ar ? "rtl" : "ltr"} className="fixed inset-0 z-[241] grid place-items-center overflow-y-auto p-4 outline-none">
        <motion.section initial={reduced ? false : { opacity: 0, scale: .85, y: 24 }} animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 190, damping: 20 }} className="relative w-full max-w-sm overflow-hidden rounded-[2rem] border border-amber-300/40 bg-gradient-to-b from-[#302042] via-[#1e152d] to-[#100e1d] px-6 pb-7 pt-10 text-center text-white shadow-[0_0_80px_-15px_#fbbf2477]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_at_top,#fbbf2440,transparent_70%)]" />
          <div className="relative mx-auto grid size-36 place-items-center">
            {!reduced && particles.map((p, i) => <motion.span key={i} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 size-2 rounded-full" style={{ background: p.color }}
              initial={{ x: 0, y: 0, opacity: 0, scale: 0 }} animate={{ x: [0, Math.cos(p.angle) * p.distance], y: [0, Math.sin(p.angle) * p.distance], opacity: [0, 1, 0], scale: [0, 1.2, .4] }}
              transition={{ delay: .2 + i % 4 * .07, duration: 1.6, ease: "easeOut" }} />)}
            <motion.div initial={reduced ? false : { scale: .2, rotate: -24 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", damping: 11, stiffness: 160, delay: .12 }}
              className="relative grid size-28 place-items-center rounded-[2rem] border border-[#ffefb3] bg-gradient-to-br from-[#fff4c5] via-[#fbbf24] to-[#b45309] text-[#713f12] shadow-[0_0_40px_#fbbf2477,inset_0_2px_4px_#fff9]">
              <Crown className="size-16 drop-shadow-md" strokeWidth={1.8} aria-hidden="true" />
              <Sparkles className="absolute end-2 top-2 size-5 text-white" aria-hidden="true" />
            </motion.div>
          </div>
          <motion.div initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : .35 }}>
            <p className="mt-3 text-xs font-black tracking-[.22em] text-amber-200">TAMAYZAK PREMIUM</p>
            <Dialog.Title className="mt-3 text-3xl font-black leading-tight">{ar ? "أهلاً بيك بالبريميوم!" : "Welcome to Premium!"}</Dialog.Title>
            <Dialog.Description className="mt-3 text-sm leading-7 text-white/75">{ar ? "تم تفعيل اشتراكك بنجاح. أدواتك ومميزاتك الجديدة صارت جاهزة." : "Your membership is active. Your Premium tools and perks are ready."}</Dialog.Description>
            {until && <p className="mt-4 rounded-xl border border-amber-300/20 bg-white/5 p-3 text-xs text-amber-100"><Check className="me-1 inline size-4" />{ar ? "صالح لغاية" : "Valid until"} {until} · {ar ? "بتوقيت بغداد" : "Baghdad time"}</p>}
            <Dialog.Close asChild><button type="button" className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-300 to-yellow-500 px-4 font-black text-[#2c1807] focus-visible:ring-2 focus-visible:ring-amber-100">{ar ? "خل نبدي!" : "Let's get started"}<ArrowRight className={`size-4 ${ar ? "rotate-180" : ""}`} /></button></Dialog.Close>
          </motion.div>
        </motion.section>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
