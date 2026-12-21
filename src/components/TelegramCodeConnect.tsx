import { useState } from "react";
import { Copy, Check, Send, RefreshCw, Loader2 } from "lucide-react";
import { TAMAYZAK_BOT_URL, TAMAYZAK_BOT_USERNAME } from "@/lib/tamayzakTelegram";
import type { AppLanguage } from "./LanguageGate";

export default function TelegramCodeConnect({ language, code, busy, onGenerate }: { language: AppLanguage; code: string | null; busy?: boolean; onGenerate: () => void }) {
  const ar = language === "ar";
  const [copied, setCopied] = useState<string | null>(null);
  const botHandle = `@${TAMAYZAK_BOT_USERNAME}`;
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      setCopied(null);
    }
  };
  return <div className="space-y-3 rounded-2xl border border-current/15 bg-background/10 p-3">
    <p className="text-sm font-bold">{ar ? "١. انسخ كود الربط" : "1. Copy your connection code"}</p>
    {code ? <div className="flex items-center gap-2 rounded-xl border border-border bg-background p-2 text-foreground">
      <code dir="ltr" className="min-w-0 flex-1 select-all break-all text-xs font-mono">{code}</code>
      <button type="button" aria-label={ar ? "نسخ الكود" : "Copy code"} className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary" onClick={() => void copy(code)}>{copied === code ? <Check className="size-4"/> : <Copy className="size-4"/>}</button>
    </div> : <p className="text-xs opacity-80">{ar ? "ولّد كودك الخاص أولاً." : "Generate your personal code first."}</p>}
    <button type="button" disabled={busy} onClick={onGenerate} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-current/20 px-3 text-xs font-bold disabled:opacity-50">{busy ? <Loader2 className="size-4 animate-spin"/> : <RefreshCw className="size-4"/>}{code ? (ar ? "تجديد الكود" : "Generate new code") : (ar ? "ولّد كود الربط" : "Generate connection code")}</button>
    <p className="text-xs leading-relaxed opacity-80">{ar ? "الكود صالح ١٥ دقيقة ولمرة واحدة. لا تشاركه مع أي شخص." : "The code is valid for 15 minutes and one use. Never share it with anyone."}</p>
    <p className="text-sm font-bold">{ar ? "٢. افتح البوت وأرسل الكود برسالة" : "2. Open the bot and send the code as a message"}</p>
    <div className="flex items-center gap-2 rounded-xl border border-border bg-background p-2 text-foreground">
      <code dir="ltr" className="min-w-0 flex-1 select-all break-all font-mono text-xs">{botHandle}</code>
      <button type="button" aria-label={ar ? "نسخ معرّف البوت" : "Copy bot username"} className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary" onClick={() => void copy(botHandle)}>
        {copied === botHandle ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
      </button>
    </div>
    <a href={TAMAYZAK_BOT_URL} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-bold text-white"><Send className="size-4"/>{ar ? "اربط عبر تيليگرام" : "Connect in Telegram"}</a>
  </div>;
}
