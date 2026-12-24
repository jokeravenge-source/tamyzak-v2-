import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { champagneGownArt } from "@/lib/champagneGownArt";
import { CHAMPAGNE_GOWN_NAME } from "@/lib/champagneGownCharacter";
import type { AppLanguage } from "./LanguageGate";

type Result = { user_id?: string; unlocked?: string[]; ok?: boolean; character_key?: string; reason?: string };
type RedeemRpc = "redeem_champagne_gown_code" | "redeem_space_crown_code";
type LockedCharacter = {
  key: string;
  name: Record<AppLanguage, string>;
  art: string | null | undefined;
  redeem: RedeemRpc;
  english: { current: string; use: string; code: string; unlock: string };
};
type CardProps = { userId: string; language: AppLanguage; selected: boolean; onSelect: () => Promise<void> };
const champagneGown: LockedCharacter = {
  key: "champagne-gown",
  name: CHAMPAGNE_GOWN_NAME,
  art: champagneGownArt,
  redeem: "redeem_champagne_gown_code",
  english: { current: "Champagne gown is your current character", use: "Use champagne gown", code: "Champagne gown unlock code", unlock: "Unlock champagne gown" },
};

const db = supabase as unknown as {
  rpc(name: "character_unlock_status" | RedeemRpc, args?: { access_code: string }):
    PromiseLike<{ data: Result | null; error: unknown }>;
};

export default function ChampagneGownCharacterCard(props: CardProps) {
  return <CodeLockedCharacterCard {...props} character={champagneGown} />;
}

export function CodeLockedCharacterCard({ userId, language, selected, onSelect, character }: CardProps & { character: LockedCharacter }) {
  const { art, key, name, english } = character;
  const ar = language === "ar";
  const t = (arabic: string, english: string) => ar ? arabic : english;
  const inputId = useId();
  const [unlocked, setUnlocked] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [failure, setFailure] = useState<"rate_limited" | "invalid_code" | "unavailable" | "save_failed" | null>(null);
  const live = useRef<string | null>(userId);
  const running = useRef(false);

  useEffect(() => {
    live.current = userId;
    setChecking(true);
    setUnlocked(false);
    if (!userId || !art) return;
    let active = true;
    void Promise.resolve(db.rpc("character_unlock_status")).then(({ data }) => {
      if (active) setUnlocked(data?.user_id === userId && data.unlocked?.includes(key) === true);
    }).catch(() => { /* Remain locked; redeem can recover access. */ }).finally(() => {
      if (active) setChecking(false);
    });
    return () => { active = false; live.current = null; };
  }, [art, key, userId]);

  const redeem = async (event: FormEvent) => {
    event.preventDefault();
    if (!code.trim() || checking || running.current) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    try {
      const { data, error } = await db.rpc(character.redeem, { access_code: code.trim() });
      if (live.current !== userId) return;
      if (!error && data?.ok && data.user_id === userId && data.character_key === key) {
        setCode("");
        setUnlocked(true);
      } else {
        setFailure(data?.reason === "rate_limited" || data?.reason === "invalid_code" ? data.reason : "unavailable");
      }
    } catch {
      if (live.current === userId) setFailure("unavailable");
    } finally {
      running.current = false;
      if (live.current === userId) setBusy(false);
    }
  };

  const select = async () => {
    if (!unlocked || running.current || checking) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    try { await onSelect(); }
    catch { if (live.current === userId) setFailure("save_failed"); }
    finally {
      running.current = false;
      if (live.current === userId) setBusy(false);
    }
  };

  if (!art || !userId) return null;

  const messages = {
    rate_limited: t("محاولات هواية. جرّب بعد ١٥ دقيقة.", "Too many attempts. Try again in 15 minutes."),
    invalid_code: t("الكود مو صحيح. تأكد منه وجرّب مرة ثانية.", "That code is incorrect. Check it and try again."),
    unavailable: t("الفتح مو متاح هسه. جرّب بعدين.", "Unlocking is unavailable right now. Try again later."),
    save_failed: t("تعذّر حفظ الشخصية. جرّب مرة ثانية.", "Could not save the character. Try again."),
  };

  return <section aria-label={name[language]} className="mt-4 rounded-2xl border border-primary/25 bg-primary/5 p-4">
    <div className="flex items-center gap-3">
      <img src={art} alt="" className="h-24 w-20 shrink-0 object-contain" draggable={false} />
      <div>
        <h3 className="font-bold">{name[language]}</h3>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {!checking && !unlocked && <Lock className="size-3 shrink-0" aria-hidden="true" />}
          {checking ? t("جاري التحقق…", "Checking…") : unlocked ? t("مفتوحة بحسابك", "Unlocked for your account") : t("تنفتح بكود خاص", "Unlocks with a code")}
        </p>
      </div>
    </div>
    {!checking && (unlocked ? (
      <button type="button" disabled={busy || selected} aria-pressed={selected} onClick={() => void select()}
        className="mt-3 min-h-11 w-full rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60">
        {selected ? t("هاي شخصيتك الحالية", english.current) : t("استعمال الشخصية", english.use)}
      </button>
    ) : (
      <form onSubmit={redeem} className="mt-3 space-y-2">
        <label htmlFor={inputId} className="text-xs font-semibold">{t("كود فتح الشخصية", english.code)}</label>
        <input id={inputId} type="password" autoComplete="off" maxLength={72} dir="ltr" value={code} disabled={busy}
          onChange={event => setCode(event.target.value)} className="h-11 w-full rounded-xl border border-border bg-background px-3" />
        <button type="submit" disabled={busy || !code.trim()}
          className="min-h-11 w-full rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60">
          {t("افتح الشخصية", english.unlock)}
        </button>
      </form>
    ))}
    {failure && <p role="alert" className="mt-2 text-xs text-destructive">{messages[failure]}</p>}
  </section>;
}
