import { useEffect, useState } from "react";
import { ChevronDown, Clock3, Crown, Medal, Trophy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Place = { place: number; seconds: number };
type Leader = Place & { username: string };
type DailyRanks = { day: string; ready: boolean; leaders: Leader[]; own: Place | null };
type RankState = DailyRanks | "loading" | "error";
type RanksRpc = (name: "get_session_daily_ranks") => PromiseLike<{
  data: DailyRanks | null; error: unknown;
}>;

export default function SessionDailyRanks({ language }: { language: "ar" | "en" }) {
  const ar = language === "ar";
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<RankState>("loading");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let loading = false;
    const load = async () => {
      if (loading) return;
      loading = true;
      try {
        const { data, error } = await (supabase.rpc as unknown as RanksRpc).call(supabase, "get_session_daily_ranks");
        if (!cancelled) setState(error || !data ? "error" : data);
      } catch {
        if (!cancelled) setState("error");
      } finally {
        loading = false;
      }
    };
    void load();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = window.setInterval(refreshWhenVisible, 60_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [open, revision]);

  const count = new Intl.NumberFormat(ar ? "ar-IQ" : "en");
  const time = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor(seconds / 60) % 60;
    const secs = seconds % 60;
    return ar
      ? `${hours ? count.format(hours) + " س " : ""}${count.format(mins)} د ${count.format(secs)} ث`
      : `${hours ? hours + " h " : ""}${mins} m ${secs} s`;
  };
  const refresh = () => {
    setState("loading");
    setRevision((n) => n + 1);
  };

  return (
    <details dir={ar ? "rtl" : "ltr"} className="group mt-5 min-w-0 overflow-hidden rounded-[1.45rem] border border-primary/20 bg-card shadow-sm" onToggle={(e) => {
      setOpen(e.currentTarget.open);
      if (!e.currentTarget.open) setState("loading");
    }}>
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-[1.45rem] px-4 py-4 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden sm:px-5">
        <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl border border-amber-300/60 bg-gradient-to-br from-amber-50 via-amber-100 to-amber-300 text-amber-950 shadow-[0_3px_0_#b78126] dark:from-amber-100 dark:to-amber-500">
          <Trophy className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-black leading-tight text-foreground sm:text-lg">{ar ? "ترتيب السشنات اليومي" : "Daily session rankings"}</span>
          <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{ar ? "شوف مراكز الطلاب ووقت دراستك المحفوظ" : "See the leaderboard and your recorded study time"}</span>
        </span>
        <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted-foreground motion-safe:transition-transform group-open:rotate-180" />
      </summary>
      {open && <div className="space-y-4 border-t border-border/70 px-4 pb-5 pt-4 text-sm sm:px-5">
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
          <Clock3 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {ar ? "حسب وقت الدراسة المحفوظ. ينتهي اليوم الساعة ١٢ بالليل بتوقيت بغداد."
            : "Based on recorded study time. Each day ends at midnight Baghdad time."}
        </p>
        {state === "loading" ? <p role="status" className="rounded-xl border border-border bg-muted/30 p-4">{ar ? "دا نحمّل الترتيب..." : "Loading rankings…"}</p>
          : state === "error" || !state.ready ? <div role="status" className="rounded-xl border border-border bg-muted/30 p-4">
            <p className="font-semibold">{state === "error" ? (ar ? "تعذّر تحميل الترتيب." : "Couldn’t load the rankings.")
              : (ar ? "ترتيب البارحة بعده مو جاهز." : "Yesterday’s rankings aren’t ready yet.")}</p>
            <button type="button" onClick={refresh} className="mt-3 min-h-11 rounded-lg border border-primary/25 bg-background px-3 font-semibold text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {ar ? "أعد المحاولة" : "Try again"}
            </button>
          </div> : <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-black text-foreground">{ar ? "نتيجة البارحة" : "Yesterday’s results"}</h2>
              <time dateTime={state.day} dir="ltr" className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-semibold tabular-nums text-muted-foreground">{state.day}</time>
            </div>
            {state.own
              ? <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3">
                <p className="min-w-0 text-sm font-bold text-foreground">
                  {ar ? "ترتيبك" : "Your rank"}: <bdi className="ms-1 text-xl font-black tabular-nums text-primary">#{count.format(state.own.place)}</bdi>
                </p>
                <bdi className="text-sm font-bold tabular-nums text-foreground">{time(state.own.seconds)}</bdi>
              </div>
              : <p className="rounded-xl border border-border bg-muted/25 px-3 py-3 text-muted-foreground">{ar ? "ما عندك وقت دراسة محفوظ لهاليوم." : "You have no recorded study time for that day."}</p>}
            {state.leaders.length ? <ul className="grid min-w-0 gap-2" aria-label={ar ? "أفضل المراكز الظاهرة" : "Top visible places"}>
              {state.leaders.map(({ place, seconds, username }) => {
                const podiumTone = place === 1
                  ? "border-amber-300/70 bg-amber-100/50 dark:border-amber-500/40 dark:bg-amber-500/10"
                  : place === 2
                    ? "border-slate-300 bg-slate-100/70 dark:border-slate-500/50 dark:bg-slate-400/10"
                    : place === 3
                      ? "border-orange-300/70 bg-orange-100/50 dark:border-orange-500/40 dark:bg-orange-500/10"
                      : "border-border/80 bg-background/50";
                const medalTone = place === 1
                  ? "border-amber-300 bg-amber-200 text-amber-950 dark:bg-amber-300"
                  : place === 2
                    ? "border-slate-300 bg-slate-200 text-slate-900 dark:bg-slate-300"
                    : place === 3
                      ? "border-orange-300 bg-orange-200 text-orange-950 dark:bg-orange-300"
                      : "border-border bg-muted text-foreground";
                return <li key={username} data-rank={place} className={`grid min-w-0 grid-cols-[3rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2.5 sm:grid-cols-[3rem_minmax(0,1fr)_auto] ${podiumTone}`}>
                  <span aria-hidden="true" className={`row-span-2 grid min-h-11 min-w-0 place-items-center rounded-lg border py-1 text-xs font-black leading-tight tabular-nums sm:row-span-1 ${medalTone}`}>
                    {place === 1 ? <Crown className="size-4" /> : place === 2 || place === 3 ? <Medal className="size-4" /> : null}
                    <bdi>#{count.format(place)}</bdi>
                  </span>
                  <span className="sr-only">{ar ? "المركز" : "Rank"} {count.format(place)}</span>
                  <bdi className="min-w-0 break-all text-sm font-bold text-foreground">@{username}</bdi>
                  <bdi className="col-start-2 justify-self-start text-xs font-semibold tabular-nums text-muted-foreground sm:col-start-3 sm:justify-self-end sm:text-sm">{time(seconds)}</bdi>
                </li>;
              })}
            </ul> : <p className="rounded-xl border border-dashed border-border px-4 py-5 text-center text-muted-foreground">{ar ? "ماكو نتائج مشاركة بهاي القائمة." : "No results were shared on this board."}</p>}
          </>}
      </div>}
    </details>
  );
}
