import { type CSSProperties, useContext, useEffect, useRef, useState } from "react";
import { Crown, Heart, Moon, Timer, TreePine } from "lucide-react";
import { christmasGifts, giftCopy, isCup, WinterAccount, type ChristmasGift } from "@/lib/christmasGifts";
import { PREMIUM_ACCESS_CHANGED_EVENT } from "@/lib/premium";
import { claimPremiumCelebration } from "@/lib/premiumCelebration";
import { safeLocalStorage } from "@/lib/safeStorage";
import { applyTheme, getInitialTheme, THEME_STORAGE_KEY } from "./ThemePicker";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import FeatureIcon3D from "./ui/FeatureIcon3D";
import WinterCup from "./WinterCup";
import ChristmasTree from "./ChristmasTree";
import { christmasCountdown, useOrnaments } from "@/lib/christmasTree";
import WinterVillage from "./WinterVillage";

type Props = { userId: string; days?: number; language: "ar" | "en"; onTimer: () => void; onLaws: () => void };
function Present() {
  return <span className="winter-gift" aria-hidden="true"><span><i/><i/></span></span>;
}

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
  const next = sealed[0];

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
  const claimed = opened.some(gift => gift.day === status?.today);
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
      ? `اشتراكك فعّال لغاية ${date(gift.expiresAt, true)} بتوقيت بغداد.`
      : `Your Premium lasts until ${date(gift.expiresAt, true)} Baghdad time.`;
    if (isCup(gift)) return ar ? "كوب افتراضي يطلع يمّ المؤقت لغاية ٣١ كانون الأول." : "A virtual mug for your study timer through December 31.";
    if (gift.reward === "bundle") return ar ? "ثيم الشفق القطبي للمؤقت، وقوانين الفيزياء، وشارة الثلج لرفيقك لغاية ٣١ كانون الأول." : "Use the Aurora timer, Physics Laws and a snowflake pin for your study partner through December 31.";
    return null;
  };
  const Icon = result?.reward === "premium" ? Crown : result?.reward === "bundle" ? Timer : Heart;
  const openButton = next && <button type="button" disabled={busy} onClick={openGift} className="winter-present">
    <Present />
    <span>{openLabel}{sealed.length > 1 && ` (${sealed.length})`}</span>
  </button>;
  const pastButton = opened.length > 0 && <button type="button" className="min-h-11 rounded-xl px-2 text-sm font-bold text-amber-100 underline underline-offset-4" disabled={busy}
    onClick={() => { setPanel("history"); setResult(null); setDialog(true); }}>{history} ({opened.length})</button>;
  const decorate = ar ? "زيّن شجرتك" : "Decorate your tree";
  const showTree = () => { setPanel("tree"); setDialog(true); };
  return (
    <section className="winter-card mx-auto max-w-xl p-3 text-center sm:p-5" dir={ar ? "rtl" : "ltr"} aria-label={title}>
      <div className="winter-snow" aria-hidden="true" />
      <div className="flex flex-wrap items-center justify-between gap-1">
        <p className="px-2 text-sm font-bold text-amber-100">{streak}</p>
        <button type="button" onClick={toggleTheme} aria-pressed={night} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-amber-100/30 bg-[#091632]/75 px-3 text-xs font-bold text-[#ffe6a3]">
          <Moon size={16} aria-hidden="true" />{night ? (ar ? "رجّع ثيمي" : "Restore theme") : (ar ? "فعّل ليلة الكريسميس" : "Try Christmas Night")}
        </button>
      </div>
      <h2 className="mt-2 text-xl font-black sm:text-2xl">{treeTitle}</h2>
      <p className="mt-1 text-sm text-blue-100" role="status">
        {readFailed && !next ? <button type="button" onClick={refresh} className="min-h-11 font-bold underline">{ar ? "تعذّر تحميل الهدايا، أعد المحاولة" : "Gifts unavailable. Retry"}</button>
          : status === undefined ? (ar ? "نتحقّق من هداياك…" : "Checking your gifts…")
          : next ? (ar ? `هدية دراستك ليوم ${date(next.day)} تنتظرك!` : `Your ${date(next.day)} study gift is ready!`)
          : !ready ? christmasCountdown(ar, now)
          : claimed ? (ar ? "فتحت هدية اليوم!" : "You opened today’s gift!")
          : (ar ? "احفظ جلسة أو اكسب نقاط دراسة حتى تطلع هدية اليوم." : "Save a session or earn study points for today’s gift.")}
      </p>
      <div className="xmas-scene">
        <WinterVillage />
        <button type="button" aria-label={treeTitle} disabled={busy} className="xmas-preview" onClick={showTree}>
          <ChristmasTree colors={colors} ar={ar} />
        </button>
        {openButton}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {!next && !claimed && <button type="button" onClick={onTimer} className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-[#a2f3de] px-4 text-sm font-black text-[#092b37]">
          <Timer size={17} aria-hidden="true" />{ar ? "ابدأ دراسة" : "Start studying"}
        </button>}
        <button type="button" disabled={busy} onClick={showTree}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-blue-100/40 bg-[#0e2046] px-3 text-sm font-bold">
          <TreePine size={18} aria-hidden="true" />{decorate}
        </button>
        {pastButton}
      </div>
      {ready && <p className="mt-2 text-xs text-blue-100">{ar ? "هدية لكل يوم دراسة لغاية ٣١ كانون الأول بتوقيت بغداد." : "One gift per study day through December 31, Baghdad time."}</p>}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent dir={ar ? "rtl" : "ltr"} className="winter-dialog max-w-sm rounded-3xl border-amber-200/30 bg-[#0e2046] p-6 text-center text-white [&>button:last-child]:hover:bg-white/10">
          <DialogTitle className="px-6 text-xl font-black">{panel === "tree" ? treeTitle : panel === "history" ? history : title}</DialogTitle>
          <DialogDescription className="sr-only">{panel === "tree" ? decorate : ar ? "هداياك لغاية رأس السنة بتوقيت بغداد" : "Your rewards until New Year in Baghdad"}</DialogDescription>
          {panel === "tree" ? <div>
            <p className="text-sm font-bold text-[#ffde91]">{christmasCountdown(ar, now)}</p>
            <div className="xmas-scene">
              <WinterVillage />
              <div className="winter-snow" aria-hidden="true" />
              <ChristmasTree colors={colors} ar={ar} change={change} />
              {openButton}
              {opened.filter(isCup).map(g => <div key={g.day} className={`pointer-events-none absolute bottom-2 w-12 ${g.reward === "coffee" ? "left-1" : "right-1"}`}
                role="img" aria-label={g.reward === "coffee" ? (ar ? "قهوة" : "Coffee") : (ar ? "هوت چوكليت" : "Hot chocolate")}>
                <WinterCup cocoa={g.reward === "cocoa"} />
              </div>)}
            </div>
            <p className="mt-3 text-sm font-bold">{ar ? "اضغط على أي كرة حتى تغيّر لونها." : "Tap any ornament to change its color."}</p>
            <p className="mt-1 text-xs text-blue-100">{ar ? "زينتك تنحفظ تلقائياً على هذا الجهاز." : "Your decorations save automatically on this device."}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {pastButton}
              <button type="button" onClick={() => { setDialog(false); onTimer(); }}
                className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-[#a2f3de] px-4 text-sm font-black text-[#092b37]">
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
            <div className="winter-reveal space-y-4">
              {isCup(result) ? <div className="mx-auto w-28"><WinterCup cocoa={result.reward === "cocoa"} /></div>
                : <div className="mx-auto w-20" data-home-tone={result.reward === "premium" ? "points" : "challenge"}><FeatureIcon3D icon={Icon} /></div>}
              <p className="text-lg font-bold leading-relaxed text-[#ffe4a2]">{giftCopy(result, ar)}</p>
              {rewardDetail(result) && <p className="text-sm leading-relaxed">{rewardDetail(result)}</p>}
              {result.reward === "bundle" && <button type="button" className="mx-auto block min-h-11 rounded-xl border border-amber-200 px-4 text-sm font-bold" onClick={onLaws}>{ar ? "افتح قوانين الفيزياء" : "Open Physics Laws"}</button>}
              {(result.reward === "bundle" || isCup(result)) && <button type="button" className="min-h-11 rounded-xl bg-[#ffdc8f] px-5 font-bold text-[#0e2046]" onClick={onTimer}>{ar ? "روح للمؤقت" : "Go to timer"}</button>}
              {next && <button type="button" className="mx-auto block min-h-11 px-3 text-sm font-bold text-amber-100 underline" onClick={openGift}>
                {ar ? "افتح الهدية التالية" : "Open next gift"}
              </button>}
            </div>
            </div> : panel === "gift" && failed && next ? <div role="alert">
              <p>{ar ? "ما وصلنا تأكيد الفتح. جرّب مرة ثانية." : "We couldn’t confirm the gift. Try again."}</p>
              <button type="button" className="mt-3 min-h-11 rounded-xl bg-[#ffdc8f] px-5 font-bold text-[#0e2046]" onClick={openGift}>{openLabel}</button>
            </div> : <ul className="space-y-3 text-start">{opened.map(g => <li key={g.day} className="rounded-2xl bg-white/10 p-3">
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
