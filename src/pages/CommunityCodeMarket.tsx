import { useRef, useState, type FormEvent } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ticket, Send, Trash2, CheckCircle2, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { censorText, isMessageAllowed } from "@/lib/censor";
import type { AppLanguage } from "@/components/LanguageGate";

type Cursor = { _before_at: string; _before_id: string };
export const normalizeSellerHandle = (value: string) => value.trim().replace(/^@/, "");
export const validSellerHandle = (value: string) => /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(normalizeSellerHandle(value));
export const sellerContactUrl = (value: string) => validSellerHandle(value) ? `https://t.me/${normalizeSellerHandle(value)}` : null;
const copy = {
 ar: { back:"المجتمع", title:"بيع الكودات", desc:"اعرض كودك الدراسي للبيع وتواصل مع الطلاب عبر التليگرام.", write:"اكتب منشور بيع", body:"تفاصيل الكود", placeholder:"اسم الأستاذ، المادة، نوع الاشتراك ومدة الصلاحية…", handle:"معرف التليگرام (إجباري)", handleHelp:"اكتب معرف حسابك المرتبط بتميّزك.", price:"السعر بالدينار (اختياري)", post:"نشر", posting:"جاري النشر…", posts:"عروض الطلاب", empty:"ماكو عروض حالياً. انشر أول عرض.", loading:"جاري تحميل العروض…", failed:"تعذّر تحميل العروض.", retry:"إعادة المحاولة", more:"عروض أكثر", contact:"راسل البائع على التليگرام", sold:"تم البيع", mark:"تحديد كمباع", remove:"حذف المنشور", confirm:"تحذف هذا العرض؟", unavailable:"التواصل غير متاح حالياً", warning:"لا تنشر كود التفعيل نفسه أو بيانات الدخول. تأكد من سماح الجهة المصدرة بإعادة البيع. تميّزك لا يستلم الفلوس ولا يضمن صلاحية الكود أو البيع.", invalid:"تأكد من التفاصيل والمعرف والسعر.", blocked:"النص يحتوي كلمات يمنعها فلتر المجتمع.", mismatch:"المعرف لازم يطابق حساب التليگرام المرتبط بتميّزك. حدّث الربط من الحساب إذا غيّرت معرفك.", rate:"انتظر دقيقة قبل نشر عرض آخر.", error:"تعذّر حفظ العرض. حاول مرة ثانية.", signin:"سجّل دخولك حتى تشوف العروض وتنشر.", student:"طالب", dinar:"د.ع", noPrice:"السعر بالتواصل" },
 en: { back:"Community", title:"Code marketplace", desc:"List your study code for resale and contact other students on Telegram.", write:"Write a sale post", body:"Code details", placeholder:"Teacher, subject, subscription type and validity…", handle:"Telegram username (required)", handleHelp:"Use the username of your Telegram account linked to Tamayzak.", price:"Price in IQD (optional)", post:"Post", posting:"Posting…", posts:"Student listings", empty:"No listings yet. Create the first one.", loading:"Loading listings…", failed:"Couldn't load listings.", retry:"Try again", more:"More listings", contact:"Contact seller on Telegram", sold:"Sold", mark:"Mark as sold", remove:"Delete post", confirm:"Delete this listing?", unavailable:"Contact currently unavailable", warning:"Never post the actual redemption code or login details. Check that the issuer permits resale. Tamayzak does not process payments or guarantee codes or transactions.", invalid:"Check the details, username and price.", blocked:"The text contains words blocked by the community filter.", mismatch:"Your username must match your linked Telegram account. Reconnect in Account if you changed it.", rate:"Wait a minute before posting another listing.", error:"Couldn't save the listing. Try again.", signin:"Sign in to view and create listings.", student:"Student", dinar:"IQD", noPrice:"Contact for price" }
} as const;

export default function CommunityCodeMarket({language,userId,canModerate,onBack}:{language:AppLanguage;userId:string|null;canModerate:boolean;onBack:()=>void}) {
  const t=copy[language], ar=language==="ar", store=useQueryClient(), key=["community-code-market",userId];
  const [body,setBody]=useState(""),[handle,setHandle]=useState(""),[price,setPrice]=useState(""),[error,setError]=useState("");
  const draftId=useRef<string|null>(null);
  const resetError=()=>{setError("");draftId.current=null;};
  const feed=useInfiniteQuery({
    queryKey:key, enabled:!!userId, initialPageParam:null as Cursor|null,
    queryFn:async({pageParam,signal})=>{
      const {data,error}=await supabase.rpc("list_community_code_listings",pageParam??{}).abortSignal(signal);
      if(error)throw error;
      const rows=data??[],items=rows.slice(0,20),last=items.at(-1);
      return {items,next:rows.length>20&&last?{_before_at:last.created_at,_before_id:last.id}:undefined};
    },getNextPageParam:p=>p.next,refetchInterval:30000,retry:false
  });
  const refresh=()=>store.invalidateQueries({queryKey:key});
  const save=useMutation({
    mutationFn:async(args:{_id:string;_body:string;_telegram_username:string;_price_iqd?:number})=>{
      const {error}=await supabase.rpc("create_community_code_listing",args);if(error)throw error;
    },
    onSuccess:async()=>{setBody("");setPrice("");draftId.current=null;setError("");await refresh();},
    onError:(err:unknown)=>{const msg=String((err as {message?:string})?.message??err);setError(msg.includes("TELEGRAM_USERNAME_MISMATCH")?t.mismatch:msg.includes("LISTING_RATE_LIMIT")?t.rate:t.error);}
  });
  const manage=useMutation({
    mutationFn:async(args:{_id:string;_action:"sold"|"delete"})=>{const {data,error}=await supabase.rpc("manage_community_code_listing",args);if(error||data!==true)throw error??Error("not_saved");},
    onSuccess:refresh,onError:()=>setError(t.error)
  });
  function submit(e:FormEvent){e.preventDefault();if(save.isPending||!userId)return;
    const amount=price.trim()?Number(price):null;
    if(!body.trim()||!validSellerHandle(handle)||(amount!==null&&(!Number.isInteger(amount)||amount<1||amount>100000000))){setError(t.invalid);return;}
    if(!isMessageAllowed(body)){setError(t.blocked);return;}
    draftId.current??=crypto.randomUUID();
    save.mutate({_id:draftId.current,_body:body.trim(),_telegram_username:normalizeSellerHandle(handle),...(amount===null?{}:{_price_iqd:amount})});
  }
  const items=feed.data?.pages.flatMap(p=>p.items)??[];
  const date=new Intl.DateTimeFormat(ar?"ar-IQ":"en",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Baghdad"});
  const number=new Intl.NumberFormat(ar?"ar-IQ":"en");
  return <main dir={ar?"rtl":"ltr"} className="mx-auto w-full max-w-3xl px-4 pb-28 pt-6 sm:px-6">
    <Button variant="ghost" type="button" onClick={onBack} className="-ms-2 mb-3 gap-2"><ArrowLeft className={ar?"rotate-180":""}/>{t.back}</Button>
    <header className="mb-4 flex items-center gap-4 rounded-3xl border border-amber-300/30 bg-gradient-to-br from-[#87591d] via-[#704621] to-[#55362b] p-5 text-white shadow-lg">
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-amber-200/30 bg-amber-200/15"><Ticket className="size-8"/></span>
      <div><h1 className="text-2xl font-black">{t.title}</h1><p className="mt-1 text-sm text-amber-50">{t.desc}</p></div>
    </header>
    <p className="mb-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs leading-relaxed">{t.warning}</p>
    {!userId?<p>{t.signin}</p>:<>
      <form onSubmit={submit} className="space-y-3 rounded-3xl border border-border bg-card p-4 shadow-sm">
        <h2 className="flex items-center gap-2 font-bold"><MessageSquarePlus className="size-5 text-primary"/>{t.write}</h2>
        <label className="block space-y-1 text-sm font-semibold">{t.body}<Textarea value={body} onChange={e=>{setBody(e.target.value);resetError();}} required maxLength={2000} rows={3} placeholder={t.placeholder} disabled={save.isPending} className="bg-background"/></label>
        <label className="block space-y-1 text-sm font-semibold">{t.handle}<Input dir="ltr" value={handle} onChange={e=>{setHandle(e.target.value);resetError();}} required maxLength={33} placeholder="@username" disabled={save.isPending}/><span className="block text-xs font-normal text-muted-foreground">{t.handleHelp}</span></label>
        <label className="block space-y-1 text-sm font-semibold">{t.price}<Input dir="ltr" type="number" min={1} max={100000000} step={1} value={price} onChange={e=>{setPrice(e.target.value);resetError();}} disabled={save.isPending}/></label>
        {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end"><Button type="submit" disabled={save.isPending||!body.trim()||!validSellerHandle(handle)} className="min-h-11 gap-2"><Send className="size-4"/>{save.isPending?t.posting:t.post}</Button></div>
      </form>
      <section aria-label={t.posts} className="mt-6 space-y-3"><h2 className="text-lg font-black">{t.posts}</h2>
        {feed.isPending&&<p role="status" className="text-sm text-muted-foreground">{t.loading}</p>}
        {feed.isError&&<p role="alert">{t.failed} <Button variant="link" onClick={()=>void feed.refetch()}>{t.retry}</Button></p>}
        {feed.isSuccess&&!items.length&&<p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">{t.empty}</p>}
        {items.map(post=>{const name=censorText(post.author_name||t.student),url=post.contact_available&&!post.sold_at?sellerContactUrl(post.telegram_username):null,own=post.author_id===userId;return <article key={post.id} className="rounded-3xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-3"><span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-500/15 font-bold text-amber-600">{Array.from(name)[0]}</span><div className="min-w-0 flex-1"><bdi className="block break-all text-sm font-bold">{name}</bdi><time dateTime={post.created_at} className="text-xs text-muted-foreground">{date.format(new Date(post.created_at))}</time></div>{(own||canModerate)&&<Button variant="ghost" size="icon" type="button" aria-label={t.remove} disabled={manage.isPending} onClick={()=>{if(window.confirm(t.confirm))manage.mutate({_id:post.id,_action:"delete"});}}><Trash2 className="size-4"/></Button>}</div>
          <p dir="auto" className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{censorText(post.body)}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2"><span className="rounded-lg bg-primary/10 px-2.5 py-1 text-sm font-bold text-primary">{post.price_iqd===null?t.noPrice:`${number.format(post.price_iqd)} ${t.dinar}`}</span>{post.sold_at&&<span className="rounded-lg bg-muted px-2 py-1 text-sm font-bold">{t.sold}</span>}</div>
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
            {url?<a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-3 text-center text-sm font-bold text-white"><Send className="size-4 shrink-0"/><span>{t.contact}<bdi className="block text-xs opacity-90">@{post.telegram_username}</bdi></span></a>:!post.sold_at?<span className="text-xs text-muted-foreground">{t.unavailable}</span>:null}
            {own&&!post.sold_at&&<Button type="button" variant="outline" disabled={manage.isPending} onClick={()=>manage.mutate({_id:post.id,_action:"sold"})}><CheckCircle2 className="size-4"/>{t.mark}</Button>}
          </div>
        </article>})}
        {feed.hasNextPage&&<Button variant="outline" disabled={feed.isFetching} onClick={()=>void feed.fetchNextPage()}>{t.more}</Button>}
      </section>
    </>}
  </main>;
}
