import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { callTelegramGateway, verifyTamayzakBotConnection } from "../_shared/telegram-gateway.ts";
import { dailyText, hasPostingRights, inPostingWindow, site, target } from "./message.ts";

const json = (data: object, status = 200) => Response.json(data, {status});
Deno.serve(async (req) => {
  if (req.method !== "POST") return json({code:"METHOD_NOT_ALLOWED"},405);
  const denied = authenticateCronRequest(req);
  if (denied) return denied;
  const params = new URL(req.url).searchParams;
  // Lovable recurring schedules send a fixed JSON body and cannot add query parameters.
  // Authentication above is required for both invocation forms.
  let mode: "check" | "first" | undefined;
  if (req.body !== null) {
    const body = await req.json().catch(() => null);
    if (body === null || Array.isArray(body) || typeof body !== "object")
      return json({code:"INVALID_SCHEDULER_BODY"},400);
    if ("mode" in body) {
      if (body.mode !== "check" && body.mode !== "first") return json({code:"INVALID_SCHEDULER_MODE"},400);
      mode = body.mode;
    }
  }
  const checkOnly = params.get("check") === "1" || mode === "check";
  const firstOnly = params.get("first") === "1" || mode === "first";
  if (!checkOnly && Deno.env.get("TELEGRAM_DAILY_SUMMARY_ENABLED") !== "true") return json({status:"disabled"});
  if (!checkOnly && !firstOnly && !inPostingWindow(new Date())) return json({status:"outside_window"});
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return json({code:"DB_UNAVAILABLE"},503);

  const verified = await verifyTamayzakBotConnection();
  if (!verified.ok) return json({code:"BOT_NOT_VERIFIED"},409);
  const [me, chat] = await Promise.all([callTelegramGateway("getMe",{}), callTelegramGateway("getChat",{chat_id:target})]);
  const bot = me.data?.result as {id?:unknown} | undefined;
  const channel = chat.data?.result as Record<string,unknown> | undefined;
  if (!me.ok || !chat.ok || typeof bot?.id !== "number" || typeof channel?.id !== "number") return json({code:"CHANNEL_UNAVAILABLE"},409);
  const member = await callTelegramGateway("getChatMember",{chat_id:channel.id,user_id:bot.id});
  if (!member.ok || !hasPostingRights(channel, member.data?.result as Record<string,unknown> | undefined))
    return json({code:"BOT_CANNOT_POST"},409);
  if (checkOnly) return json({status:"ready",channel:target});

  const db = createClient(url,key);
  const {data:row,error} = await db.rpc("claim_telegram_daily_summary", {_first_only:firstOnly}).maybeSingle<{
    summary_id:string; baghdad_day:string; title:string; subject:string; lead:string;
  }>();
  if (error) return json({code:"QUEUE_UNAVAILABLE"},503);
  if (!row) return json({status:"already_reserved_or_no_eligible_summary"});

  // Only catalog metadata and owner-approved copy leave the site; no private URLs or PDFs.
  const result = await callTelegramGateway("sendMessage",{
    chat_id:channel.id,text:dailyText(row),link_preview_options:{is_disabled:true},
    reply_markup:{inline_keyboard:[[{text:"📚 افتح ملخصات تميّزك",url:site}]]},
  });
  const message = result.data?.result as {message_id?:unknown} | undefined;
  // Never auto-retry a reserved send, including an ambiguous transport failure.
  if (!result.ok || typeof message?.message_id !== "number") return json({code:"SEND_NOT_CONFIRMED",day:row.baghdad_day},502);
  const {error: saved} = await db.from("telegram_summary_delivery").update({state:"sent",telegram_message_id:message.message_id})
    .eq("baghdad_day",row.baghdad_day).eq("summary_id",row.summary_id);
  if (saved) return json({code:"SENT_RECEIPT_NOT_SAVED",message_id:message.message_id},503);
  return json({status:"sent",message_url:"https://t.me/a6th_dhs/" + message.message_id});
});
