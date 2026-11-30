export const TAMAYZAK_BOT_USERNAME = "sovforcejoin_bot";
export const TAMAYZAK_BOT_URL = `https://t.me/${TAMAYZAK_BOT_USERNAME}`;

type TelegramStartPayload = {
  token?: unknown;
  deepLink?: unknown;
};

/** Legacy callers may open only the official bot, never embed the code. */
export function tamayzakBotLink(payload: TelegramStartPayload | null | undefined): string | null {
  if (tamayzakConnectionCode(payload)) return TAMAYZAK_BOT_URL;
  const deepLink = typeof payload?.deepLink === "string" ? payload.deepLink : "";
  if (!deepLink) return null;
  try {
    const url = new URL(deepLink);
    return url.protocol === "https:" && url.hostname.toLowerCase() === "t.me" &&
      url.pathname.replace(/\/+$/, "").toLowerCase() === `/${TAMAYZAK_BOT_USERNAME}`.toLowerCase()
      ? TAMAYZAK_BOT_URL : null;
  } catch { return null; }
}

/** The connection secret is sent as a private bot message, never in the bot URL. */
export function tamayzakConnectionCode(payload: TelegramStartPayload | null | undefined): string | null {
  const code = typeof payload?.token === "string" ? payload.token.trim().toLowerCase() : "";
  return /^[a-f0-9]{48}$/.test(code) ? code : null;
}
