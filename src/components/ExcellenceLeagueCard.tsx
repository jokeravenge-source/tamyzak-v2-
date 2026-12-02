import { Trophy, ArrowLeft, ArrowRight, Clock3, School } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
export default function ExcellenceLeagueCard({language,onOpen}:{language:AppLanguage;onOpen:()=>void}) {
  const ar=language==="ar", Arrow=ar?ArrowLeft:ArrowRight;
  return <button type="button" dir={ar?"rtl":"ltr"} onClick={onOpen} className="relative isolate w-full overflow-hidden rounded-[1.5rem] border border-indigo-300/20 bg-gradient-to-br from-[#14234e] via-[#284ea0] to-[#4775ce] p-4 text-start text-white shadow-md sm:p-5">
    <div aria-hidden="true" className="absolute -end-12 -top-12 h-44 w-44 rounded-full border-[18px] border-white/10"/>
    <div aria-hidden="true" className="absolute -bottom-16 end-9 h-44 w-44 rounded-full border border-white/20"/>
    <div className="relative flex items-center gap-4">
      <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl border border-amber-200/30 bg-gradient-to-br from-amber-100/25 to-amber-400/10"><Trophy aria-hidden="true" className="h-12 w-12 text-amber-200 drop-shadow-md"/></div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 text-[11px] font-bold tracking-wide text-blue-100">{ar?"بطولة المدارس • 2027":"SCHOOLS LEAGUE • 2027"}</div>
        <h2 className="text-xl font-black sm:text-2xl">{ar?"دوري المتميّزين":"Excellence League"}</h2>
        <p className="mt-1 text-sm text-blue-100">{ar?"كل ساعة تدرسها ترفع ترتيب مدرستك":"Every study hour lifts your school"}</p>
      </div><Arrow aria-hidden="true" className="h-5 w-5 shrink-0"/>
    </div>
    <div className="relative mt-4 flex flex-wrap items-center gap-3 border-t border-white/15 pt-3 text-xs font-semibold text-blue-50"><span className="flex items-center gap-1.5"><School className="size-4"/>{ar?"اختر مدرستك":"Choose your school"}</span><span className="flex items-center gap-1.5"><Clock3 className="size-4"/>{ar?"نافس بساعات الدراسة":"Compete with study hours"}</span></div>
  </button>;
}
