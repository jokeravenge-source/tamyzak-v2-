import { callTelegramGateway, TAMAYZAK_BOT_USERNAME } from "./telegram-gateway.ts";

export const REQUIRED_CHANNELS = ["@Tamayuzak", "@a6th_DHS"] as const;
export type ChannelResult = { channel: string; ok: boolean; joined: boolean; status?: string; error?: string };

type Call = typeof callTelegramGateway;
type Member = { status?: string; is_member?: boolean; user?: { id?: number } };

export function isTelegramMember(member: Member | null | undefined): boolean {
  return !!member && (["creator","administrator","member"].includes(member.status ?? "") ||
    (member.status === "restricted" && member.is_member === true));
}
function memberResult(response: Awaited<ReturnType<Call>>, expectedId: number): Member | null {
  if (!response.ok) return null;
  const member = response.data?.result as Member | undefined;
  return member?.user?.id === expectedId ? member : null;
}
const failure = (channel: string, error: string): ChannelResult => ({channel, ok:false, joined:false, error});

/** No positive membership cache. Every verification queries both channels. */
export async function checkRequiredChannels(telegramId: number, call: Call = callTelegramGateway): Promise<ChannelResult[]> {
  if (!Number.isSafeInteger(telegramId) || telegramId <= 0) return REQUIRED_CHANNELS.map(c => failure(c,"not_linked"));
  try {
    const me = await call("getMe", {});
    const bot = me.data?.result as { id?: number; username?: string; is_bot?: boolean } | undefined;
    if (!me.ok || !bot || bot.is_bot !== true || bot.username?.toLowerCase() !== TAMAYZAK_BOT_USERNAME.toLowerCase() || !Number.isSafeInteger(bot.id) || Number(bot.id) <= 0)
      return REQUIRED_CHANNELS.map(c => failure(c,"bot_connection_unavailable"));
    return await Promise.all(REQUIRED_CHANNELS.map(async channel => {
      try {
        // Telegram only guarantees getChatMember for other users when the bot is an administrator.
        const [rights, response] = await Promise.all([
          call("getChatMember", {chat_id:channel,user_id:bot.id}),
          call("getChatMember", {chat_id:channel,user_id:telegramId}),
        ]);
        const administrator = memberResult(rights, bot.id!);
        if (!administrator || !["administrator","creator"].includes(administrator.status ?? "")) return failure(channel,"bot_not_channel_admin");
        const member = memberResult(response, telegramId);
        if (!member || !["creator","administrator","member","restricted","left","kicked"].includes(member.status ?? "")) return failure(channel,"telegram_check_unavailable");
        return {channel,ok:true,joined:isTelegramMember(member),status:member.status};
      } catch { return failure(channel,"telegram_check_unavailable"); }
    }));
  } catch { return REQUIRED_CHANNELS.map(c => failure(c,"telegram_check_unavailable")); }
}
export function allChannelsJoined(channels: ChannelResult[]): boolean {
  return channels.length === REQUIRED_CHANNELS.length &&
    REQUIRED_CHANNELS.every(channel => channels.some(result => result.channel === channel && result.ok === true && result.joined === true));
}
