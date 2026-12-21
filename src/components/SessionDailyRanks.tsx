import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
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
    <details className="mt-5 rounded-2xl border border-border bg-card" onToggle={(e) => {
      setOpen(e.currentTarget.open);
      if (!e.currentTarget.open) setState("loading");
    }}>
      <summary className="min-h-11 cursor-pointer rounded-2xl px-4 py-3 font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Trophy aria-hidden className="me-2 inline h-4 w-4 text-primary" />
        {ar ? "ترتيب السشنات اليومي" : "Daily session rankings"}
      </summary>
      {open && <div className="space-y-3 px-4 pb-4 text-sm">
        <p className="text-muted-foreground">{ar
          ? "حسب وقت الدراسة المحفوظ. ينتهي اليوم الساعة ١٢ بالليل بتوقيت بغداد."
          : "Based on recorded study time. Each day ends at midnight Baghdad time."}</p>
        {state === "loading" ? <p role="status">{ar ? "دا نحمّل الترتيب..." : "Loading rankings…"}</p>
          : state === "error" || !state.ready ? <div role="status">
            <p>{state === "error" ? (ar ? "تعذّر تحميل الترتيب." : "Couldn’t load the rankings.")
              : (ar ? "ترتيب البارحة بعده مو جاهز." : "Yesterday’s rankings aren’t ready yet.")}</p>
            <button type="button" onClick={refresh} className="mt-2 min-h-11 rounded-lg border px-3 font-semibold">
              {ar ? "أعد المحاولة" : "Try again"}
            </button>
          </div> : <>
            <h2 className="font-semibold">{ar ? "نتيجة البارحة" : "Yesterday’s results"} · <time dateTime={state.day} dir="ltr">{state.day}</time></h2>
            {state.own
              ? <p className="rounded-lg bg-primary/10 px-3 py-2 font-semibold">{ar ? "ترتيبك" : "Your rank"}: {count.format(state.own.place)} · {time(state.own.seconds)}</p>
              : <p className="text-muted-foreground">{ar ? "ما عندك وقت دراسة محفوظ لهاليوم." : "You have no recorded study time for that day."}</p>}
            {state.leaders.length ? <ul className="divide-y rounded-lg border px-3" aria-label={ar ? "أفضل المراكز الظاهرة" : "Top visible places"}>
              {state.leaders.map(({ place, seconds, username }) => (
                <li key={username} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span className="tabular-nums">#{count.format(place)}</span>
                  <bdi className="min-w-0 flex-1 break-all">@{username}</bdi>
                  <span className="tabular-nums">{time(seconds)}</span>
                </li>
              ))}
            </ul> : <p className="text-muted-foreground">{ar ? "ماكو نتائج مشاركة بهاي القائمة." : "No results were shared on this board."}</p>}
          </>}
      </div>}
    </details>
  );
}
