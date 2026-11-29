import { useEffect, useState } from "react";
import { ArrowUpLeft, ArrowUpRight, FlaskConical, Clock3, Trophy, ShieldCheck } from "lucide-react";
import type { AppLanguage } from "./LanguageGate";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "./ui/dialog";
import AhmedNadawiContest from "./AhmedNadawiContest";
import AhmedNadawiLeaderboard from "./AhmedNadawiLeaderboard";
import { canTestNadawiContest, type AhmedCurriculum } from "@/lib/ahmedNadawiContestApi";

const title = "مسابقة الأستاذ أحمد النداوي";
export default function AhmedNadawiContestCard({ language }: { language: AppLanguage }) {
  const ar = language === "ar";
  const [open, setOpen] = useState(false);
  const [canTest, setCanTest] = useState(false);
  const [view, setView] = useState<"contest" | "rank" | "test">("contest");
  const [curriculum, setCurriculum] = useState<AhmedCurriculum>(language);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setCanTest(false);
    void canTestNadawiContest().then(value => { if (active) setCanTest(value); });
    return () => { active = false; };
  }, [open]);
  const Arrow = ar ? ArrowUpLeft : ArrowUpRight;
  return <Dialog open={open} onOpenChange={value => { setOpen(value); if (value) setView("contest"); }}>
    <DialogTrigger asChild>
      <button type="button" aria-label={title} dir={ar ? "rtl" : "ltr"} className="group relative mb-5 flex w-full items-center gap-4 overflow-hidden rounded-3xl border border-emerald-300/30 bg-gradient-to-br from-[#103447] via-[#17576a] to-[#298c83] p-4 text-start text-white shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 sm:p-6">
        <span aria-hidden="true" className="relative grid h-24 w-24 shrink-0 place-items-center rounded-3xl border border-emerald-200/30 bg-emerald-200/15 shadow-inner sm:h-32 sm:w-32"><FlaskConical className="h-14 w-14 text-emerald-100 drop-shadow-lg sm:h-20 sm:w-20" strokeWidth={1.5}/></span>
        <span className="min-w-0 flex-1"><span className="mb-2 inline-flex rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold text-emerald-100">{ar ? "تحدّي الكيمياء • الفصل الثاني" : "Chemistry challenge · Chapter 2"}</span><span dir="rtl" className="block text-lg font-black leading-8 sm:text-2xl">{title}</span><span className="mt-2 flex items-center gap-1.5 text-xs text-emerald-100 sm:text-sm"><Clock3 className="h-4 w-4 shrink-0"/>{ar ? "اليوم ٨:٣٠ مساءً بتوقيت بغداد • ٢٠ سؤال" : "29 Nov · 8:30 PM Baghdad time · 20 questions"}</span></span>
        <Arrow className="hidden h-9 w-9 shrink-0 rounded-full bg-white/10 p-2 sm:block" aria-hidden="true"/>
      </button>
    </DialogTrigger>
    <DialogContent dir={ar ? "rtl" : "ltr"} className="max-h-[90dvh] overflow-y-auto rounded-3xl border-cyan-200/20 bg-[#101f42] p-5 text-white sm:p-7">
      <DialogTitle dir="rtl" className="text-center text-xl font-black leading-8">{title}</DialogTitle>
      <DialogDescription className="text-center text-blue-100">{ar ? "الكيمياء — الاتزان الكيميائي — الفصل الثاني" : "Chemistry — Chemical Equilibrium — Chapter 2"}</DialogDescription>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={view==="contest"} onClick={()=>setView("contest")} className="min-h-11 flex-1 rounded-xl border border-white/25 bg-white/10 px-3 text-sm font-bold">{ar ? "المسابقة" : "Competition"}</button>
        <button type="button" aria-pressed={view==="rank"} onClick={()=>setView("rank")} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3 text-sm font-bold"><Trophy size={16}/>{ar ? "لوحات الترتيب" : "Leaderboards"}</button>
        {canTest && <button type="button" aria-pressed={view==="test"} onClick={()=>setView("test")} className="flex min-h-11 items-center gap-2 rounded-xl border border-amber-200/40 bg-amber-100/10 px-3 text-sm font-bold"><ShieldCheck size={16}/>{ar ? "تجربة أدمن" : "Admin test"}</button>}
      </div>
      {view==="rank" ? <><div className="grid grid-cols-2 gap-2">{(["ar","en"] as const).map(value=><button key={value} type="button" aria-pressed={curriculum===value} onClick={()=>setCurriculum(value)} className="min-h-11 rounded-xl border border-white/25 px-3 text-sm font-bold aria-pressed:bg-cyan-200/20">{value==="ar"?(ar ? "ترتيب العربي" : "Arabic leaderboard"):(ar ? "ترتيب الإنكليزي" : "English leaderboard")}</button>)}</div><AhmedNadawiLeaderboard key={curriculum} language={language} curriculum={curriculum}/></> : <AhmedNadawiContest key={view} language={language} adminTest={view==="test"}/>}
    </DialogContent>
  </Dialog>;
}
