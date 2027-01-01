import { useEffect, useState } from "react";
import { Loader2, Users, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type DirectoryRow = {telegram_id:string;username:string|null;last_seen_at:string;first_start_at:string|null;notices_enabled:boolean;notice_decided_at:string|null};
type DirectoryPage = {total:number;with_username:number;subscribed:number;started:number;rows:DirectoryRow[]};
type InlineStats = {total:number;today:number;summaries:number;booklets:number;exams:number};
const SIZE=50;
export default function AdminTelegramBotDirectory(){
  const [page,setPage]=useState(0);
  const [onlySubscribed,setOnlySubscribed]=useState(false);
  const [refresh,setRefresh]=useState(0);
  const [data,setData]=useState<DirectoryPage|null>(null);
  const [inlineStats,setInlineStats]=useState<InlineStats|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  useEffect(()=>{
    let active=true;
    setLoading(true);setError(false);setData(null);setInlineStats(null);
    void (async()=>{
      try{
        const result=await supabase.rpc("telegram_bot_directory_page" as never,{_offset:page*SIZE,_subscribed_only:onlySubscribed} as never);
        if(result.error)throw result.error;
        if(active)setData(result.data as unknown as DirectoryPage);
      }catch{if(active)setError(true);}
      finally{if(active)setLoading(false);}
    })();
    // Independent aggregate: a missing/unavailable metric never breaks the existing directory.
    void (async()=>{
      try {
        const stats=await supabase.rpc("telegram_bot_inline_stats" as never,{} as never) as unknown as {data:InlineStats|null;error:unknown};
        if(active && !stats.error && stats.data)setInlineStats(stats.data);
      } catch { /* Leave the metric unavailable, rather than report a false zero. */ }
    })();
    return ()=>{active=false;};
  },[page,onlySubscribed,refresh]);
  const total=onlySubscribed?data?.subscribed??0:data?.total??0;
  return <section dir="rtl" className="rounded-2xl p-5 border border-white/10 bg-secondary/40 space-y-4" aria-label="سجل مستخدمي بوت تميّزك">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-semibold flex items-center gap-2"><Users className="w-5 h-5 text-primary"/>سجل مستخدمي بوت تميّزك</h3>
      <button type="button" onClick={()=>setRefresh(x=>x+1)} aria-label="تحديث السجل" className="rounded-lg border border-border p-2"><RefreshCw className="w-4 h-4"/></button>
    </div>
    <p className="text-xs text-muted-foreground">سجل خاص بالمالك. تفعيل الإشعارات العامة اختياري عبر /notify_on وإيقافها عبر /notify_off. لا يعني وجود المستخدم في السجل موافقته على الإرسال، والإرسال الحالي للحسابات المربوطة لم يتغير.</p>
    {loading?<div className="flex justify-center py-4"><Loader2 className="animate-spin w-5 h-5"/></div>:error?<p className="text-sm text-red-400">تعذّر تحميل السجل أو أن الصلاحية غير متاحة.</p>:data&&<>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
       {[["كل المستخدمين",data.total],["لديهم يوزرنيم",data.with_username],["فعّلوا الإشعارات",data.subscribed],["Start مسجّل",data.started]].map(([label,value])=><div key={label} className="bg-background/70 rounded-xl border border-border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-bold tabular-nums">{value}</p></div>)}
      </div>
      <div className="rounded-xl border border-border bg-background/70 p-3 space-y-2" aria-label="اكتساب مستخدمين من المشاركة">
        <h4 className="font-semibold text-sm">مستخدمون جدد من مشاركة الملفات</h4>
        {inlineStats ? <>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div><span className="text-muted-foreground">الإجمالي </span><strong className="tabular-nums">{inlineStats.total}</strong></div>
            <div><span className="text-muted-foreground">اليوم (بغداد) </span><strong className="tabular-nums">{inlineStats.today}</strong></div>
          </div>
          <p className="text-xs text-muted-foreground">ملخصات: {inlineStats.summaries} · ملازم: {inlineStats.booklets} · امتحانات: {inlineStats.exams}</p>
        </> : <p className="text-xs text-muted-foreground">الإحصائية غير متوفرة حالياً.</p>}
        <p className="text-xs text-muted-foreground">يُحتسب أول Start لمستخدم جديد فتح رابط ملف من مشاركة طالب آخر، وليس مشاهدات النتائج أو الضغط المتكرر. لا يُخزَّن اسم الكروب أو نص البحث.</p>
      </div>
      <label className="flex gap-2 text-sm items-center"><input type="checkbox" checked={onlySubscribed} onChange={e=>{setOnlySubscribed(e.target.checked);setPage(0);}}/>مستخدمون اختاروا تفعيل الإشعارات فقط</label>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-right min-w-[540px]">
          <thead className="text-xs text-muted-foreground"><tr><th className="p-2">يوزرنيم</th><th className="p-2">Telegram ID</th><th className="p-2">آخر تفاعل</th><th className="p-2">إشعارات عامة</th></tr></thead>
          <tbody>{data.rows.map(r=><tr key={r.telegram_id} className="border-t border-border"><td className="p-2" dir="ltr">{r.username?"@"+r.username:"—"}</td><td className="p-2 tabular-nums" dir="ltr">{r.telegram_id}</td><td className="p-2">{new Date(r.last_seen_at).toLocaleDateString("ar-IQ",{timeZone:"Asia/Baghdad"})}</td><td className="p-2">{r.notices_enabled?"مفعّلة":r.notice_decided_at?"موقوفة":"غير مفعّلة"}</td></tr>)}</tbody>
        </table>
        {data.rows.length===0&&<p className="text-sm text-muted-foreground p-3">لا توجد سجلات ضمن هذا الاختيار.</p>}
      </div>
      <div className="flex items-center justify-between gap-3 text-sm"><button type="button" disabled={page===0} onClick={()=>setPage(x=>x-1)} className="border border-border rounded-lg px-3 py-2 disabled:opacity-40">السابق</button><span>{total?Math.min(page*SIZE+1,total):0}–{Math.min((page+1)*SIZE,total)} / {total}</span><button type="button" disabled={(page+1)*SIZE>=total} onClick={()=>setPage(x=>x+1)} className="border border-border rounded-lg px-3 py-2 disabled:opacity-40">التالي</button></div>
    </>}
  </section>;
}
