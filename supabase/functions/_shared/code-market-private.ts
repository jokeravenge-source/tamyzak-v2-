import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { callTelegramGateway, verifyTamayzakBotConnection } from "./telegram-gateway.ts";

const campaign = "2026-12-02-market-private";
export async function deliverMarketPrivateBatch(admin: SupabaseClient) {
  const pending = await admin.from("code_market_dm_deliveries").select("telegram_id", { head: true, count: "exact" }).eq("campaign", campaign).eq("state", "pending").lte("next_attempt_at", new Date().toISOString());
  if (pending.error) return "queue_unavailable";
  if (!pending.count) return "idle";
  const count = await admin.from("community_code_listings").select("id", { head: true, count: "exact" }).is("sold_at", null);
  if (count.error || !count.count) return "no_available_offers";
  const bot = await verifyTamayzakBotConnection();
  if (!bot.ok) return bot.error;
  const origin = Deno.env.get("PUBLIC_SITE_URL") || "https://tamyzak.lovable.app";
  const link = new URL("/", origin);
  if (link.protocol !== "https:") return "invalid_site_url";
  const number = new Intl.NumberFormat("ar-IQ").format(count.count);
  const message = {
    text: `🎟️ تدور على كود أستاذ بسعر مناسب؟\n\nهسه عدنا ${number} من العروض غير المباعة بقسم بيع الكودات على تميّزك.\nادخل للمجتمع ← بيع الكودات، وشوف التفاصيل والسعر وتواصل ويا البائع مباشرة.\n\nتأكد من صلاحية الكود قبل الشراء. تميّزك ما يستلم فلوس ولا يضمن عملية البيع.\n\n${link}\n\nلإيقاف إعلانات السوق أرسل /stop`,
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [[{ text: "افتح تميّزك", url: link.toString() }]] },
  };
  const claimed = await admin.rpc("claim_code_market_dm_batch", { _campaign: campaign });
  if (claimed.error) return "claim_failed";
  const rows = (claimed.data ?? []) as { telegram_id: number }[];
  const results = await Promise.all(rows.map(async ({ telegram_id }) => {
    const opted = await admin.from("code_market_dm_opt_out").select("telegram_id").eq("telegram_id", telegram_id).maybeSingle();
    const linked = await admin.from("telegram_verifications").select("telegram_user_id").eq("telegram_user_id", telegram_id).eq("verified", true).limit(1);
    let state = "skipped";
    let next = new Date().toISOString();
    if (opted.error || linked.error) state = "pending";
    else if (!opted.data && linked.data?.length && Number.isSafeInteger(telegram_id) && telegram_id > 0) {
      const result = await callTelegramGateway("sendMessage", { chat_id: telegram_id, ...message });
      const id = (result.data?.result as { message_id?: number } | undefined)?.message_id;
      const errorCode = Number(result.data?.error_code ?? result.status);
      if (result.ok && id) state = "sent";
      else if (errorCode === 429) {
        state = "pending";
        const retry = Number((result.data?.parameters as { retry_after?: number } | undefined)?.retry_after ?? 60);
        next = new Date(Date.now() + Math.max(60, Number.isFinite(retry) ? retry : 60) * 1000).toISOString();
      } else state = errorCode >= 400 && errorCode < 500 ? "failed" : "unknown";
    }
    const saved = await admin.from("code_market_dm_deliveries").update({ state, next_attempt_at: next }).eq("campaign", campaign).eq("telegram_id", telegram_id).eq("state", "sending");
    return saved.error ? "save_failed" : state;
  }));
  return results.reduce((summary, state) => ({ ...summary, [state]: (summary[state] ?? 0) + 1 }), {} as Record<string, number>);
}
