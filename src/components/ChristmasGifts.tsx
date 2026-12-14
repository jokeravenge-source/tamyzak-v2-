import { useContext, useRef, useState } from "react";
import { Crown, Gift, Heart, Moon, Timer } from "lucide-react";
import { christmasGifts, giftCopy, isCup, WinterAccount, type ChristmasGift } from "@/lib/christmasGifts";
import { PREMIUM_ACCESS_CHANGED_EVENT } from "@/lib/premium";
import { claimPremiumCelebration } from "@/lib/premiumCelebration";
import { safeLocalStorage } from "@/lib/safeStorage";
import { applyTheme, getInitialTheme, THEME_STORAGE_KEY } from "./ThemePicker";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import FeatureIcon3D from "./ui/FeatureIcon3D";
import WinterCup from "./WinterCup";
import WinterVillage from "./WinterVillage";

type Props = { userId: string; language: "ar" | "en"; onTimer: () => void; onLaws: () => void };
const PRIOR_THEME = "tmz:before-christmas-theme";

export default function ChristmasGifts(props: Props) {
  const account = useContext(WinterAccount);
  return account && account.status !== null && (!account.status || account.status.userId === props.userId) ? <GiftCard key={props.userId} {...props} /> : null;
}

function GiftCard({ userId, language, onTimer, onLaws }: Props) {
  const ar = language === "ar";
  const [night, setNight] = useState(() => getInitialTheme() === "christmas-night");
  const { status, accept, refresh, failed: readFailed } = useContext(WinterAccount)!;
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [result, setResult] = useState<ChristmasGift | null>(null);
  const opening = useRef(false);
  const gifts = status?.gifts ?? [];
  const sealed = gifts.filter(g => !g.reward);
  const opened = gifts.filter(g => g.reward).reverse();
  const next = sealed[0];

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
    setHistoryOpen(false);
    setFailed(false);
    setDialog(true);
    setResult(null);
    try {
      const [data] = await Promise.all([
        christmasGifts(userId, next.day),
        new Promise(resolve => window.setTimeout(resolve, 650)),
      ]);
      if (!data) { accept(null); return; }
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

  if (status === null) return null;
  const progress = status?.progress ?? 0;
  const title = ar ? "هدايا المثابرة" : "Streak gifts";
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
  return (
    <section className="winter-card mb-4 p-4 sm:p-5" dir={ar ? "rtl" : "ltr"} aria-label={title}>
      <WinterVillage />
      <div className="winter-snow" aria-hidden="true" />
      <div className="relative w-[68%] sm:w-[60%]">
        <button type="button" onClick={toggleTheme} aria-pressed={night} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-amber-100/30 bg-[#091632]/75 px-3 text-xs font-bold text-[#ffe6a3]">
          <Moon size={16} aria-hidden="true" />{night ? (ar ? "رجّع ثيمي" : "Restore theme") : (ar ? "فعّل ليلة الكريسميس" : "Try Christmas Night")}
        </button>
        <h2 className="mt-2 text-xl font-black sm:text-2xl">{title}</h2>
        <p className="mt-1 text-sm font-semibold text-blue-50">{ar ? "كل ٣ أيام متواصلة إلك هدية، لغاية ٣١ كانون الأول." : "A gift every 3 streak days through December 31."}</p>
        {readFailed && !next ? <button type="button" onClick={refresh} className="min-h-11 text-sm font-bold underline">{ar ? "تعذّر تحميل الهدايا، أعد المحاولة" : "Gifts unavailable. Retry"}</button>
          : !status ? <p className="mt-3 text-xs" role="status">{ar ? "نتحقّق من هداياك…" : "Checking your gifts…"}</p>
          : next ? <button type="button" disabled={busy} onClick={openGift} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-2xl bg-[#ffda84] px-4 text-sm font-black text-[#111e42] shadow-lg hover:brightness-105">
            <Gift size={19} aria-hidden="true" /> {openLabel}{sealed.length > 1 && ` (${sealed.length})`}
          </button> : <div className="mt-3 flex max-w-52 flex-wrap items-center gap-2">
            <div className="flex gap-1.5" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={3} aria-valuenow={progress}>
              {[1,2,3].map(n => <span key={n} className={`h-2 w-6 rounded-full ${progress >= n ? "bg-[#ffda84]" : "bg-white/30"}`} />)}
            </div>
            <span className="text-xs font-bold">{ar ? ["باقي ٣ أيام", "باقي يومين", "باقي يوم"][progress] : `${3-progress} ${progress === 2 ? "day" : "days"} to go`}</span>
          </div>}
        {opened.length > 0 && <button type="button" className="block min-h-11 rounded-xl text-sm font-bold text-amber-100 underline underline-offset-4" disabled={busy} onClick={() => { setHistoryOpen(true); setResult(null); setDialog(true); }}>{history} ({opened.length})</button>}
      </div>
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent dir={ar ? "rtl" : "ltr"} className="max-w-sm rounded-3xl border-amber-200/30 bg-[#0e2046] p-6 text-center text-white [&>button:last-child]:hover:bg-white/10">
          <DialogTitle className="px-6 text-xl font-black">{historyOpen ? history : title}</DialogTitle>
          <DialogDescription className="sr-only">{ar ? "هداياك لغاية رأس السنة بتوقيت بغداد" : "Your rewards until New Year in Baghdad"}</DialogDescription>
          {busy ? <div role="status"><span className="winter-gift" aria-hidden="true"><i/><i/></span>{ar ? "نفتح هديتك…" : "Unwrapping…"}</div>
            : result ? <div className="winter-reveal space-y-4" role="status">
              {isCup(result) ? <div className="mx-auto w-28"><WinterCup cocoa={result.reward === "cocoa"} /></div>
                : <div className="mx-auto w-20" data-home-tone={result.reward === "premium" ? "points" : "challenge"}><FeatureIcon3D icon={Icon} /></div>}
              <p className="text-lg font-bold leading-relaxed text-[#ffe4a2]">{giftCopy(result, ar)}</p>
              {rewardDetail(result) && <p className="text-sm leading-relaxed">{rewardDetail(result)}</p>}
              {result.reward === "bundle" && <button type="button" className="mx-auto block min-h-11 rounded-xl border border-amber-200 px-4 text-sm font-bold" onClick={onLaws}>{ar ? "افتح قوانين الفيزياء" : "Open Physics Laws"}</button>}
              {(result.reward === "bundle" || isCup(result)) && <button type="button" className="min-h-11 rounded-xl bg-[#ffdc8f] px-5 font-bold text-[#0e2046]" onClick={onTimer}>{ar ? "روح للمؤقت" : "Go to timer"}</button>}
            </div> : !historyOpen && failed && next ? <div role="alert">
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
