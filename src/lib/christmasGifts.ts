import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { POINT_AWARD, type PointAward } from "./pointAwards";
import { COMPANION_SESSION_SAVED, type CompanionSessionSave } from "./studyCompanion";
import { supabase } from "@/integrations/supabase/client";

export const GIFT_START = Date.parse("2026-12-14T00:00:00+03:00");
export const GIFT_END = Date.parse("2027-01-01T00:00:00+03:00");
export const isGiftSeason = (now = Date.now()) => now >= GIFT_START && now < GIFT_END;

export function useGiftSeason() {
  const [active, setActive] = useState(() => isGiftSeason());
  useEffect(() => {
    const check = () => setActive(isGiftSeason());
    const remaining = (active ? GIFT_END : GIFT_START) - Date.now();
    const timer = remaining > 0 && remaining < 2_147_483_647 ? window.setTimeout(check, remaining + 10) : undefined;
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [active]);
  return active;
}

const decorationNames = {
  snowman: ["رجل الثلج", "Snowman"],
  lights: ["أضوية ملوّنة", "Rainbow lights"],
  candy: ["عصا الحلوى", "Candy cane"],
  bow: ["فيونكة حمراء", "Red velvet bow"],
  bells: ["أجراس الكريسمس", "Christmas bells"],
  aurora: ["الشفق القطبي", "Northern lights"],
  stars: ["نجوم فضية", "Silver stars"],
  fireworks: ["ألعاب نارية لرأس السنة", "New Year fireworks"],
  holly: ["غصن بتوت أحمر", "Holly sprig"],
  lantern: ["فانوس شتوي", "Winter lantern"],
  stocking: ["جورب الكريسمس", "Christmas stocking"],
  mittens: ["قفّازات شتوية", "Winter mittens"],
  icicles: ["بلّورات ثلجية", "Icicles"],
  gold_garland: ["شريط ذهبي", "Gold garland"],
};
export type TreeDecoration = keyof typeof decorationNames;
export function isDecoration(reward: ChristmasGift["reward"]): reward is TreeDecoration {
  return !!reward && Object.hasOwnProperty.call(decorationNames, reward);
}

type GiftReward = "premium" | "bundle" | "message" | "coffee" | "cocoa" | "bad_luck" | TreeDecoration;

export type ChristmasGift = {
  day: string;
  reward: GiftReward | null;
  originalReward?: GiftReward | null;
  variant: number | null;
  expiresAt: string | null;
};
export type GiftStatus = { active: true; userId: string; gifts: ChristmasGift[]; today?: string; daily?: boolean; progress?: number };

type Request = (name: "christmas_streak_gifts_2026", args: { _open: string | null }) =>
  PromiseLike<{ data: GiftStatus | { active: false } | null; error: { code?: string } | null }>;

// Keep the migration's RPC contract isolated until the next type generation.
export async function christmasGifts(userId: string, day: string | null = null) {
  const { data, error } = await (supabase.rpc as unknown as Request).call(supabase, "christmas_streak_gifts_2026", { _open: day });
  if (error?.code === "PGRST202") return null; // Frontend may arrive before the database migration.
  if (error || !data) throw new Error("Gift status unavailable");
  if (data.active === false) return null;
  if (data.userId !== userId || !Array.isArray(data.gifts)) throw new Error("Invalid gift receipt");
  return data;
}

const messages = [
  ["كل يوم ترجع بيه لكتابك، تقرّب خطوة من هدفك.", "Every day you come back to your books is a step closer to your goal."],
  ["الصفحة اللي صعبت عليك أمس، جرّب تشرحها اليوم بصوتك.", "Try explaining yesterday’s tricky page out loud today."],
  ["حتى لو وقتك قليل، حلّ سؤال واحد وخلي البداية سهلة.", "Short on time? Start with just one question."],
  ["جرّب تشرح اللي تعلّمته اليوم لصديقك.", "Try explaining what you learned today to a friend."],
  ["الغلط اللي فهمته اليوم، باچر يصير نقطة قوّة إلك.", "A mistake you understand today becomes a strength tomorrow."],
  ["افتخر بالتزامك، وخذ استراحة تستاهلها.", "Be proud of showing up. Take a well-earned break."],
  ["تذكّر أول موضوع تعبت بيه وصار سهل عليك. الجاي هم تگدر عليه.", "Remember a topic that used to feel hard? You can do it again."],
  ["اكتب إنجاز صغير سويته اليوم وخلّيه أول شي تشوفه باچر.", "Write down one small win today. Put it where you’ll see it tomorrow."],
  ["سكّر الكتاب دقيقة واكتب اللي تتذكّره. بعدها ارجع وتأكد منه.", "Close the book for a minute, write what you remember, then check it."],
  ["اختار سؤال غلطت بيه قبل وحلّه من جديد حتى تشوف تقدّمك.", "Pick a question you missed before and try it again to see your progress."],
  ["إذا موضوع طويل، قسّمه لأجزاء صغيرة وابدأ بأول جزء.", "Break a long topic into smaller pieces and start with the first one."],
  ["قبل ما تخلص اليوم، حدّد سؤال واحد تبدي بيه باچر.", "Before you finish today, choose one question to start with tomorrow."],
];
export function giftCopy(gift: ChristmasGift, ar: boolean) {
  if (gift.reward === "premium") return ar ? "انفتحت لك أدوات إضافية لـ٢٤ ساعة!" : "You unlocked extra tools for 24 hours!";
  if (gift.reward === "bundle") return ar ? "ربحت باقة الشتاء!" : "Winter bundle unlocked!";
  if (gift.reward === "coffee") return ar ? "كوب قهوة لمكتبك الدراسي!" : "A coffee for your study desk!";
  if (gift.reward === "cocoa") return ar ? "هوت چوكليت لمكتبك الدراسي!" : "Hot chocolate for your study desk!";
  if (gift.reward === "bad_luck") return ar ? "حظ عاثر!" : "Bad luck!";
  if (isDecoration(gift.reward)) return decorationNames[gift.reward][ar ? 0 : 1];
  return (messages[gift.variant ?? 0] ?? messages[0])[ar ? 0 : 1];
}

export const isCup = (gift: ChristmasGift) => gift.reward === "coffee" || gift.reward === "cocoa";

export function winterRewards(gifts: ChristmasGift[] = []) {
  return gifts.flatMap(gift => gift.originalReward ? [gift, { ...gift, reward: gift.originalReward }] : [gift]);
}

export function hasWinterBundle(status: GiftStatus | null | undefined) {
  return winterRewards(status?.gifts).some(g => g.reward === "bundle" && g.expiresAt && Date.parse(g.expiresAt) > Date.now());
}

export function winterToolFree(tool: string | null, status: GiftStatus | null | undefined) {
  return tool === "physicsLaws" && hasWinterBundle(status);
}

// One account snapshot for Home, subject navigation, the timer and the study partner.
export function useWinterAccount(userId: string | null) {
  const season = useGiftSeason();
  const [snapshot, setSnapshot] = useState<{ owner: string; data?: GiftStatus | null; failed?: boolean }>();
  const sequence = useRef(0);
  const owner = useRef(userId);
  const earnedDay = useRef<string>();
  useEffect(() => { owner.current = userId; }, [userId]);
  const accept = useCallback((data: GiftStatus | null) => {
    if (!userId || owner.current !== userId || (data && data.userId !== userId)) return;
    ++sequence.current;
    earnedDay.current = data?.gifts.some(g => g.day === data.today) ? data.today : undefined;
    setSnapshot({ owner: userId, data });
  }, [userId]);
  const refresh = useCallback(async () => {
    if (!userId || !season) return;
    const id = ++sequence.current;
    try {
      const data = await christmasGifts(userId);
      if (id === sequence.current) accept(data);
    } catch {
      if (id === sequence.current) setSnapshot(prev => prev?.owner === userId && prev.data
        ? { ...prev, failed: true } : { owner: userId, failed: true });
    }
  }, [userId, season, accept]);
  useEffect(() => {
    if (!userId || !season) return;
    earnedDay.current = undefined;
    void refresh();
    // The campaign starts at Baghdad midnight and has no clock changes.
    const dayMs = 86_400_000;
    const dayKey = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
    let midnight: number;
    const schedule = () => {
      midnight = window.setTimeout(() => {
        if (!isGiftSeason()) return;
        void refresh();
        schedule();
      }, dayMs - (Date.now() - GIFT_START) % dayMs + 50);
    };
    schedule();
    let pending: number | undefined;
    const onActivity = (event: Event) => {
      const receipt = (event as CustomEvent<PointAward | CompanionSessionSave>).detail;
      if (earnedDay.current === dayKey() && !(receipt && "reason" in receipt)) return;
      if (receipt?.userId && receipt.userId !== userId) return;
      if (receipt && "source" in receipt && ["daily_login", "cheer", "session"].includes(receipt.source)) return;
      // A saved timer and a quiz can each dispatch multiple events.
      if (pending === undefined) pending = window.setTimeout(() => {
        pending = undefined;
        void refresh();
      }, 250);
    };
    const onVisible = () => { if (!document.hidden) void refresh(); };
    window.addEventListener("focus", refresh);
    window.addEventListener(POINT_AWARD, onActivity);
    window.addEventListener(COMPANION_SESSION_SAVED, onActivity);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(midnight);
      window.clearTimeout(pending);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(POINT_AWARD, onActivity);
      window.removeEventListener(COMPANION_SESSION_SAVED, onActivity);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId, season, refresh]);
  const current = userId && snapshot?.owner === userId ? snapshot : undefined;
  const status = season && userId ? current?.data : null;
  return { season, status, failed: !!current?.failed, refresh, accept };
}

export const WinterAccount = createContext<ReturnType<typeof useWinterAccount> | null>(null);
export function useWinterGifts(userId: string | null) {
  const account = useContext(WinterAccount);
  return userId && account?.status?.userId === userId ? account.status : null;
}
