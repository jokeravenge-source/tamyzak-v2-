import { type ReactNode, useState } from "react";
import { Snowflake } from "lucide-react";
import { hasWinterBundle, isCup, useWinterGifts, winterRewards } from "@/lib/christmasGifts";
import { safeLocalStorage } from "@/lib/safeStorage";
import WinterCup from "./WinterCup";
import "./ChristmasNight.css";

export default function AuroraTimer({ userId, language, children }: {
  userId: string | null; language: "ar" | "en"; children: ReactNode;
}) {
  const gifts = useWinterGifts(userId);
  const key = "tmz:aurora-timer:" + userId;
  const [show, setShow] = useState(() => safeLocalStorage.getItem(key) !== "off");
  const [cupsVisible, setCupsVisible] = useState(() => safeLocalStorage.getItem(key + ":cups") !== "off");
  const unlocked = hasWinterBundle(gifts);
  const cups = winterRewards(gifts?.gifts).filter(g => isCup(g) && g.expiresAt && Date.parse(g.expiresAt) > Date.now());
  const ar = language === "ar";
  return <>
    {(unlocked || cups.length > 0) && <div className="flex flex-wrap items-center justify-center gap-2">
      {unlocked && <button type="button" aria-pressed={show}
        onClick={() => { safeLocalStorage.setItem(key, show ? "off" : "on"); setShow(!show); }}
        className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-bold text-foreground">
        <Snowflake size={17} aria-hidden="true" />{ar ? "ثيم الشفق القطبي" : "Aurora timer"}
        <span className={`h-3 w-3 rounded-full border ${show ? "bg-emerald-400" : "bg-muted"}`} />
      </button>}
      {cups.length > 0 && <button type="button" aria-pressed={cupsVisible}
        onClick={() => { safeLocalStorage.setItem(key + ":cups", cupsVisible ? "off" : "on"); setCupsVisible(!cupsVisible); }}
        className="min-h-11 rounded-full border border-border bg-card px-4 text-sm font-bold text-foreground">
        {ar ? (cupsVisible ? "إخفاء الأكواب" : "إظهار الأكواب") : (cupsVisible ? "Hide mugs" : "Show mugs")}
      </button>}
    </div>}
    <div className={`min-w-0 py-5 text-center [container-type:inline-size] ${show && unlocked ? "winter-aurora" : ""}`}>
      {show && unlocked && <div className="winter-snow" aria-hidden="true" />}
      {cupsVisible && cups.length > 0 && <div className="mb-2 flex justify-center gap-2">
        {cups.map(g => <span className="w-16 sm:w-20" key={g.day + g.reward} role="img"
          aria-label={g.reward === "cocoa" ? (ar ? "هوت چوكليت" : "Hot chocolate") : (ar ? "قهوة" : "Coffee")}>
          <WinterCup cocoa={g.reward === "cocoa"} />
        </span>)}
      </div>}
      {children}
    </div>
  </>;
}
