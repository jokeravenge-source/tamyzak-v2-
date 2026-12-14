import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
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

export type ChristmasGift = {
  day: string;
  reward: "premium" | "bundle" | "message" | "coffee" | "cocoa" | null;
  variant: number | null;
  expiresAt: string | null;
};
export type GiftStatus = { active: true; userId: string; gifts: ChristmasGift[]; progress: number };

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
  ["ثلاثة أيام ورا بعض! تذكّر شنو تعلّمت بأول يوم.", "Three days in a row! See what you can recall from day one."],
  ["الغلط اللي فهمته اليوم، باچر يصير نقطة قوّة إلك.", "A mistake you understand today becomes a strength tomorrow."],
  ["افتخر بالتزامك، وخذ استراحة تستاهلها.", "Be proud of showing up. Take a well-earned break."],
];
export function giftCopy(gift: ChristmasGift, ar: boolean) {
  if (gift.reward === "premium") return ar ? "ربحت ٢٤ ساعة بريميوم!" : "You won 24 hours of Premium!";
  if (gift.reward === "bundle") return ar ? "ربحت باقة الشتاء!" : "Winter bundle unlocked!";
  if (gift.reward === "coffee") return ar ? "كوب قهوة لمكتبك الدراسي!" : "A coffee for your study desk!";
  if (gift.reward === "cocoa") return ar ? "هوت چوكليت لمكتبك الدراسي!" : "Hot chocolate for your study desk!";
  return messages[gift.variant ?? 0][ar ? 0 : 1];
}

export const isCup = (gift: ChristmasGift) => gift.reward === "coffee" || gift.reward === "cocoa";

export function hasWinterBundle(status: GiftStatus | null | undefined) {
  return !!status?.gifts.some(g => g.reward === "bundle" && g.expiresAt && Date.parse(g.expiresAt) > Date.now());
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
  useEffect(() => { owner.current = userId; }, [userId]);
  const accept = useCallback((data: GiftStatus | null) => {
    if (!userId || owner.current !== userId || (data && data.userId !== userId)) return;
    ++sequence.current;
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
        ? prev : { owner: userId, failed: true });
    }
  }, [userId, season, accept]);
  useEffect(() => {
    if (!userId || !season) return;
    void refresh();
    const syncCap = (event: Event) => {
      if ((event as CustomEvent).detail?.current_streak >= 60) void refresh();
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("app:streak-gain", refresh);
    window.addEventListener("app:progress-updated", syncCap);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("app:streak-gain", refresh);
      window.removeEventListener("app:progress-updated", syncCap);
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
