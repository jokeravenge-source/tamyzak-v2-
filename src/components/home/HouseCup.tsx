import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, RefreshCw, Trophy } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";
import FeatureIcon3D from "../ui/FeatureIcon3D";
import HouseCeremony from "./HouseCeremony";
import { CupNotReady, CupRegistrationFull, cupRequest, outfitKey, useCupOutfit, type Member, type Score, type CupRegistration } from "@/lib/houseCup";
import HouseCrest from "../HouseCrest";
import { houses, houseIds } from "@/lib/houseColors";
import "./HouseCup.css";

type Props = { userId: string; language: "ar" | "en" };

// One-time Home card launch, independent of the viewer's time zone.
const opensAt = Date.parse("2027-01-02T12:00:00+03:00");

function useLaunchLock() {
  const [locked, setLocked] = useState(() => Date.now() < opensAt);
  useEffect(() => {
    if (!locked) return;
    let timer: number;
    const sync = () => {
      window.clearTimeout(timer);
      const remaining = opensAt - Date.now();
      if (remaining <= 0) setLocked(false);
      else timer = window.setTimeout(sync, Math.min(remaining, 2147483647));
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [locked]);
  return locked;
}

export default function HouseCup({ userId, language }: Props) {
  const locked = useLaunchLock();
  const outfit = useCupOutfit(locked ? "" : userId);
  const preview = !userId || outfit.error instanceof CupNotReady;
  const ar = language === "ar";
  return <Dialog>
    <DialogTrigger asChild>
      <button type="button" disabled={locked} data-home-tone="challenge" className="cup-entry disabled:cursor-not-allowed disabled:opacity-100 home-illustrated-card group grid w-full items-center gap-3 rounded-3xl border px-3 py-3 text-start sm:gap-4 sm:px-5 sm:py-4">
        <span className="w-12 sm:w-16" data-home-tone="points"><FeatureIcon3D icon={locked ? LockKeyhole : Trophy} /></span>
        <span className="min-w-0">
          <span className="block text-base font-black leading-snug sm:text-xl">{ar ? "كأس بيوت تميّزك" : "Tamayzak House Cup"}</span>
          <span className="mt-1 block text-sm font-semibold">
            {locked ? (ar ? "ينفتح الساعة ١٢ الظهر بتوقيت بغداد" : "Opens at noon · Baghdad time")
              : preview ? (ar ? "جرّب أوشحة البيوت الأربعة" : "Try on the four house scarves")
              : outfit.data ? (ar ? "شوف ترتيب بيتك ومساهمتك" : "View your house rank and points")
              : (ar ? "اكتشف البيوت الأربعة" : "Discover the four houses")}
          </span>
        </span>
        <span className="cup-shields" aria-hidden="true">
          {houseIds.map(house => <HouseCrest key={house} house={house} />)}
        </span>
      </button>
    </DialogTrigger>
    <DialogContent dir={ar ? "rtl" : "ltr"} className="house-dialog gap-0 rounded-3xl p-0">
      <DialogTitle className="sr-only">{ar ? "كأس بيوت تميّزك" : "Tamayzak House Cup"}</DialogTitle>
      <DialogDescription className="sr-only">
        {preview ? (ar ? "معاينة الأوشحة فقط" : "Scarf preview only") : ar ? "القرعة تختارلك بيت من الأقل عدداً مرّة وحدة. كل نقطة تكسبها بعد الانضمام تنحسب لبيتك، عدا منح الإدارة. رصيدك يبقى إلك."
          : "One draw assigns you to a house with the fewest members. New points count from joining, excluding admin grants. You keep your points."}
      </DialogDescription>
      {userId ? <CupBoard userId={userId} language={language} /> : <HouseCeremony userId="" ar={ar} preview />}
    </DialogContent>
  </Dialog>;
}

function CupBoard({ userId, language }: Props) {
  const ar = language === "ar";

  const qc = useQueryClient();
  const key = ["house-cup", userId] as const;
  const standings = useQuery({ queryKey: key, queryFn: () => cupRequest("board"), retry: false,
    refetchInterval: query => query.state.error instanceof CupNotReady ? false : 60000, refetchOnWindowFocus: true });
  const [busy, setBusy] = useState<"join" | "wear" | "remove" | null>(null);
  const [failed, setFailed] = useState(false);
  const [reveal, setReveal] = useState(false);
  const lock = useRef(false);
  const drawing = busy === "join";
  const member = drawing ? null : standings.data?.member;
  const board = standings.data?.board;
  const registration = standings.data?.registration;
  const registrationClosed = !!registration?.closed;

  const format = (value: number) => value.toLocaleString(ar ? "ar-IQ" : "en");
  async function act(action: "join" | "wear" | "remove") {
    if (lock.current || (action === "join" && registrationClosed && !member)) return;
    lock.current = true;
    setBusy(action); setFailed(false); setReveal(false);
    try {
      const animate = action === "join" && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const [result] = await Promise.all([cupRequest(action), animate ? new Promise(resolve => setTimeout(resolve, 2950)) : null]);
      await Promise.all([qc.cancelQueries({queryKey: key}), qc.cancelQueries({queryKey: outfitKey(userId)})]);
      qc.setQueryData(outfitKey(userId), result.member);
      qc.setQueryData(key, (previous: {member: Member | null; board?: Score[]; registration?: CupRegistration} | undefined) => ({ ...previous, member: result.member, registration: result.registration ?? previous?.registration }));
      if (action === "join") {
        setReveal(true);
        void qc.invalidateQueries({queryKey: key});
      }
    } catch (error) {
      if (error instanceof CupRegistrationFull) {
        qc.setQueryData(key, (previous: {member: Member | null; board?: Score[]; registration?: CupRegistration} | undefined) => ({ ...previous, member: previous?.member ?? null, registration: error.registration }));
        void qc.invalidateQueries({queryKey: key});
      } else setFailed(true);
    }
    finally { lock.current = false; setBusy(null); }
  }
  const message = ar ? "تعذّر الاتصال بالمسابقة. جرّب مرة ثانية." : "Couldn’t reach the competition. Try again.";
  if (!board && standings.error instanceof CupNotReady) {
    return <HouseCeremony userId={userId} ar={ar} preview />;
  }
  if (!board) return standings.isError ? <div className="p-6 pe-12" role="alert">{message}
    <button className="min-h-11 px-3 font-bold text-primary" onClick={() => void standings.refetch()}>{ar ? "إعادة المحاولة" : "Retry"}</button>
  </div> : <p className="p-6 pe-12" role="status">{ar ? "نحمّل ترتيب البيوت…" : "Loading houses…"}</p>;
  const mine = board.find(row => row.house === member?.house);
  return <div className="grid min-w-0 gap-2">
    <HouseCeremony userId={userId} ar={ar} member={member} busy={busy} reveal={reveal} registrationClosed={registrationClosed} onAction={act} />
    <div className="grid gap-2 px-4 pb-4">
    {mine && <p className="text-center text-sm font-bold">{ar ? "مساهمتك" : "Your contribution"} · {format(mine.mine)} {ar ? "نقطة" : "pts"}</p>}
    {failed && <p role="alert" className="text-sm text-destructive">{message}</p>}
    <div className="flex items-center justify-between">
      <h3 className="font-black">{ar ? "ترتيب البيوت" : "Standings"}</h3>
      <button className="inline-flex min-h-11 items-center gap-2 px-2 text-sm text-primary" disabled={!!busy || standings.isFetching} onClick={() => void standings.refetch()}>
        <RefreshCw size={16}/>{ar ? "تحديث" : "Refresh"}
      </button>
    </div>
    {standings.isError && <p role="alert">{message}</p>}
    <ol className="grid gap-1.5">{board.map(row => {
      const house = houses[row.house];
      const rank = board.findIndex(other => other.points === row.points) + 1;
      return <li key={row.house} className={`flex items-center gap-2 rounded-2xl border bg-card px-3 py-2 ${mine === row ? "border-primary" : "border-border"}`}>
        <b className="text-sm">{format(rank)}</b>
        <HouseCrest className="w-9 shrink-0" house={row.house}/>
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <b>{house[language]}</b> <span className="text-xs text-muted-foreground">· {format(row.members)}{registration ? ` / ${format(registration.perHouseLimit)}` : ""} {ar ? "طالب" : "members"}</span>
          {row.captain && <p className="truncate text-xs text-muted-foreground">{ar ? "القائد" : "Captain"} · <bdi>{row.isCaptain ? (ar ? "أنت" : "You") : row.captain}</bdi></p>}
        </div>
        <b className="break-all text-sm tabular-nums">{format(row.points)} {ar ? "نقطة" : "pts"}</b>
      </li>;
    })}</ol>
    </div>
  </div>;
}
