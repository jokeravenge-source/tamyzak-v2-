import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Flame, Leaf, Orbit, RefreshCw, Trophy, Waves, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";
import FeatureIcon3D from "../ui/FeatureIcon3D";
import CharacterAvatar from "../CharacterAvatar";
import HouseScarf from "../HouseScarf";
import { useProfileCharacter } from "@/hooks/useProfileCharacter";
import { cupRequest, outfitKey, useCupOutfit, type Member, type Score } from "@/lib/houseCup";
import { houses, type House } from "@/lib/houseColors";
import "./HouseCup.css";

const crests = { 1: Flame, 2: Waves, 3: Leaf, 4: Orbit };
const ids = [1, 2, 3, 4] as const;
type Props = { userId: string; language: "ar" | "en" };

export default function HouseCup({ userId, language }: Props) {
  const outfit = useCupOutfit(userId);
  if (!outfit.isSuccess) return null;
  const ar = language === "ar";
  return <Dialog>
    <DialogTrigger asChild>
      <button type="button" data-home-tone="challenge" className="cup-entry home-illustrated-card group grid w-full items-center gap-4 rounded-3xl border p-4 text-start">
        <span className="w-14"><FeatureIcon3D icon={Trophy} /></span>
        <span className="min-w-0">
          <span className="block text-lg font-black">{ar ? "كأس بيوت تميّزك" : "Tamayzak House Cup"}</span>
          <span className="mt-1 block text-sm">{ar ? "اكتشف بيتك واجمع النقاط وياه" : "Find your house and earn points together"}</span>
        </span>
        <span className="cup-ribbons" aria-hidden="true">{ids.map(id => <i key={id} style={{ backgroundColor: houses[id].fabric, color: houses[id].trim }} />)}</span>
      </button>
    </DialogTrigger>
    <DialogContent dir={ar ? "rtl" : "ltr"} className="gap-2 rounded-3xl p-4 sm:p-5">
      <DialogTitle className="pe-10 text-start text-xl font-black">{ar ? "كأس بيوت تميّزك" : "Tamayzak House Cup"}</DialogTitle>
      <DialogDescription className="text-start leading-relaxed">
        {ar ? "القرعة تختارلك بيت من الأقل عدداً مرّة وحدة. كل نقطة تكسبها بعد الانضمام تنحسب لبيتك، عدا منح الإدارة. رصيدك يبقى إلك."
          : "One draw assigns you to a house with the fewest members. New points count from joining, excluding admin grants. You keep your points."}
      </DialogDescription>
      <CupBoard userId={userId} language={language} />
    </DialogContent>
  </Dialog>;
}

function CupBoard({ userId, language }: Props) {
  const ar = language === "ar";
  const profile = useProfileCharacter(userId);
  const qc = useQueryClient();
  const key = ["house-cup", userId] as const;
  const standings = useQuery({ queryKey: key, queryFn: () => cupRequest("board"), retry: false,
    refetchInterval: 60000, refetchOnWindowFocus: true });
  const [busy, setBusy] = useState<"join" | "wear" | "remove" | null>(null);
  const [failed, setFailed] = useState(false);
  const [reveal, setReveal] = useState(false);
  const lock = useRef(false);
  const drawing = busy === "join";
  const member = drawing ? null : standings.data?.member;
  const board = standings.data?.board;
  const selected = member && houses[member.house];
  const format = (value: number) => value.toLocaleString(ar ? "ar-IQ" : "en");
  async function act(action: "join" | "wear" | "remove") {
    if (lock.current) return;
    lock.current = true;
    setBusy(action); setFailed(false); setReveal(false);
    try {
      const animate = action === "join" && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const [result] = await Promise.all([cupRequest(action), animate ? new Promise(resolve => setTimeout(resolve, 2350)) : null]);
      await Promise.all([qc.cancelQueries({queryKey: key}), qc.cancelQueries({queryKey: outfitKey(userId)})]);
      qc.setQueryData(outfitKey(userId), result.member);
      qc.setQueryData(key, (previous: {member: Member | null; board?: Score[]} | undefined) => ({ ...previous, member: result.member }));
      if (action === "join") {
        setReveal(true);
        void qc.invalidateQueries({queryKey: key});
      }
    } catch { setFailed(true); }
    finally { lock.current = false; setBusy(null); }
  }
  const message = ar ? "تعذّر الاتصال بالمسابقة. جرّب مرة ثانية." : "Couldn’t reach the competition. Try again.";
  if (!board) return standings.isError ? <div role="alert">{message}
    <button className="min-h-11 px-3 font-bold text-primary" onClick={() => void standings.refetch()}>{ar ? "إعادة المحاولة" : "Retry"}</button>
  </div> : <p role="status">{ar ? "نحمّل ترتيب البيوت…" : "Loading houses…"}</p>;
  const mine = board.find(row => row.house === member?.house);
  return <div className="grid min-w-0 gap-2">
    <div className="cup-stage" data-drawing={drawing} data-reveal={reveal} aria-hidden="true">
      <div className="cup-orbit">{ids.map(id => {
        const Crest = crests[id];
        return <i key={id} style={{ backgroundColor: houses[id].fabric, borderColor: houses[id].trim }}><Crest size={21}/></i>;
      })}</div>
      <div className="cup-center">
        {profile.data ? <CharacterAvatar gender={profile.data.gender} traits={profile.data.traits} size={138}
          scarf={member?.wearing ? member.house : undefined} /> :
          member ? <div className="w-24"><HouseScarf house={member.house}/></div> : <Sparkles size={52}/>}
      </div>
    </div>
    <div role="status" className="text-center">
      <p className="text-lg font-black">{drawing ? (ar ? "القرعة تدور…" : "Drawing your house…") : selected
        ? (ar ? "بيتك هو " + selected.ar : "House " + selected.en) : (ar ? "أي وشاح راح يكون إلك؟" : "Which scarf will be yours?")}</p>
      {mine && <p className="text-sm text-muted-foreground">{ar ? "مساهمتك" : "Your contribution"} · {format(mine.mine)} {ar ? "نقطة" : "pts"}</p>}
    </div>
    <button className="min-h-12 rounded-2xl bg-primary px-4 py-2 font-bold text-primary-foreground disabled:opacity-60"
      disabled={!!busy} onClick={() => void act(!member ? "join" : member.wearing ? "remove" : "wear")}>
      {busy ? (ar ? "لحظة…" : "Please wait…") : !member ? (ar ? "ابدأ القرعة" : "Draw my house")
        : member.wearing ? (ar ? "انزع الوشاح" : "Take off scarf") : (ar ? "البس الوشاح" : "Wear scarf")}
    </button>
    {failed && <p role="alert" className="text-sm text-destructive">{message}</p>}
    <div className="flex items-center justify-between">
      <h3 className="font-black">{ar ? "ترتيب البيوت" : "Standings"}</h3>
      <button className="inline-flex min-h-11 items-center gap-2 px-2 text-sm text-primary" disabled={!!busy || standings.isFetching} onClick={() => void standings.refetch()}>
        <RefreshCw size={16}/>{ar ? "تحديث" : "Refresh"}
      </button>
    </div>
    {standings.isError && <p role="alert">{message}</p>}
    <ol className="grid gap-1.5">{board.map(row => {
      const Crest = crests[row.house], house = houses[row.house];
      const rank = board.findIndex(other => other.points === row.points) + 1;
      return <li key={row.house} className={`flex items-center gap-2 rounded-2xl border bg-card px-3 py-2 ${mine === row ? "border-primary" : "border-border"}`}>
        <b className="text-sm">{format(rank)}</b>
        <span className="rounded-xl p-2 text-white" style={{ background: house.fabric }}><Crest size={19}/></span>
        <div className="min-w-0 flex-1">
          <b>{house[language]}</b> <span className="text-xs text-muted-foreground">· {format(row.members)} {ar ? "طالب" : "members"}</span>
          {row.captain && <p className="truncate text-xs text-muted-foreground">{ar ? "القائد" : "Captain"} · <bdi>{row.isCaptain ? (ar ? "أنت" : "You") : row.captain}</bdi></p>}
        </div>
        <b className="break-all text-sm tabular-nums">{format(row.points)} {ar ? "نقطة" : "pts"}</b>
      </li>;
    })}</ol>
  </div>;
}
