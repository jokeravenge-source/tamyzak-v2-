import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { Check, Flame, Star, Timer, TreePine, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CHEER_MS, POINT_AWARD, POINTS_TOTAL, type PointAward } from "@/lib/pointAwards";
import { rankFor, type Rank } from "@/lib/points";
import { isGiftSeason } from "@/lib/christmasGifts";
import { DAYS_PER_STAR, earnedStars, listenForStreak, MAX_STARS } from "@/lib/streakRewards";
import { COMPANION_SESSION_SAVED, type CompanionSessionSave } from "@/lib/studyCompanion";
import { formatStudyTimer } from "@/lib/studyTimerDisplay";
import StudyFeedback from "./StudyFeedback";
import { signalStudy } from "@/lib/studyFeedback";
import StreakStar from "./StreakStar";
import RankStone from "./RankStone";
import FeatureIcon3D from "./ui/FeatureIcon3D";
import "./RewardCelebration.css";

type Language = "ar" | "en";
type Promotion = { from: Rank; to: Rank; total: number };
type Milestone = { kind: "day"; days: number } | { kind: "star"; stars: number } | { kind: "timer"; seconds: number };
type Notice = { points: number } | Promotion | Milestone;
const MILESTONE_MS = { day: 2250, star: 3000, timer: 2700 };
const POINTS_MS = 1750;
const PROMOTION_MS = 3200;

function useRewards(userId: string) {
  const [notice, setNotice] = useState<(Notice & { id: number }) | null>(null);

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    let batchTimer: number | undefined;
    let batch: PointAward[] = [];
    let lastTotal: number | undefined;
    // Compare ledger totals only to other dashboard snapshots. Lifetime points
    // in an award receipt and the spendable balance use different accounting.
    let lastDashboardTotal: number | undefined;
    let promotedTo = 0;
    let sequence = 0;
    let cheerEndsAt = 0;
    const queue: Notice[] = [];

    function play() {
      if (timer !== undefined || document.hidden || stopped) return;
      if (!queue.length) return;
      const wait = cheerEndsAt - Date.now();
      if (wait > 0) {
        timer = window.setTimeout(() => { timer = undefined; play(); }, wait);
        return;
      }
      const next = queue.shift()!;
      setNotice({ ...next, id: ++sequence });
      timer = window.setTimeout(() => {
        timer = undefined;
        setNotice(null);
        play();
      }, "kind" in next ? MILESTONE_MS[next.kind] : "points" in next ? POINTS_MS : PROMOTION_MS);
    }

    function enqueue(next: Notice) {
      const tail = queue[queue.length - 1];
      if (tail && "points" in tail && "points" in next) tail.points += next.points;
      else queue.push(next);
      play();
    }

    // A dashboard refresh supplies a baseline, never a windfall on first load.
    // A receipt can also prove a crossing on a direct link with no Home visit.
    function observe(total: number, earned = 0) {
      if (stopped || !Number.isSafeInteger(total) || total < 0) return;
      const from = rankFor(Math.min(lastTotal ?? total, total - earned));
      const to = rankFor(total);
      lastTotal = Math.max(lastTotal ?? 0, total);
      if (to.min <= from.min || to.min <= promotedTo) return;
      promotedTo = to.min;
      enqueue({ from, to, total });
    }

    async function flush() {
      batchTimer = undefined;
      const receipts = batch;
      batch = [];
      const earned = receipts.reduce((sum, r) => sum + r.points, 0);
      // Cheers and the race already display their own point effects.
      const points = receipts.reduce((sum, r) => sum + (r.source === "cheer" || r.source === "race" ? 0 : r.points), 0);
      if (points) enqueue({ points });
      if (receipts.every(r => r.total != null)) {
        observe(Math.max(...receipts.map(r => r.total!)), earned);
        return;
      }
      // UUID-only receipts don't include a total. Read a single synced row
      // for the batch, never the points ledger or a leaderboard recalculation.
      try {
        const { data, error } = await supabase.from("user_progress")
          .select("lifetime_points").eq("user_id", userId).maybeSingle();
        if (!error && data) observe(data.lifetime_points, earned);
      } catch { /* A later dashboard snapshot can reconcile the rank. */ }
    }

    function onAward(event: Event) {
      const receipt = (event as CustomEvent<PointAward>).detail;
      if (!receipt || (receipt.userId && receipt.userId !== userId) ||
          !Number.isSafeInteger(receipt.points) || receipt.points <= 0) return;
      if (receipt.source === "cheer") cheerEndsAt = Date.now() + CHEER_MS;
      batch.push(receipt);
      // One quiz can credit completion, accuracy and a streak in quick succession.
      batchTimer ??= window.setTimeout(flush, 180);
    }
    function onSave(event: Event) {
      const save = (event as CustomEvent<CompanionSessionSave>).detail;
      if (save?.userId !== userId || !Number.isSafeInteger(save.durationSeconds) || save.durationSeconds <= 0) return;
      if (save.reason) return signalStudy({ kind: "saved" }, userId);
      enqueue({ kind: "timer", seconds: save.durationSeconds });
    }
    function onTotal(event: Event) {
      const snapshot = (event as CustomEvent<{ userId: string; total: number }>).detail;
      if (snapshot?.userId !== userId || !Number.isSafeInteger(snapshot.total)) return;
      if (lastDashboardTotal !== undefined && snapshot.total < lastDashboardTotal) {
        signalStudy({ kind: "deduction", points: lastDashboardTotal - snapshot.total }, userId);
      }
      lastDashboardTotal = snapshot.total;
      if (!batch.length) observe(snapshot.total);
    }
    const stopStreak = listenForStreak(userId, ({ days, previous }) => {
      if (days === previous + 1) enqueue({ kind: "day", days });
      if (!isGiftSeason() && earnedStars(days) > earnedStars(previous)) enqueue({ kind: "star", stars: earnedStars(days) });
    });
    window.addEventListener(COMPANION_SESSION_SAVED, onSave);
    window.addEventListener(POINT_AWARD, onAward);
    window.addEventListener(POINTS_TOTAL, onTotal);
    document.addEventListener("visibilitychange", play);
    return () => {
      stopped = true;
      stopStreak();
      window.clearTimeout(timer);
      window.clearTimeout(batchTimer);
      window.removeEventListener(COMPANION_SESSION_SAVED, onSave);
      window.removeEventListener(POINT_AWARD, onAward);
      window.removeEventListener(POINTS_TOTAL, onTotal);
      document.removeEventListener("visibilitychange", play);
    };
  }, [userId]);
  return notice;
}

function Sparks({ rank = false, enabled }: { rank?: boolean; enabled: boolean }) {
  if (!enabled) return null;
  // Keep the burst away from the number beside the bolt and the rank name below the gem.
  const count = rank ? 22 : 8;
  return (
    <span aria-hidden="true" className="reward-sparks">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} style={{
          "--angle": `${rank ? -132 + i * 12.5 : -220 + i * 23}deg`,
          "--travel": `${(i % 3) * 0.65 + (rank ? 4.5 : 2)}rem`,
          "--lag": `${(i % 4) * 50}ms`,
        } as CSSProperties} />
      ))}
    </span>
  );
}

function pointLabel(n: number, language: Language) {
  if (language === "en") return n === 1 ? "point" : "points";
  return n % 100 >= 3 && n % 100 <= 10 ? "نقاط" : "نقطة";
}

function PointsBurst({ points, language, motionAllowed }: { points: number; language: Language; motionAllowed: boolean }) {
  return (
    <div className="reward-burst" data-home-tone="points" style={{ "--duration": `${POINTS_MS}ms` } as CSSProperties}>
      <span aria-hidden="true" className="reward-burst__bolt">
        <FeatureIcon3D icon={Zap} />
        <Sparks enabled={motionAllowed} />
      </span>
      <bdi dir="ltr" className="reward-burst__amount">+{points.toLocaleString("en")}</bdi>
      <span className="text-sm font-bold">{pointLabel(points, language)}</span>
    </div>
  );
}

function RankReveal({ promotion, language, motionAllowed }: { promotion: Promotion; language: Language; motionAllowed: boolean }) {
  const { from, to, total } = promotion;
  return (
    <div className="reward-rank" style={{ "--tone": to.color, "--duration": `${PROMOTION_MS}ms` } as CSSProperties}>
      <div className="reward-rank__crest" aria-hidden="true">
        <span className="reward-rank__rays" />
        <span className="reward-rank__orbit" />
        <Sparks rank enabled={motionAllowed} />
        <span className="reward-rank__old"><RankStone rank={from.key} size={62} still /></span>
        <span className="reward-rank__gem"><RankStone rank={to.key} size={84} still glow /></span>
      </div>
      <div className="reward-rank__caption">
        <p className="reward-rank__title">{language === "ar" ? "رتبة جديدة!" : "Rank up!"}</p>
        <p className="text-3xl font-black">{to.label[language]}</p>
        <p className="mt-1 text-sm font-bold text-muted-foreground">
          <bdi dir="ltr">{total.toLocaleString("en")}</bdi> {pointLabel(total, language)}
        </p>
      </div>
    </div>
  );
}

function MilestoneReveal({ milestone, language, motionAllowed }: { milestone: Milestone; language: Language; motionAllowed: boolean }) {
  const ar = language === "ar";
  const style = { "--duration": `${MILESTONE_MS[milestone.kind]}ms` } as CSSProperties;
  if (milestone.kind === "star") {
    const complete = milestone.stars === MAX_STARS;
    return (
      <div className="reward-rank reward-star" data-home-tone="points" style={style}>
        <div className="reward-rank__crest" aria-hidden="true">
          <span className="reward-rank__rays" />
          <span className="reward-rank__orbit" />
          <Sparks rank enabled={motionAllowed} />
          <span className="reward-star__gold"><StreakStar /></span>
        </div>
        <div className="reward-rank__caption">
          <p className="text-xl font-black">{complete
            ? (ar ? "اكتملت سماء المثابرة!" : "Your streak sky is full!")
            : (ar ? "كسبت نجمة جديدة!" : "You earned a star!")}</p>
          <p className="mt-1 text-sm font-bold">
            {ar ? "نجوم المثابرة" : "Streak stars"} <bdi dir="ltr">{milestone.stars} / {MAX_STARS}</bdi>
          </p>
        </div>
      </div>
    );
  }

  const isDay = milestone.kind === "day";
  const winter = isDay && isGiftSeason();
  const step = isDay ? (milestone.days - 1) % DAYS_PER_STAR + 1 : 0;
  return (
    <div className="reward-moment" data-home-tone={isDay ? "malazam" : "quick-study"} style={style}>
      <span className="reward-moment__icon" aria-hidden="true">
        <FeatureIcon3D icon={winter ? TreePine : isDay ? Flame : Timer} />
        <Sparks enabled={motionAllowed} />
        <span className="reward-moment__badge">{isDay ? <bdi dir="ltr">+1</bdi> : <Check size={18} strokeWidth={3.5} />}</span>
      </span>
      <div className="reward-moment__copy">
        {isDay ? <>
          <p className="text-sm font-bold">{ar ? "يوم جديد من المثابرة!" : "Another day added!"}</p>
          <p className="text-xl font-black">
            {ar ? `أيام المثابرة · ${milestone.days}` : `${milestone.days}-day streak`}
          </p>
          {!winter && <div className="reward-moment__steps" aria-hidden="true">
            {Array.from({ length: DAYS_PER_STAR }, (_, i) => (
              <i key={i} data-filled={i < step} data-new={i === step - 1} />
            ))}
            <Star size={15} fill={step === DAYS_PER_STAR ? "currentColor" : "none"} />
          </div>}
        </> : <>
          <p className="text-lg font-black">{ar ? "عاشت إيدك!" : "Great work!"}</p>
          <p className="text-sm font-bold">{ar ? "انحفظ وقت دراستك" : "Study time saved"}</p>
          <bdi dir="ltr" className="text-2xl font-black tabular-nums">{formatStudyTimer(milestone.seconds)}</bdi>
        </>}
      </div>
    </div>
  );
}

export default function RewardCelebration({ userId, language }: { userId: string; language: Language }) {
  const notice = useRewards(userId);
  const motionAllowed = !usePrefersReducedMotion();
  return createPortal(
    <>
    <StudyFeedback key={userId} userId={userId} language={language} />
    <div className="reward-scene" data-motion={motionAllowed ? "on" : "off"} role="status" aria-live="polite" aria-atomic="true" dir={language === "ar" ? "rtl" : "ltr"}>
      {notice && ("kind" in notice
        ? <MilestoneReveal key={notice.id} milestone={notice} language={language} motionAllowed={motionAllowed} />
        : "points" in notice
        ? <PointsBurst key={notice.id} points={notice.points} language={language} motionAllowed={motionAllowed} />
        : <RankReveal key={notice.id} promotion={notice} language={language} motionAllowed={motionAllowed} />)}
    </div>
    </>,
    document.body,
  );
}
