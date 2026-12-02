import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Trophy, School, Search, Clock3, Users, RefreshCw, CheckCircle2, ChevronDown, Crown, Medal, TrendingUp, Flag, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { AppLanguage } from "@/components/LanguageGate";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
type SchoolRow={id:number;name:string;governorate:string;district:string;members:number;total_seconds:number;rank:number};
type League={starts_at:string|null;ends_at:string|null;updated_at:string|null;schools:SchoolRow[];my_school_id:number|null;is_admin:boolean;requests:{user_id:string;name:string;governorate:string}[]};
type Rpc=(name:string,args?:Record<string,unknown>)=>PromiseLike<{data:unknown;error:{message:string}|null}>;
async function rpc<T>(name:string,args?:Record<string,unknown>):Promise<T>{const {data,error}=await (supabase.rpc as unknown as Rpc).call(supabase,name,args);if(error)throw Error(error.message);return data as T;}
const podiumTones = [
  { surface: "border-amber-300/35 bg-gradient-to-b from-[#9A671F] via-[#62401E] to-[#382B25]", medal: "from-[#FFF0A3] via-[#E9B846] to-[#AA691E]", ink: "text-amber-100", pedestal: "from-[#BB842E] to-[#7C4B20]", ring: "border-amber-200/60", row: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  { surface: "border-slate-300/30 bg-gradient-to-b from-[#586C89] via-[#374861] to-[#273247]", medal: "from-[#E8F3FF] via-[#A3B9D2] to-[#5B7393]", ink: "text-slate-100", pedestal: "from-[#8196B0] to-[#4B607B]", ring: "border-slate-100/60", row: "bg-slate-400/20 text-slate-700 dark:text-slate-200" },
  { surface: "border-orange-300/30 bg-gradient-to-b from-[#935C3C] via-[#603A31] to-[#3E2B2A]", medal: "from-[#FFD1A4] via-[#D28C58] to-[#945332]", ink: "text-orange-100", pedestal: "from-[#B9794D] to-[#78472F]", ring: "border-orange-200/60", row: "bg-orange-500/15 text-orange-700 dark:text-orange-300" },
];
const normalize=(s:string)=>s.normalize("NFKC").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[\u064B-\u065F\u0640]/g,"").toLowerCase().trim();
export default function ExcellenceLeague({language,userId,onBack,onStudy}:{language:AppLanguage;userId:string|null;onBack:()=>void;onStudy:()=>void}){
 const ar=language==="ar",t=(a:string,b:string)=>ar?a:b,Back=ar?ArrowRight:ArrowLeft;
 const client=useQueryClient(),key=["excellence-league",userId];
 const [query,setQuery]=useState(""),[province,setProvince]=useState(""),[selected,setSelected]=useState<SchoolRow|null>(null),[request,setRequest]=useState(false),[schoolName,setSchoolName]=useState(""),[schoolProvince,setSchoolProvince]=useState(""),[feedback,setFeedback]=useState(""),[limit,setLimit]=useState(30),[adminConfirm,setAdminConfirm]=useState<"start"|"end"|null>(null);
 const feed=useQuery({queryKey:key,queryFn:()=>rpc<League>("get_excellence_league"),enabled:!!userId,staleTime:120000,refetchInterval:120000,refetchIntervalInBackground:false,refetchOnWindowFocus:false,retry:1});
 const data=feed.data,schools=data?.schools??[],mine=schools.find(s=>s.id===data?.my_school_id),ended=!!data?.ends_at;
 const [now,setNow]=useState(()=>Date.now());
 const scheduledStart=data?.starts_at?Date.parse(data.starts_at):null;
 const started=scheduledStart!==null&&now>=scheduledStart;
 const upcoming=scheduledStart!==null&&!started&&!ended;
 useEffect(()=>{if(!upcoming)return;const id=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(id);},[upcoming]);
 useEffect(()=>{if(started&&scheduledStart!==null)void client.invalidateQueries({queryKey:["excellence-league",userId]});},[started,scheduledStart,client,userId]);
 const startLabel=scheduledStart===null?"":new Intl.DateTimeFormat(ar?"ar-IQ":"en-GB",{timeZone:"Asia/Baghdad",hour:"numeric",minute:"2-digit",hour12:true}).format(scheduledStart);
 const remaining=Math.max(0,Math.ceil(((scheduledStart??now)-now)/1000));
 const countdown=[Math.floor(remaining/3600),Math.floor(remaining%3600/60),remaining%60].map(n=>String(n).padStart(2,"0")).join(":");
 const number=new Intl.NumberFormat(ar?"ar-IQ":"en");
 const time=(seconds:number)=>{const h=Math.floor(seconds/3600),m=Math.floor((seconds%3600)/60);return ar?`${number.format(h)} ساعة ${number.format(m)} د`:`${number.format(h)}h ${number.format(m)}m`;};
 const filtered=useMemo(()=>schools.filter(s=>(!province||s.governorate===province)&&normalize(s.name+" "+s.governorate+" "+s.district).includes(normalize(query))),[schools,province,query]);
 const provinces=Array.from(new Set(schools.map(s=>s.governorate))).sort();
 const podium=schools.filter(s=>s.total_seconds>0&&s.rank>=1&&s.rank<=3).sort((a,b)=>a.rank-b.rank||b.total_seconds-a.total_seconds).slice(0,3);
 const leadingSeconds=schools.reduce((best,s)=>Math.max(best,s.total_seconds),0);
 const totalMembers=schools.reduce((sum,s)=>sum+s.members,0);
 const totalSeconds=schools.reduce((sum,s)=>sum+s.total_seconds,0);
 const canJoin=!!data&&!data.my_school_id&&!ended;
 const isFiltering=!!query.trim()||!!province;
 const durationShort=(seconds:number)=>seconds>=3600?number.format(Math.floor(seconds/3600))+t(" س","h")+" "+number.format(Math.floor((seconds%3600)/60))+t(" د","m"):number.format(Math.floor(seconds/60))+t(" د","m");
 const mutation=useMutation({mutationFn:({name,args}:{name:string;args:Record<string,unknown>})=>rpc(name,args),onSuccess:async()=>{setSelected(null);setAdminConfirm(null);setRequest(false);setFeedback(t("تم الحفظ بنجاح","Saved successfully"));await client.invalidateQueries({queryKey:key});},onError:()=>setFeedback(t("تعذّر الحفظ. تأكد من الاتصال وحاول مرة ثانية.","Couldn't save. Please try again."))});
 function change(name:string,args:Record<string,unknown>){setFeedback("");mutation.mutate({name,args});}
 return <main dir={ar?"rtl":"ltr"} className="mx-auto w-full max-w-4xl px-3 pb-28 pt-4 sm:px-6 sm:pt-6">
   <Button variant="ghost" onClick={onBack} className="mb-3 gap-2 rounded-xl"><Back className="size-4"/>{t("الرئيسية","Home")}</Button>
   <header className="relative isolate overflow-hidden rounded-[1.75rem] border border-[#4568BA]/60 bg-gradient-to-br from-[#101C43] via-[#24488F] to-[#3D4D9A] p-4 text-white shadow-xl sm:p-6">
     <div aria-hidden="true" className="pointer-events-none absolute -end-12 -top-20 size-60 rounded-full border-[25px] border-white/[0.08]"/>
     <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -start-16 size-56 rounded-full border border-white/10"/>
     <div className="relative grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_8rem] sm:gap-5">
       <div className="min-w-0">
         <div className="flex flex-wrap items-center gap-2">
           <span className="text-[10px] font-black tracking-widest text-blue-100 sm:text-xs" dir="ltr">SCHOOLS LEAGUE · 2027</span>
           <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/15 px-2 py-1 text-[10px] font-bold"><span className={`size-1.5 rounded-full ${ended?"bg-slate-300":started?"bg-emerald-300":"bg-amber-300"}`}/>{ended?t("انتهى الدوري","Ended"):started?t("الدوري مستمر","In progress"):data?t("التسجيل مفتوح","Registration open"):t("دوري المدارس","Schools league")}</span>
         </div>
         <h1 className="mt-3 text-[clamp(1.45rem,5.8vw,2.5rem)] font-black leading-tight">{t("دوري المتميزين","Excellence League")}</h1>
         <p className="mt-2 max-w-sm text-xs leading-relaxed text-blue-100 sm:text-sm">{t("كل ساعة دراسة ترفع ترتيب مدرستك. خلّ مدرستك توصل للصدارة.","Every study hour brings your school closer to the top.")}</p>
       </div>
       <div data-home-tone="league" className="group relative flex items-center justify-center"><FeatureIcon3D icon={Trophy}/></div>
     </div>
     {upcoming&&<div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/20 bg-black/20 px-3 py-3"><div><p className="text-xs font-bold text-blue-100">{t("ينطلق الدوري الساعة","League starts at")} {startLabel} {t("بتوقيت بغداد","Baghdad time")}</p><p className="mt-1 text-[11px] text-blue-100">{t("التسجيل مفتوح الآن، وتبدأ المنافسة عند انتهاء العد التنازلي.","Registration is open; scoring begins when the countdown ends.")}</p></div><span dir="ltr" className="rounded-xl bg-white/10 px-3 py-2 text-xl font-black tabular-nums">{countdown}</span></div>}
     <div className="relative mt-5 grid grid-cols-3 gap-1.5 sm:gap-3">
       {[
         {Icon:School,label:t("المدارس","Schools"),value:data?number.format(schools.length):"—"},
         {Icon:Users,label:t("الطلاب","Students"),value:data?number.format(totalMembers):"—"},
         {Icon:Clock3,label:t("وقت الدراسة","Study time"),value:data?durationShort(totalSeconds):"—"},
       ].map(({Icon,label,value})=><div key={label} className="min-w-0 rounded-2xl border border-white/15 bg-black/15 px-2 py-3 sm:p-4"><Icon aria-hidden="true" className="mb-2 size-4 text-blue-200"/><p className="text-[10px] text-blue-100 sm:text-xs">{label}</p><p className="mt-1 break-words text-sm font-black tabular-nums sm:text-xl">{value}</p></div>)}
     </div>
   </header>
   {feed.isError&&!data&&<div role="alert" className="my-4 rounded-xl border border-border p-4 text-sm">{t("تعذّر تحميل الدوري. حاول مرة ثانية.","Couldn't load league.")} <Button variant="link" onClick={()=>void feed.refetch()}>{t("إعادة المحاولة","Retry")}</Button></div>}
   {data?.my_school_id!=null&&<section className="mt-4 overflow-hidden rounded-[1.4rem] border border-blue-500/30 bg-card shadow-sm">
     <div className="flex items-start gap-3 p-3.5 sm:p-4"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-700 text-white shadow-md"><School className="size-5"/></span><div className="min-w-0 flex-1"><p className="flex items-center gap-1 text-xs font-bold text-muted-foreground"><CheckCircle2 className="size-3.5 text-blue-500"/>{t("مدرستي","My school")}</p><h2 className="mt-1 break-words font-black">{mine?.name??t("تم تسجيل مدرستك","School selected")}</h2><p className="mt-1 text-xs text-muted-foreground">{mine?.governorate}{mine&&` · ${time(mine.total_seconds)}`}</p></div>{mine&&mine.total_seconds>0&&<div className="shrink-0 rounded-xl bg-blue-500/10 px-2.5 py-2 text-center"><p className="text-[10px] text-muted-foreground">{t("ترتيبك","Rank")}</p><p className="text-lg font-black tabular-nums">#{number.format(mine.rank)}</p></div>}</div>
     {!ended&&<div className="border-t border-border/70 px-3.5 py-3 sm:px-4"><Button onClick={onStudy} className="w-full gap-2 rounded-xl"><Timer className="size-4"/>{t("ادرس الآن وارفع ترتيب مدرستك","Study now and lift your school's rank")}</Button></div>}
   </section>}
   {canJoin&&<div className="mt-4 flex items-start gap-3 rounded-2xl border border-blue-500/25 bg-blue-500/10 p-3.5"><Flag aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-blue-500"/><div><p className="text-sm font-black">{t("مثّل مدرستك","Represent your school")}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t("اختار مدرستك من القائمة. الاختيار مرة واحدة، وساعات الدراسة تنحسب من وقت انطلاق الدوري.","Choose your school once. Saved study time counts from the league's start.")}</p></div></div>}
   {data&&<section className="mt-5 overflow-hidden rounded-[1.6rem] border border-[#32466B] bg-gradient-to-b from-[#172747] to-[#101A2F] p-3 text-white sm:p-5" aria-label={t("منصة المتصدرين","Leaderboard podium")}>
     <div className="mb-4 flex items-center gap-2"><span className="grid size-9 place-items-center rounded-xl bg-amber-300/10 text-amber-200"><Crown className="size-5"/></span><div><h2 className="text-lg font-black">{t("منصة الأبطال","Champions podium")}</h2><p className="text-[11px] text-blue-200/85">{ended?t("المراكز النهائية","Final standings"):t("أعلى المدارس بساعات الدراسة","Schools leading by study time")}</p></div></div>
     {podium.length>0?<div className="flex items-end justify-center gap-1.5 sm:gap-3">
       {podium.map(s=>{const tone=podiumTones[s.rank-1],first=s.rank===1;return <div key={s.id} className={`relative flex min-w-0 max-w-[33.33%] flex-1 flex-col items-center ${s.rank===2?"order-1":first?"order-2":"order-3"}`}>
         <div className={`relative flex w-full flex-col items-center rounded-t-2xl border px-1.5 pb-3 pt-4 text-center sm:px-3 ${tone.surface} ${first?"min-h-[12.5rem]":"min-h-[10.75rem]"}`}>
           {first&&<Crown aria-hidden="true" className="absolute -top-3 size-6 fill-amber-200/20 text-amber-200 drop-shadow-md"/>}
           <div className={`grid shrink-0 place-items-center rounded-[1.1rem] border bg-gradient-to-br shadow-[0_5px_12px_#0005] ${tone.medal} ${tone.ring} ${first?"size-14 sm:size-16":"size-11 sm:size-12"}`}><School aria-hidden="true" className={`${first?"size-7":"size-5"} text-[#273147] drop-shadow-sm`}/></div>
           <p className="mt-2 min-w-0 w-full break-words text-[11px] font-black leading-tight sm:text-sm">{s.name}</p>
           <p className="mt-1 w-full truncate text-[10px] text-white/75" title={s.governorate}>{s.governorate}</p>
           <p className={`mt-auto pt-3 text-xs font-black tabular-nums sm:text-sm ${tone.ink}`}>{durationShort(s.total_seconds)}</p>
           <p className="mt-1 text-[10px] text-white/80">{number.format(s.members)} {t("طالب","students")}</p>
         </div>
         <div className={`flex w-full items-center justify-center gap-1 rounded-b-xl border-x border-b border-white/20 bg-gradient-to-b font-black shadow-inner ${tone.pedestal} ${first?"h-12 text-2xl":"h-9 text-xl"}`}><Medal aria-hidden="true" className="size-4"/>{number.format(s.rank)}</div>
       </div>})}
     </div>:<div className="rounded-2xl border border-dashed border-white/20 bg-white/5 px-4 py-6 text-center"><Trophy aria-hidden="true" className="mx-auto mb-3 size-9 text-amber-200/80"/><p className="font-black">{t("الصدارة تنتظر أبطالها","The podium awaits its champions")}</p><p className="mt-1 text-xs text-blue-200">{t("تظهر المراكز بعد تسجيل ساعات دراسة فعلية.","Rankings appear after real study time is recorded.")}</p></div>}
   </section>}
   <section className="mt-6">
     <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-500/10 text-blue-500"><TrendingUp className="size-5"/></span><h2 className="text-xl font-black">{t("ترتيب المدارس","School standings")}</h2></div><Button variant="outline" size="sm" className="rounded-xl" disabled={feed.isFetching} onClick={()=>void feed.refetch()}><RefreshCw className={`size-4 ${feed.isFetching?"animate-spin":""}`}/><span className="sr-only">{t("تحديث","Refresh")}</span></Button></div>
     <p className="mt-2 text-xs text-muted-foreground">{t("يتحدث الترتيب كل دقيقتين عند فتح الدوري • السشنات المحفوظة فقط","Refreshes every two minutes while open • saved focus only")}</p>
     <div className="my-3 flex gap-2"><div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute start-3 top-3 size-4 text-muted-foreground"/><Input className="h-11 rounded-xl bg-card ps-9" value={query} onChange={e=>{setQuery(e.target.value);setLimit(30)}} placeholder={t("ابحث عن مدرستك","Search schools")}/></div><div className="relative max-w-[44%]"><select aria-label={t("المحافظة","Governorate")} className="h-11 w-full appearance-none rounded-xl border border-input bg-card py-2 pe-7 ps-2 text-sm" value={province} onChange={e=>{setProvince(e.target.value);setLimit(30)}}><option value="">{t("كل المحافظات","All provinces")}</option>{provinces.map(p=><option key={p}>{p}</option>)}</select><ChevronDown className="pointer-events-none absolute end-2 top-3.5 size-3"/></div></div>
     {data&&<div className="mb-2 flex items-center justify-between gap-2 px-2 text-[11px] font-bold text-muted-foreground"><span>{isFiltering?t("نتائج البحث","Search results"):t("الترتيب العام","Overall standings")}</span><span>{number.format(filtered.length)} {t("مدرسة","schools")}</span></div>}
     {feed.isPending&&userId&&<div className="space-y-2" aria-label={t("جاري التحميل","Loading")}>{Array.from({length:4},(_,i)=><div key={i} className="h-24 animate-pulse rounded-2xl bg-muted"/>)}</div>}
     {!userId&&<p className="text-sm">{t("سجّل دخولك للمشاركة.","Sign in to join.")}</p>}
     {data&&filtered.length===0&&<p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">{t("ما لكينا مدرسة بهذا الاسم.","No matching schools.")}</p>}
     <div className="space-y-2.5">{filtered.slice(0,limit).map(s=>{
       const own=s.id===data?.my_school_id,medal=s.total_seconds>0&&s.rank>=1&&s.rank<=3;
       const tone=medal?podiumTones[s.rank-1]:null;
       const share=leadingSeconds>0?Math.min(100,Math.max(0,s.total_seconds/leadingSeconds*100)):0;
       return <article key={s.id} className={`relative overflow-hidden rounded-2xl border bg-card p-3 shadow-sm sm:p-4 ${own?"border-blue-500/60 ring-1 ring-blue-500/20":"border-border"}`}>
         <div className="flex items-center gap-2.5 sm:gap-3"><div className={`grid size-10 shrink-0 place-items-center rounded-xl text-base font-black tabular-nums ${tone?.row??"bg-muted text-muted-foreground"}`}>{s.total_seconds>0?number.format(s.rank):<School className="size-4"/>}</div>
         <div className="min-w-0 flex-1"><h3 className="break-words text-sm font-black sm:text-base">{s.name}{own&&<span className="ms-1.5 inline-block rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] text-blue-600 dark:text-blue-300">{t("مدرستي","Mine")}</span>}</h3><p className="mt-1 text-[11px] leading-snug text-muted-foreground">{s.governorate}{s.district&&` • ${s.district}`}</p></div>
         {canJoin&&<Button size="sm" variant="outline" className="shrink-0 rounded-xl" onClick={()=>{setFeedback("");setSelected(s)}}>{t("انضم","Join")}</Button>}</div>
         <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs"><span className="flex items-center gap-1.5 font-black tabular-nums"><Clock3 className="size-3.5 text-blue-500"/>{time(s.total_seconds)}</span><span className="flex items-center gap-1 text-muted-foreground"><Users className="size-3.5"/>{number.format(s.members)} {t("طالب","students")}</span></div>
         {leadingSeconds>0&&<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className={`h-full rounded-full bg-gradient-to-r ${medal&&s.rank===1?"from-amber-500 to-yellow-300":"from-blue-500 to-indigo-500"}`} style={{width:`${share}%`}}/></div>}
       </article>})}</div>
     {filtered.length>limit&&<Button variant="outline" className="mt-3 w-full rounded-xl" onClick={()=>setLimit(n=>n+30)}>{t("عرض المزيد","Show more")}</Button>}
     {data&&!ended&&<Button variant="link" onClick={()=>{setFeedback("");setRequest(true)}} className="mt-2 w-full">{t("مدرستي مو موجودة بالقائمة","My school is missing")}</Button>}
   </section>
   {data?.is_admin&&<section className="mt-6 space-y-3 rounded-2xl border bg-card p-4"><h2 className="font-black">{t("إدارة الدوري","League admin")}</h2>{!data.starts_at&&<Button onClick={()=>setAdminConfirm("start")}>{t("ابدأ الدوري الآن","Start league now")}</Button>}{started&&!ended&&<Button variant="destructive" onClick={()=>setAdminConfirm("end")}>{t("إنهاء الدوري","End league")}</Button>}{data.requests.map(r=><div key={r.user_id} className="flex flex-wrap items-center gap-2 rounded-lg border p-2 text-sm"><span className="flex-1">{r.name} — {r.governorate}</span><Button size="sm" disabled={mutation.isPending||ended} onClick={()=>change("manage_excellence_league",{_action:"approve",_request_user:r.user_id})}>{t("إضافة","Approve")}</Button><Button size="sm" variant="outline" disabled={mutation.isPending} onClick={()=>change("manage_excellence_league",{_action:"reject",_request_user:r.user_id})}>{t("رفض","Reject")}</Button></div>)}</section>}
   {feedback&&<p role="status" className="mt-3 rounded-lg bg-muted p-3 text-sm">{feedback}</p>}
   <Dialog open={!!selected} onOpenChange={v=>{if(!v)setSelected(null)}}><DialogContent dir={ar?"rtl":"ltr"}><DialogHeader><DialogTitle>{t("تأكيد اختيار مدرستك","Confirm your school")}</DialogTitle></DialogHeader><p className="font-bold">{selected?.name} — {selected?.governorate}</p><p className="text-sm text-muted-foreground">{t("اختيارك ثابت ولا يمكنك تغييره بنفسك. تأكد من المدرسة قبل الانضمام.","Your choice is locked. Confirm the correct school.")}</p>{feedback&&<p role="status" className="text-sm">{feedback}</p>}<Button disabled={mutation.isPending} onClick={()=>selected&&change("join_excellence_league",{_school_id:selected.id})}>{t("تأكيد الانضمام","Confirm join")}</Button></DialogContent></Dialog>
   <Dialog open={request} onOpenChange={setRequest}><DialogContent dir={ar?"rtl":"ltr"}><DialogHeader><DialogTitle>{t("طلب إضافة مدرسة","Request a school")}</DialogTitle></DialogHeader><Input value={schoolName} maxLength={160} onChange={e=>setSchoolName(e.target.value)} placeholder={t("الاسم الرسمي للمدرسة","Official school name")}/><Input value={schoolProvince} maxLength={80} onChange={e=>setSchoolProvince(e.target.value)} placeholder={t("المحافظة","Governorate")}/>{feedback&&<p role="status" className="text-sm">{feedback}</p>}<Button disabled={mutation.isPending||schoolName.trim().length<2||schoolProvince.trim().length<2} onClick={()=>change("request_excellence_school",{_name:schoolName.trim(),_governorate:schoolProvince.trim()})}>{t("إرسال الطلب","Submit request")}</Button></DialogContent></Dialog>
   <Dialog open={!!adminConfirm} onOpenChange={v=>{if(!v)setAdminConfirm(null)}}><DialogContent dir={ar?"rtl":"ltr"}><DialogHeader><DialogTitle>{adminConfirm==="start"?t("انطلاق الدوري","Start league"):t("إنهاء الدوري","End league")}</DialogTitle></DialogHeader><p className="text-sm">{adminConfirm==="start"?t("ستبدأ ساعات كل المدارس من الصفر من هذه اللحظة.","All schools start at zero from this moment."):t("سيتم تثبيت الترتيب النهائي ومنع تسجيل مدارس جديدة.","Freeze final rankings and close registration.")}</p>{feedback&&<p role="status" className="text-sm">{feedback}</p>}<Button disabled={mutation.isPending} onClick={()=>adminConfirm&&change("manage_excellence_league",{_action:adminConfirm})}>{t("تأكيد","Confirm")}</Button></DialogContent></Dialog>
 </main>;
}
