import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, Copy, ExternalLink, Loader2, LogOut, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { copyText } from "@/lib/copyText";
import { invokeTelegramStart } from "@/lib/telegramStart";
import { TAMAYZAK_BOT_USERNAME, tamayzakConnectionCode } from "@/lib/tamayzakTelegram";
import TelegramCodeConnect from "./TelegramCodeConnect";
import type { AppLanguage } from "./LanguageGate";

// Same support account already configured in Account Center.
const TELEGRAM_SUPPORT_USERNAME = "ias404";
function TelegramGateSupport({ ar }: { ar: boolean }) {
  return <div className="rounded-xl border border-sky-500/25 bg-sky-500/5 p-3 text-center">
    <p className="text-xs font-medium text-muted-foreground">{ar ? "عندك مشكلة بالاشتراك أو ربط الحساب؟" : "Having trouble joining or connecting your account?"}</p>
    <a href={`https://t.me/${TELEGRAM_SUPPORT_USERNAME}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-10 flex-wrap items-center justify-center gap-2 rounded-lg px-3 text-sm font-bold text-sky-600 dark:text-sky-400 focus-visible:ring-2 focus-visible:ring-sky-500">
      <Send className="size-4" />{ar ? "تواصل مع الدعم على التليگرام" : "Contact Telegram support"} <span dir="ltr">@{TELEGRAM_SUPPORT_USERNAME}</span>
    </a>
  </div>;
}

function TelegramBotUsername({ ar }: { ar: boolean }) {
  const username = `@${TAMAYZAK_BOT_USERNAME}`;
  const usernameRef = useRef<HTMLElement>(null);
  const [copyResult, setCopyResult] = useState<"copied" | "manual" | null>(null);
  const copyLabel = ar ? "نسخ معرّف البوت" : "Copy bot username";
  const copyUsername = async () => {
    setCopyResult(null);
    const copied = await copyText(username, usernameRef.current);
    setCopyResult(copied ? "copied" : "manual");
  };
  const message = copyResult === "copied"
    ? (ar ? "اننسخ المعرّف. ابحث عنه بتليغرام." : "Bot username copied. Search for it in Telegram.")
    : (ar ? "انسخ معرّف البوت الظاهر يدويًا." : "Select and copy the bot username manually.");

  return (
    <div className="rounded-xl border border-border bg-muted/30 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <bdi ref={usernameRef} dir="ltr" className="select-all break-all text-sm font-bold text-foreground">{username}</bdi>
        <button
          type="button"
          aria-label={`${copyLabel} ${username}`}
          onClick={() => void copyUsername()}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-bold text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Copy aria-hidden="true" className="size-3.5 shrink-0" />
          {copyLabel}
        </button>
      </div>
      <p role="status" className={copyResult ? "mt-2 text-xs text-muted-foreground" : "sr-only"}>{copyResult && message}</p>
    </div>
  );
}

const CHANNELS = [
  { channel:"@Tamayuzak", name:"تميّزك", en:"Tamayzak" },
  { channel:"@a6th_DHS", name:"6th D'H'S", en:"6th D'H'S" },
] as const;
type Check = { userId?:string; required?:boolean; ok?:boolean; joined?:boolean; linked?:boolean; error?:string|null;
  channels?: {channel:string;ok:boolean;joined:boolean}[]; telegramAccount?:{username?:string|null} };
function canOpenTelegramGate(data: Check | null, userId: string): boolean {
  return !!data && data.userId === userId && data.required === true && data.ok === true && data.joined === true &&
    data.linked === true && Array.isArray(data.channels) && data.channels.length === CHANNELS.length &&
    CHANNELS.every(c => data.channels!.some(row=>row.channel===c.channel && row.ok===true && row.joined===true));
}

export default function TelegramChannelGate({userId,language,children}:{userId:string|null;language:AppLanguage;children:ReactNode}) {
  // Key by account: a previous user's membership is never reused.
  if(!userId) return <main className="grid min-h-screen place-items-center bg-background p-4"><div className="w-full max-w-md space-y-4 text-center"><Loader2 className="mx-auto size-6 animate-spin text-primary" aria-label="Checking account"/><TelegramGateSupport ar={language === "ar"}/><button type="button" className="text-sm text-primary underline" onClick={()=>window.location.reload()}>{language === "ar" ? "إعادة المحاولة" : "Retry"}</button></div></main>;
  return <VerifiedGate key={userId} userId={userId} language={language}>{children}</VerifiedGate>;
}
function VerifiedGate({userId,language,children}:{userId:string;language:AppLanguage;children:ReactNode}) {
  const ar=language==="ar";
  const [result,setResult]=useState<Check|null>(null);
  const [checking,setChecking]=useState(true);
  const [code,setCode]=useState<string|null>(null);
  const [linking,setLinking]=useState(false);
  const [linkError,setLinkError]=useState(false);
  const pendingCheck = useRef<symbol | null>(null);
  const active=useRef(false), last=useRef(0);
  const verify=useCallback(async(force=false)=>{
    if(!active.current||pendingCheck.current||(!force&&Date.now()-last.current<3000)) return;
    const request = Symbol();
    pendingCheck.current=request; last.current=Date.now(); setChecking(true);
    try{
      let {data:{session}}=await supabase.auth.getSession();
      if(!session|| (session.expires_at??0)*1000-Date.now()<60000){
        const {data}=await supabase.auth.refreshSession(); session=data.session;
      }
      if(!session||session.user.id!==userId) throw Error("unauthenticated");
      const check=()=>supabase.functions.invoke<Check>("telegram-channel-check",{
        body:{scope:"site"},headers:{Authorization:`Bearer ${session!.access_token}`},timeout:20_000,
      });
      let response=await check();
      if((response.error as {context?:{status?:number}}|null)?.context?.status===401){
        const {data}=await supabase.auth.refreshSession(); session=data.session;
        if(!session||session.user.id!==userId) throw Error("unauthenticated");
        response=await check();
      }
      if(!active.current||pendingCheck.current!==request) return;
      if(response.error||response.data?.userId!==userId) throw Error("verification_unavailable");
      setResult(response.data);
      if(response.data.linked) setCode(null);
    }catch{
      if(active.current&&pendingCheck.current===request) setResult({error:"verification_unavailable",joined:false});
    }finally{
      if(active.current&&pendingCheck.current===request){pendingCheck.current=null;setChecking(false);}
    }
  },[userId]);
  useEffect(()=>{
    active.current=true;void verify(true);
    const resume=()=>{if(document.visibilityState==="visible")void verify();};
    const interval=window.setInterval(resume,60000);
    window.addEventListener("focus",resume);document.addEventListener("visibilitychange",resume);
    return()=>{active.current=false;pendingCheck.current=null;window.clearInterval(interval);window.removeEventListener("focus",resume);document.removeEventListener("visibilitychange",resume);};
  },[verify]);
  const prepare=async(relink=false)=>{
    if(linking||checking)return;
    setLinking(true);setLinkError(false);setCode(null);
    try{
      const res=await invokeTelegramStart({source:"site-gate",action:relink?"relink":code?"renew":"start"});
      if(!active.current)return;
      if(res.error||res.signedOut)throw Error("link");
      const next=tamayzakConnectionCode(res.data);
      if(!next){if(res.data?.verified){void verify(true);return;}throw Error("missing_code");}
      setResult({userId,required:true,linked:false,joined:false,error:"not_linked"});setCode(next);
    }catch{if(active.current)setLinkError(true);}
    finally{if(active.current)setLinking(false);}
  };
  if(canOpenTelegramGate(result,userId))return <>{children}</>;
  const btn="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition disabled:opacity-50";
  return <main dir={ar?"rtl":"ltr"} className="flex min-h-[100dvh] items-center justify-center bg-background p-4">
    <section className="w-full max-w-md space-y-4 rounded-3xl border border-border bg-card p-6 shadow-xl">
      <div className="flex items-center gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sky-500/15 text-sky-500"><Send className="size-6"/></span>
        <div><h1 className="text-xl font-black">{ar?"الاشتراك بالقنوات إجباري":"Join both Telegram channels"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{ar?"اشترك بالقناتين واربط حسابك بالتليگرام حتى تفتح تميّزك.":"Join both channels and connect your Telegram account to unlock Tamayzak."}</p></div></div>
      {CHANNELS.map(c=>{
        const joined=result?.channels?.some(r=>r.channel===c.channel&&r.ok&&r.joined);
        return <a key={c.channel} href={`https://t.me/${c.channel.slice(1)}`} target="_blank" rel="noopener noreferrer" className={btn+" border border-border bg-muted/50 text-foreground"}>
          {joined?<CheckCircle2 className="size-5 text-emerald-600"/>:<Send className="size-5 text-sky-500"/>}
          <span className="flex-1 text-start">{ar?c.name:c.en}<small dir="ltr" className="block font-medium text-muted-foreground">{c.channel}</small></span>
          <span className="text-xs">{joined?(ar?"مشترك":"Joined"):(ar?"انضمام":"Join")}</span><ExternalLink className="size-4"/>
        </a>;
      })}
      <TelegramBotUsername ar={ar} />
      {result?.linked ? <div className="rounded-xl border border-border p-3 text-sm">
        <p className="flex items-center gap-2 font-bold"><CheckCircle2 className="size-4 text-emerald-600"/>{ar?"حساب التليگرام مربوط":"Telegram connected"} {result.telegramAccount?.username&&<span dir="ltr">@{result.telegramAccount.username}</span>}</p>
        <button type="button" className="mt-2 text-xs text-primary underline" disabled={linking||checking} onClick={()=>void prepare(true)}>{ar?"اربط حساباً آخر":"Link another account"}</button>
      </div> : <TelegramCodeConnect language={language} code={code} busy={checking||linking} onGenerate={()=>void prepare()} />}
      {(linkError||(!checking&&result?.error&&result.error!=="not_linked"))&&<p role="alert" className="rounded-xl bg-destructive/10 p-3 text-xs text-destructive">{result?.error==="bot_not_channel_admin"?(ar?"البوت يحتاج صلاحية أدمن بالقناتين. تواصل مع إدارة تميّزك.":"The bot needs administrator access in both channels. Contact support."):(ar?"تعذّر التحقق حالياً. حاول مرة ثانية.":"Verification unavailable. Please retry.")}</p>}
      {!checking&&result?.linked&&result.ok&&!result.joined&&<p role="status" className="text-sm text-muted-foreground">{ar?"لازم تكون مشترك بالقناتين من نفس الحساب.":"Join both channels from your linked account."}</p>}
      <button type="button" className={btn+" bg-primary text-primary-foreground"} disabled={checking||linking} onClick={()=>void verify(true)}>{checking?<Loader2 className="size-4 animate-spin"/>:<CheckCircle2 className="size-4"/>}{checking?(ar?"جاري التحقق…":"Checking…"):(ar?"تحقق من اشتراكي":"Verify membership")}</button>
      <TelegramGateSupport ar={ar}/>
      <button type="button" onClick={async()=>{await supabase.auth.signOut();window.location.reload();}} className="flex w-full items-center justify-center gap-2 text-xs text-muted-foreground"><LogOut className="size-4"/>{ar?"تسجيل الخروج":"Sign out"}</button>
    </section>
  </main>;
}
