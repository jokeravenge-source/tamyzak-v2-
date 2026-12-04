import { useState } from "react";
import { Loader2, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type DeliveryCounts = { total: number; delivered: number; remaining: number; unconfirmed: number };
type ResumeResult = { sent: number; failed: number; continuing: boolean; paused: boolean; source_unavailable: boolean };
type DeliveryAction = "status" | "resume";

async function telegramDelivery<T>(notificationId: string, action: DeliveryAction): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>("telegram-notify", {
    body: { action, notification_id: notificationId },
  });
  if (error) {
    const response = error.context;
    const payload = response instanceof Response ? await response.json().catch(() => null) : null;
    throw new Error(typeof payload?.error === "string" ? payload.error : error.message);
  }
  if (!data) throw new Error("Telegram delivery is unavailable.");
  return data;
}

export default function AdminTelegramDelivery({ notificationId }: { notificationId: string }) {
  const [counts, setCounts] = useState<DeliveryCounts | null>(null);
  const [working, setWorking] = useState<DeliveryAction | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const run = async (action: DeliveryAction) => {
    setWorking(action);
    setError("");
    setNotice("");
    try {
      if (action === "resume") {
        const result = await telegramDelivery<ResumeResult>(notificationId, "resume");
        if (result.source_unavailable) setNotice("Telegram could not copy the original message.");
        else if (result.paused) setNotice("Sending paused. Refresh delivery before resuming.");
        else if (result.continuing) setNotice("More batches scheduled. Refresh delivery for the latest count.");
        else setNotice(`Telegram delivered ${result.sent} in this batch${result.failed ? ` · ${result.failed} failed` : ""}.`);
      }
      setCounts(await telegramDelivery<DeliveryCounts>(notificationId, "status"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Telegram delivery is unavailable.");
    } finally {
      setWorking(null);
    }
  };

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" className="min-h-11" disabled={working !== null} onClick={() => void run("status")}>
          {working === "status" ? <Loader2 aria-hidden className="animate-spin" /> : <RefreshCw aria-hidden />}
          {counts ? "Refresh Telegram delivery" : "Telegram delivery"}
        </Button>
        {counts && counts.remaining > 0 && counts.delivered > 0 && (
          <Button size="sm" className="min-h-11" disabled={working !== null} onClick={() => void run("resume")}>
            {working === "resume" ? <Loader2 aria-hidden className="animate-spin" /> : <Send aria-hidden />}
            Resume Telegram
          </Button>
        )}
      </div>
      {counts && (
        <p className="text-sm text-muted-foreground" role="status">
          {counts.delivered.toLocaleString()} of {counts.total.toLocaleString()} linked Telegram accounts delivered
          {counts.remaining > 0 && ` · ${counts.remaining.toLocaleString()} remaining`}
          {counts.unconfirmed > 0 && ` · ${counts.unconfirmed.toLocaleString()} unconfirmed`}
        </p>
      )}
      {notice && <p className="text-xs text-muted-foreground" role="status">{notice}</p>}
      {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
    </div>
  );
}
