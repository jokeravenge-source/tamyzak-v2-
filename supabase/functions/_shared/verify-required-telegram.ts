import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { REQUIRED_CHANNELS, checkRequiredChannels, allChannelsJoined, type ChannelResult } from "./required-telegram-membership.ts";

export async function verifyRequiredTelegram(userId: string) {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const empty = (error: string, linked = false) => ({
    userId, required:true, ok:false, joined:false, linked, error,
    channels: REQUIRED_CHANNELS.map(channel => ({channel,ok:false,joined:false,error} as ChannelResult)),
    missingChannels:[...REQUIRED_CHANNELS],
  });
  const { data: row, error } = await admin.from("telegram_verifications")
    .select("telegram_user_id,verified,telegram_username").eq("user_id",userId).maybeSingle();
  if (error) return empty("verification_unavailable");
  const telegramId = Number(row?.telegram_user_id);
  if (row?.verified !== true || !Number.isSafeInteger(telegramId) || telegramId <= 0) return empty("not_linked");
  const channels = await checkRequiredChannels(telegramId);
  // Do not authorize a response from an account that was disconnected or relinked during the request.
  const {data: current,error: currentError} = await admin.from("telegram_verifications")
    .select("telegram_user_id,verified").eq("user_id",userId).maybeSingle();
  if (currentError) return empty("verification_unavailable");
  if (current?.verified !== true || Number(current.telegram_user_id) !== telegramId) return empty("not_linked");
  const ok = channels.every(c => c.ok);
  return {userId,required:true,ok,joined:allChannelsJoined(channels),linked:true,
    telegramAccount:{username:row.telegram_username ?? null},
    channels,missingChannels:channels.filter(c => !c.joined).map(c => c.channel),
    error:ok ? null : channels.find(c=>!c.ok)?.error ?? "verification_unavailable"};
}
