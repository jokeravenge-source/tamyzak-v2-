import ChristmasGifts from "./ChristmasGifts";
import ChristmasTree from "./ChristmasTree";
import { WinterAccount } from "@/lib/christmasGifts";
import { useContext, useEffect, useState } from "react";
import { celebrateStreak, DAYS_PER_STAR, MAX_STREAK_DAYS, MAX_STARS, earnedStars as countStars } from "@/lib/streakRewards";
import { ensureDailyLogin, fetchProgress } from "@/lib/unlocks";
import { supabase } from "@/integrations/supabase/client";
import StreakStar from "./StreakStar";
import { toast } from "sonner";

type StreakState = { userId: string | null; days: number; loaded: boolean };

// The server stores the account's streak, so it survives deployments, browser
// storage cleanup, and moves between the Lovable and custom-domain addresses.
function useStreak(enabled = true) {
  const [state, setState] = useState<StreakState>({ userId: null, days: 0, loaded: false });

  useEffect(() => {
    if (!enabled) return;
    let active = true;

    const refresh = async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!active) return;
      const userId = auth.user?.id ?? null;
      if (!userId) {
        setState({ userId: null, days: 0, loaded: true });
        return;
      }
      // Safe to call repeatedly: the server awards a daily login only once.
      await ensureDailyLogin();
      const progress = await fetchProgress();
      if (!active) return;
      const { data: currentAuth } = await supabase.auth.getUser();
      if (!active || currentAuth.user?.id !== userId) return;
      setState({ userId, days: progress.current_streak, loaded: true });
    };

    const onRefresh = () => { void refresh().catch(() => {}); };
    onRefresh();
    window.addEventListener("app:progress-updated", onRefresh);
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setState((prev) => prev.userId === (session?.user.id ?? null)
        ? prev
        : { userId: null, days: 0, loaded: false });
      // Supabase auth callbacks must not await another auth request.
      window.setTimeout(() => { if (active) onRefresh(); }, 0);
    });
    const onVisible = () => { if (document.visibilityState === "visible") onRefresh(); };
    document.addEventListener("visibilitychange", onVisible);
    const interval = window.setInterval(() => { if (document.visibilityState === "visible") onRefresh(); }, 60_000);
    return () => {
      active = false;
      authListener.subscription.unsubscribe();
      window.removeEventListener("app:progress-updated", onRefresh);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(interval);
    };
  }, [enabled]);

  return state;
}

const STAR_POSITIONS = [
  { left: 13, top: 31, size: 38 }, { left: 35, top: 21, size: 44 },
  { left: 59, top: 30, size: 39 }, { left: 81, top: 19, size: 45 },
  { left: 20, top: 55, size: 43 }, { left: 46, top: 52, size: 38 },
  { left: 70, top: 55, size: 44 }, { left: 89, top: 48, size: 36 },
  { left: 10, top: 76, size: 37 }, { left: 34, top: 75, size: 42 },
  { left: 60, top: 76, size: 38 }, { left: 82, top: 73, size: 43 },
];

function RewardStar({ index, compact }: { index: number; compact: boolean }) {
  const star = STAR_POSITIONS[index];
  const size = compact ? Math.round(star.size * 0.72) : star.size;
  return (
    <span
      className="drop-shadow-[0_0_6px_rgba(255,220,120,.70)] absolute z-20 -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${star.left}%`, top: `${star.top}%`, width: size, height: size }}
    >
      <StreakStar />
    </span>
  );
}

const StreakTree = ({
  language = "en",
  daysOverride,
  compact = false,
  ownerId,
  onNavigate,
}: {
  language?: "en" | "ar";
  daysOverride?: number;
  compact?: boolean;
  ownerId?: string | null;
  onNavigate?: (destination: "sessions" | "physicsLaws") => void;
}) => {
  const state = useStreak(daysOverride === undefined);
  const winter = useContext(WinterAccount);
  const student = ownerId ?? state.userId;
  const days = Math.max(0, daysOverride ?? state.days);
  const earnedStars = countStars(days);
  const daysIntoNextStar = days >= MAX_STREAK_DAYS ? DAYS_PER_STAR : days % DAYS_PER_STAR;
  const daysToNextStar = days >= MAX_STREAK_DAYS ? 0 : DAYS_PER_STAR - daysIntoNextStar;
  const nextStarPct = days >= MAX_STREAK_DAYS ? 100 : Math.round((daysIntoNextStar / DAYS_PER_STAR) * 100);

  const [isAdmin, setIsAdmin] = useState(false);
  const [streakDraft, setStreakDraft] = useState(days);
  const [savingStreak, setSavingStreak] = useState(false);

  useEffect(() => {
    setStreakDraft(days);
  }, [days]);

  useEffect(() => {
    if (compact || daysOverride !== undefined) return;
    let active = true;
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) return;
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle();
      if (active) setIsAdmin(Boolean(data));
    })();
    return () => { active = false; };
  }, [compact, daysOverride]);

  const saveOwnStreak = async () => {
    if (streakDraft <= days) {
      toast.error(language === "ar" ? "حرّك المؤشر لزيادة أيام المثابرة" : "Move the slider to increase your streak");
      return;
    }
    setSavingStreak(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user?.id) throw new Error("Not signed in");
      const { data, error } = await supabase.functions.invoke<{ current_streak: number; error?: string }>("admin-manage-users", {
        body: { action: "set_streak", user_id: auth.user.id, days: streakDraft },
      });
      if (error || !data || data.error) throw error ?? new Error(data?.error ?? "No streak receipt");
      celebrateStreak(auth.user.id, data.current_streak, days);
      window.dispatchEvent(new CustomEvent("app:progress-updated"));
      toast.success(language === "ar" ? `تم تحديث المثابرة إلى ${streakDraft} يوم` : `Streak updated to ${streakDraft} days`);
    } catch (error) {
      console.error("Failed to update admin streak", error);
      toast.error(language === "ar" ? "تعذّر تحديث أيام المثابرة" : "Couldn't update streak days");
    } finally {
      setSavingStreak(false);
    }
  };

  const T = language === "ar"
    ? { days: days === 1 ? "يوم" : "يوماً", label: "سماء المثابرة", stars: earnedStars === 1 ? "نجمة" : "نجوم", next: "للنجمة القادمة", complete: "اكتملت سماء المثابرة" }
    : { days: days === 1 ? "day" : "days", label: "Streak sky", stars: earnedStars === 1 ? "star" : "stars", next: "until your next star", complete: "Your streak sky is complete" };

  if (daysOverride === undefined && !state.loaded) {
    return <section aria-busy="true" className={`w-full ${compact ? "my-0" : "mt-12 mb-6"}`}>
      <div className={`mx-auto rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground ${compact ? "min-h-72" : "max-w-lg min-h-96"}`}>
        {language === "ar" ? "جاري تحميل أيام المثابرة..." : "Loading your streak..."}
      </div>
    </section>;
  }

  return (
    <section dir={language === "ar" ? "rtl" : "ltr"} className={`w-full ${compact ? "my-0" : "mt-12 mb-6"}`}>
      {winter?.season ? (
        student && onNavigate ? (
          <ChristmasGifts userId={student} language={language} days={days}
            onLaws={() => onNavigate("physicsLaws")} onTimer={() => onNavigate("sessions")} />
        ) : (
          // A public profile displays only the streak, never the viewer's private gifts.
          <div className="winter-card p-3 text-center">
            <div className="relative mx-auto size-36"><ChristmasTree colors="012301" ar={language === "ar"} /></div>
            <p className="text-sm font-bold">{language === "ar" ? `أيام المثابرة · ${days}` : `${days}-day streak`}</p>
          </div>
        )
      ) : (
        <div className={`mx-auto rounded-2xl border border-border bg-card overflow-hidden ${compact ? "p-3" : "max-w-lg p-5 sm:p-6"}`}>
          <div className={`mb-3 flex items-center justify-between gap-3 rounded-xl border border-indigo-400/20 bg-indigo-500/10 ${compact ? "px-3 py-2" : "px-4 py-3"}`}>
            <div className="min-w-0 text-start">
              <p className={`${compact ? "text-[10px]" : "text-xs"} font-semibold text-indigo-600 dark:text-indigo-200`}>
                {days >= MAX_STREAK_DAYS
                  ? T.complete
                  : language === "ar"
                    ? `متبقي ${daysToNextStar} ${daysToNextStar === 1 ? "يوم" : "أيام"} للنجمة القادمة`
                    : `${daysToNextStar} ${daysToNextStar === 1 ? "day" : "days"} until your next star`}
              </p>
              <div className="mt-2 flex gap-1" aria-hidden="true">
                {Array.from({ length: DAYS_PER_STAR }, (_, index) => (
                  <span key={index} className={`h-1.5 w-5 rounded-full transition-colors ${index < daysIntoNextStar ? "bg-amber-300" : "bg-indigo-300/25"}`} />
                ))}
              </div>
            </div>
            <div className="shrink-0 text-center">
              <p className={`${compact ? "text-lg" : "text-2xl"} font-black tabular-nums text-amber-500`}>{earnedStars}<span className="text-xs text-muted-foreground">/{MAX_STARS}</span></p>
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{T.stars}</p>
            </div>
          </div>
          <div
            className={`streak-sky relative overflow-hidden rounded-xl border border-indigo-300/20 bg-[radial-gradient(circle_at_50%_48%,rgba(159,122,234,0.55),transparent_48%),linear-gradient(180deg,#5578d8_0%,#6465c9_48%,#313b8d_100%)] ${compact ? "h-44" : "h-72"}`}
          >
            <div aria-hidden="true" className="absolute end-[7%] top-[8%] h-14 w-14 rounded-full bg-amber-100 shadow-[0_0_28px_rgba(255,232,161,.65)] after:absolute after:-start-2 after:-top-2 after:h-14 after:w-14 after:rounded-full after:bg-[#5873d2]" />
            <div aria-hidden="true" className="absolute start-[8%] top-[15%] h-5 w-20 rounded-full bg-indigo-200/25 before:absolute before:-top-3 before:start-4 before:h-8 before:w-9 before:rounded-full before:bg-indigo-200/25 after:absolute after:-top-2 after:end-3 after:h-7 after:w-10 after:rounded-full after:bg-indigo-200/25" />
            <div aria-hidden="true" className="absolute end-[25%] top-[30%] h-3 w-14 rounded-full bg-violet-200/20" />
            {[7,16,27,39,49,62,74,86,94,22,55,80].map((left, index) => (
              <span key={left} aria-hidden="true" className="absolute z-10 rounded-full bg-amber-100/80" style={{ left: `${left}%`, top: `${10 + (index * 17) % 56}%`, width: index % 3 === 0 ? 3 : 2, height: index % 3 === 0 ? 3 : 2 }} />
            ))}
            <div aria-hidden="true" className="absolute -bottom-[22%] -start-[12%] h-[48%] w-[70%] rounded-[50%] bg-[#344c9c]" />
            <div aria-hidden="true" className="absolute -bottom-[25%] start-[24%] h-[43%] w-[65%] rounded-[50%] bg-[#4654ae]" />
            <div aria-hidden="true" className="absolute -bottom-[23%] -end-[18%] h-[52%] w-[65%] rounded-[50%] bg-[#263a83]" />
            {Array.from({ length: earnedStars }, (_, index) => <RewardStar key={index} index={index} compact={compact} />)}
          </div>
          <div className={`${compact ? "mt-2" : "mt-4"} text-center`}>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{T.label}</p>
            <p className={`${compact ? "text-xl" : "text-3xl"} font-semibold text-foreground mt-1`}>
              {days} <span className={`${compact ? "text-xs" : "text-base"} font-normal text-muted-foreground`}>{T.days}</span>
              <span className="mx-2 text-muted-foreground/40">·</span>
              <span className={`${compact ? "text-xs" : "text-sm"} font-medium text-amber-500`}>{earnedStars}/{MAX_STARS} {T.stars}</span>
            </p>
            <div className={`${compact ? "mt-2" : "mt-4"} h-1.5 w-full rounded-full bg-muted overflow-hidden`}>
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-amber-400 transition-all duration-700"
                style={{ width: `${nextStarPct}%` }}
              />
            </div>
          </div>
        </div>
      )}
      {isAdmin && !compact && daysOverride === undefined && (
        <div className="mt-5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-start">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-foreground">
                {language === "ar" ? "تعديل أيام المثابرة" : "Adjust streak days"}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {language === "ar" ? "خاص بحساب الإدارة" : "Admin account only"}
              </p>
            </div>
            <span className="min-w-16 rounded-lg bg-amber-500/15 px-3 py-1.5 text-center text-lg font-black text-amber-600 dark:text-amber-300">
              {streakDraft}
            </span>
          </div>
          <input
            type="range"
            min={days}
            max={Math.max(MAX_STREAK_DAYS, days)}
            step={1}
            value={streakDraft}
            onChange={(event) => setStreakDraft(Number(event.target.value))}
            className="h-2 w-full cursor-pointer accent-amber-500"
            aria-label={language === "ar" ? "أيام المثابرة" : "Streak days"}
          />
          <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
            <span>{days}</span>
            <span>{Math.max(MAX_STREAK_DAYS, days)}</span>
          </div>
          <button
            type="button"
            onClick={saveOwnStreak}
            disabled={savingStreak || streakDraft === days}
            className="mt-3 h-10 w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-sm font-bold text-white shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {savingStreak
              ? (language === "ar" ? "جاري الحفظ..." : "Saving...")
              : (language === "ar" ? "حفظ أيام المثابرة" : "Save streak days")}
          </button>
        </div>
      )}
    </section>
  );
};

export default StreakTree;
