import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CHEER_MS, POINT_AWARD, POINTS_TOTAL, type PointAward } from "@/lib/pointAwards";
import { rankFor, type Rank } from "@/lib/points";
import RankStone from "./RankStone";
import FeatureIcon3D from "./ui/FeatureIcon3D";
import "./RewardCelebration.css";

type Language = "ar" | "en";
type Promotion = { from: Rank; to: Rank; total: number };
type Notice = { points: number } | Promotion;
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
      }, "points" in next ? POINTS_MS : PROMOTION_MS);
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
    function onTotal(event: Event) {
      const snapshot = (event as CustomEvent<{ userId: string; total: number }>).detail;
      if (snapshot?.userId === userId && !batch.length) observe(snapshot.total);
    }
    window.addEventListener(POINT_AWARD, onAward);
    window.addEventListener(POINTS_TOTAL, onTotal);
    document.addEventListener("visibilitychange", play);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearTimeout(batchTimer);
      window.removeEventListener(POINT_AWARD, onAward);
      window.removeEventListener(POINTS_TOTAL, onTotal);
      document.removeEventListener("visibilitychange", play);
    };
  }, [userId]);
  return notice;
}

function Sparks({ rank = false }: { rank?: boolean }) {
  // Keep the burst away from the number beside the bolt and the rank name below the gem.
  const count = rank ? 22 : 12;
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

function PointsBurst({ points, language }: { points: number; language: Language }) {
  return (
    <div className="reward-burst" data-home-tone="points" style={{ "--duration": `${POINTS_MS}ms` } as CSSProperties}>
      <span className="reward-burst__bolt">
        <FeatureIcon3D icon={Zap} />
        <Sparks />
      </span>
      <bdi dir="ltr" className="reward-burst__amount">+{points.toLocaleString("en")}</bdi>
      <span className="text-sm font-bold">{pointLabel(points, language)}</span>
    </div>
  );
}

function RankReveal({ promotion, language }: { promotion: Promotion; language: Language }) {
  const { from, to, total } = promotion;
  return (
    <div className="reward-rank" style={{ "--tone": to.color, "--duration": `${PROMOTION_MS}ms` } as CSSProperties}>
      <div className="reward-rank__crest" aria-hidden="true">
        <span className="reward-rank__rays" />
        <span className="reward-rank__orbit" />
        <Sparks rank />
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

export default function RewardCelebration({ userId, language }: { userId: string; language: Language }) {
  const notice = useRewards(userId);
  return createPortal(
    <div className="reward-scene" role="status" aria-live="polite" aria-atomic="true" dir={language === "ar" ? "rtl" : "ltr"}>
      {notice && ("points" in notice
        ? <PointsBurst key={notice.id} points={notice.points} language={language} />
        : <RankReveal key={notice.id} promotion={notice} language={language} />)}
    </div>,
    document.body,
  );
}
