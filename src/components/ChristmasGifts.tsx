import { type CSSProperties, useContext, useEffect, useRef, useState } from "react";
import { Crown, Flame, Gem, Gift, Heart, Snowflake, Timer, TreePine } from "lucide-react";
import { christmasGifts, giftCopy, isCup, isDecoration, WinterAccount, winterRewards, type ChristmasGift } from "@/lib/christmasGifts";
import { PREMIUM_ACCESS_CHANGED_EVENT } from "@/lib/premium";
import { claimPremiumCelebration } from "@/lib/premiumCelebration";
import { safeLocalStorage } from "@/lib/safeStorage";
import { applyTheme, getInitialTheme, THEME_STORAGE_KEY } from "./ThemePicker";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import FeatureIcon3D from "./ui/FeatureIcon3D";
import WinterCup from "./WinterCup";
import ChristmasTree from "./ChristmasTree";
import { christmasCountdown, useOrnaments } from "@/lib/christmasTree";
import { earnedStars, MAX_STARS } from "@/lib/streakRewards";
import StreakStar from "./StreakStar";
import HomeProgressMeter from "./home/HomeProgressMeter";
import Present from "./WinterPresent";

type Props = { userId: string; days?: number; language: "ar" | "en"; onTimer: () => void; onLaws: () => void };
const PRIOR_THEME = "tmz:before-christmas-theme";

export default function ChristmasGifts(props: Props) {
  const account = useContext(WinterAccount);
  return account?.season && (!account.status || account.status.userId === props.userId) ? <GiftCard key={props.userId} {...props} /> : null;
}

function GiftCard({ userId, days, language, onTimer, onLaws }: Props) {
  const ar = language === "ar";
  const [night, setNight] = useState(() => getInitialTheme() === "christmas-night");
  const { status, accept, refresh, failed: readFailed } = useContext(WinterAccount)!;
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<"tree" | "history" | "gift">("tree");
  const { colors, change } = useOrnaments(userId);
  const [now, setNow] = useState(Date.now);
  const [dialog, setDialog] = useState(false);
  const [result, setResult] = useState<ChristmasGift | null>(null);
  const opening = useRef(false);
  const gifts = status?.gifts ?? [];
  const sealed = gifts.filter(g => !g.reward);
  const opened = gifts.filter(g => g.reward).reverse();
  const daily = status?.daily;
  const next = (daily && sealed.find(g => g.day === status.today)) || sealed[0];
  const inventory = winterRewards(opened);
  const decorations = inventory.map(g => g.reward).filter(isDecoration);

  useEffect(() => {
    if (!dialog || panel !== "tree") return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [dialog, panel]);

  function toggleTheme() {
    if (night) {
      safeLocalStorage.setItem(THEME_STORAGE_KEY, safeLocalStorage.getItem(PRIOR_THEME) ?? "notion-light");
      applyTheme(getInitialTheme());
    } else {
      safeLocalStorage.setItem(PRIOR_THEME, getInitialTheme());
      safeLocalStorage.setItem(THEME_STORAGE_KEY, "christmas-night");
      applyTheme("christmas-night");
    }
    setNight(!night);
  }

  async function openGift() {
    if (!next || opening.current) return;
    opening.current = true;
    setBusy(true);
    setPanel("gift");
    setFailed(false);
    setDialog(true);
    setResult(null);
    try {
      const [data] = await Promise.all([
        christmasGifts(userId, next.day),
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
          ? undefined : new Promise(resolve => window.setTimeout(resolve, 750)),
      ]);
      if (!data) throw new Error("Gift unavailable");
      const receipt = data.gifts.find(g => g.day === next.day);
      if (!receipt?.reward) throw new Error("Missing gift receipt");
      accept(data);
      setResult(receipt);
      if (receipt.reward === "premium" && receipt.expiresAt) {
        // The gift reveal already celebrates this exact Premium deadline.
        claimPremiumCelebration(userId, { expiry: Date.parse(receipt.expiresAt), permanentId: null });
        window.dispatchEvent(new Event(PREMIUM_ACCESS_CHANGED_EVENT));
      }
    } catch {
      setFailed(true);
    } finally {
      opening.current = false;
      setBusy(false);
    }
  }

  const treeTitle = ar ? "شجرة الكريسمس" : "My Christmas tree";
  const ready = !!status?.today;
  const todayGift = opened.find(gift => gift.day === status?.today);
  const claimed = !!todayGift;
  const streak = ar ? `أيام المثابرة · ${days ?? "—"}` : `${days ?? "—"}-day streak`;
  const title = ar ? "كريسمس تميّزك" : "Tamayzak Christmas";
  const openLabel = ar ? "افتح هديتك" : "Open your gift";
  const history = ar ? "هداياي" : "My gifts";
  const date = (value: string, time = false) => new Intl.DateTimeFormat(ar ? "ar-IQ" : "en-GB", {
    timeZone: "Asia/Baghdad", day: "numeric", month: "short",
    ...(time && { hour: "numeric", minute: "2-digit" }),
  }).format(new Date(value));
  const rewardDetail = (gift: ChristmasGift) => {
    if (gift.reward === "premium" && gift.expiresAt) return ar
      ? `الأدوات الإضافية مفتوحة لغاية ${date(gift.expiresAt, true)} بتوقيت بغداد.`
      : `Your extra tools are available until ${date(gift.expiresAt, true)} Baghdad time.`;
    if (isDecoration(gift.reward)) return ar
      ? "انضافت الزينة لشجرتك وتبقى لحد نهاية السنة."
      : "Added to your tree through December 31.";
    if (isCup(gift)) return ar ? "كوب افتراضي يطلع يمّ المؤقت لغاية ٣١ كانون الأول." : "A virtual mug for your study timer through December 31.";
    if (gift.reward === "bundle") return ar ? "ثيم الشفق القطبي للمؤقت، وقوانين الفيزياء، وشارة الثلج لرفيقك لغاية ٣١ كانون الأول." : "Use the Aurora timer, Physics Laws and a snowflake pin for your study partner through December 31.";
    if (gift.reward === "bad_luck") return ar ? "طلعتلك قطعة فحم من الصندوق." : "A lump of coal was in your box.";
    return null;
  };
  const Icon = result?.reward === "premium" ? Crown : result?.reward === "bundle" ? Timer : result?.reward === "bad_luck" ? Gem : Heart;
  const openButton = next && <button type="button" disabled={busy} onClick={openGift} className="winter-present">
    <Present />
    <span className="winter-gold"><Gift size={18} aria-hidden="true"/>{openLabel}{sealed.length > 1 && ` (${sealed.length})`}</span>
  </button>;
  const pastButton = opened.length > 0 && <button type="button" className="winter-link" disabled={busy}
    onClick={() => { setPanel("history"); setResult(null); setDialog(true); }}>{history} ({opened.length})</button>;
  const decorate = ar ? "زيّن شجرتك" : "Decorate your tree";
  const showTree = () => { setPanel("tree"); setDialog(true); };
  return (
    <section className="winter-card winter-streak mx-auto max-w-xl text-center" dir={ar ? "rtl" : "ltr"} aria-label={title}>
      <div className="winter-snow" aria-hidden="true" />
      <div className="winter-tools">
        <p><Flame size={17} fill="currentColor" aria-hidden="true"/>{streak}</p>
        <button type="button" onClick={toggleTheme} aria-pressed={night} className="winter-theme">
          <Snowflake size={16} aria-hidden="true" />{night ? (ar ? "رجّع ثيمي" : "Restore theme") : (ar ? "فعّل الثيم الثلجي" : "Try Snowy Christmas")}
        </button>
      </div>
      <h2 className="winter-heading">{treeTitle}</h2>
      {days !== undefined && <div className="winter-earned">
        <span className="size-4"><StreakStar /></span>
        <bdi dir="ltr">{earnedStars(days)}/{MAX_STARS}</bdi>
        {ar ? "نجوم المثابرة" : "streak stars"}
      </div>}
      {days !== undefined && <HomeProgressMeter tone="winter"
        value={earnedStars(days)} max={MAX_STARS}
        label={ar ? "التقدّم بنجوم المثابرة" : "Streak stars progress"}
        valueText={ar ? `${earnedStars(days)} من ${MAX_STARS} نجمة` : `${earnedStars(days)} of ${MAX_STARS} stars`} />}
      <p className="winter-status" role="status">
        {readFailed && !next ? <button type="button" onClick={refresh} className="min-h-11 font-bold underline">{ar ? "تعذّر تحميل الهدايا، أعد المحاولة" : "Gifts unavailable. Retry"}</button>
          : status === undefined ? (ar ? "نتحقّق من هداياك…" : "Checking your gifts…")
          : daily && next ? (ar ? `هدية ${date(next.day)} تنتظرك تحت الشجرة!` : `Your ${date(next.day)} gift is under the tree!`)
          : next ? (ar ? `هدية دراستك ليوم ${date(next.day)} تنتظرك!` : `Your ${date(next.day)} study gift is ready!`)
          : !ready ? christmasCountdown(ar, now)
          : daily && claimed && status.today === "2026-12-31" ? (ar ? "فتحت آخر هدية بالسنة. كل عام وإنت بخير!" : "You opened the last gift of the year. Happy New Year!")
          : daily && todayGift?.originalReward ? (ar ? "تجدّدت هدية اليوم! تگدر تشوفها بهداياي." : "Today’s gift was redrawn. See it in My gifts.")
          : daily && claimed ? (ar ? "فتحت هدية اليوم! باچر تنتظرك هدية جديدة." : "Today’s gift is open! Come back tomorrow for a new one.")
          : daily ? <button type="button" onClick={refresh} className="min-h-11 font-bold underline">{ar ? "تحديث هدية اليوم" : "Refresh today’s gift"}</button>
          : claimed ? (ar ? "فتحت هدية اليوم!" : "You opened today’s gift!")
          : (ar ? "احفظ جلسة أو اكسب نقاط دراسة حتى تطلع هدية اليوم." : "Save a session or earn study points for today’s gift.")}
      </p>
      <div className="xmas-scene">
        <button type="button" aria-label={treeTitle} disabled={busy} className="xmas-preview" onClick={showTree}>
          <ChristmasTree colors={colors} ar={ar} decorations={decorations} />
        </button>
        {openButton}
      </div>
      <div className="winter-actions">
        {!next && !claimed && <button type="button" onClick={onTimer} className="winter-gold">
          <Timer size={17} aria-hidden="true" />{ar ? "ابدأ دراسة" : "Start studying"}
        </button>}
        <button type="button" disabled={busy} onClick={showTree}
          className="winter-link">
          <TreePine size={18} aria-hidden="true" />{decorate}
        </button>
        {pastButton}
      </div>
      {daily ? <p className="winter-note">{ar ? "هدية عشوائية كل يوم لغاية ٣١ كانون الأول. تتجدّد بنص الليل بتوقيت بغداد." : "A random gift each day through December 31, starting at midnight in Baghdad."}</p>
        : ready && <p className="winter-note">{ar ? "هدية لكل يوم دراسة لغاية ٣١ كانون الأول بتوقيت بغداد." : "One gift per study day through December 31, Baghdad time."}</p>}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent dir={ar ? "rtl" : "ltr"} className="winter-dialog max-w-sm rounded-3xl p-5 text-center text-white">
          {panel === "gift" && <div className="winter-snow" aria-hidden="true" />}
          <DialogTitle className="winter-heading mx-7">{panel === "tree" ? treeTitle : panel === "history" ? history : title}</DialogTitle>
          <DialogDescription className="sr-only">{panel === "tree" ? decorate : ar ? "هداياك لغاية رأس السنة بتوقيت بغداد" : "Your rewards until New Year in Baghdad"}</DialogDescription>
          {panel === "tree" ? <div>
            <p className="text-sm font-bold text-[#ffde91]">{christmasCountdown(ar, now)}</p>
            <div className="xmas-scene">
              <div className="winter-snow" aria-hidden="true" />
              <ChristmasTree colors={colors} ar={ar} decorations={decorations} change={change} />
              {openButton}
              {inventory.filter(isCup).map(g => <div key={g.day + g.reward} className={`pointer-events-none absolute ${next ? "bottom-16" : "bottom-2"} w-12 ${g.reward === "coffee" ? "left-1" : "right-1"}`}
                role="img" aria-label={g.reward === "coffee" ? (ar ? "قهوة" : "Coffee") : (ar ? "هوت چوكليت" : "Hot chocolate")}>
                <WinterCup cocoa={g.reward === "cocoa"} />
              </div>)}
            </div>
            <p className="mt-3 text-sm font-bold">{ar ? "اضغط على أي كرة حتى تغيّر لونها." : "Tap any ornament to change its color."}</p>
            <p className="mt-1 text-xs text-blue-100">{ar ? "ألوان الكرات تنحفظ على جهازك، والهدايا بحسابك." : "Ball colors save on this device. Gifts stay with your account."}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {pastButton}
              <button type="button" onClick={() => { setDialog(false); onTimer(); }}
                className="winter-gold">
                <Timer size={17} aria-hidden="true" />{ar ? "ابدأ دراسة" : "Start studying"}
              </button>
            </div>
          </div> : busy ? <div role="status" className="winter-unwrapping">
            <Present />{ar ? "نفتح هديتك…" : "Unwrapping…"}
          </div> : result ? <div className="winter-result" role="status">
            <div className="winter-burst" aria-hidden="true">
              <Present />
              {Array.from({ length: 16 }, (_, i) => (
                <i key={i} style={{ "--angle": `${i * 22.5}deg`, "--radius": `${4.8 + i % 3}rem` } as CSSProperties} />
              ))}
            </div>
            <div className="winter-reveal">
              <div className="winter-medallion">
                {isDecoration(result.reward) ? <div className="relative size-40"><ChristmasTree colors={colors} ar={ar} decorations={[result.reward]} /></div>
                  : isCup(result) ? <div className="w-28"><WinterCup cocoa={result.reward === "cocoa"} /></div>
                  : <div className="w-20" data-home-tone={result.reward === "premium" ? "points" : "challenge"}><FeatureIcon3D icon={Icon} /></div>}
              </div>
              <p className="text-lg font-bold leading-relaxed text-[#ffe4a2]">{giftCopy(result, ar)}</p>
              {rewardDetail(result) && <p className="text-sm leading-relaxed">{rewardDetail(result)}</p>}
              {isDecoration(result.reward) && <button type="button" className="winter-gold" onClick={showTree}><TreePine size={18} aria-hidden="true" />{ar ? "شوف شجرتك" : "View your tree"}</button>}
              {result.reward === "bundle" && <button type="button" className="mx-auto block min-h-11 rounded-xl border border-amber-200 px-4 text-sm font-bold" onClick={onLaws}>{ar ? "افتح قوانين الفيزياء" : "Open Physics Laws"}</button>}
              {(result.reward === "bundle" || isCup(result)) && <button type="button" className="winter-gold" onClick={onTimer}>{ar ? "روح للمؤقت" : "Go to timer"}</button>}
              {next && <button type="button" className="mx-auto block min-h-11 px-3 text-sm font-bold text-amber-100 underline" onClick={openGift}>
                {ar ? "افتح الهدية التالية" : "Open next gift"}
              </button>}
            </div>
            </div> : panel === "gift" && failed && next ? <div role="alert">
              <p>{ar ? "ما وصلنا تأكيد الفتح. جرّب مرة ثانية." : "We couldn’t confirm the gift. Try again."}</p>
              <button type="button" className="mt-3 min-h-11 rounded-xl bg-[#ffdc8f] px-5 font-bold text-[#0e2046]" onClick={openGift}>{openLabel}</button>
            </div> : <ul className="space-y-3 text-start">{opened.map(g => <li key={g.day} className="rounded-2xl border border-amber-100/20 bg-white/5 p-3">
              <p className="text-xs text-[#ffe4a2]">{date(g.day)}</p>
              <p className="mt-1 font-bold">{giftCopy(g, ar)}</p>
              <p className="text-sm">{rewardDetail(g)}</p>
              {g.reward === "bundle" && <button type="button" className="me-4 min-h-11 underline" onClick={onLaws}>{ar ? "قوانين الفيزياء" : "Physics Laws"}</button>}
              {(g.reward === "bundle" || isCup(g)) && <button type="button" className="min-h-11 underline" onClick={onTimer}>{ar ? "روح للمؤقت" : "Go to timer"}</button>}
            </li>)}</ul>}
        </DialogContent>
      </Dialog>
    </section>
  );
}
