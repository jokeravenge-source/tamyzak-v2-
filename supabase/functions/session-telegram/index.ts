// DHS Telegram integration deployment revision: 2026-12-23.
import { createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { botCanPostBattle, resolvedBattleChatId, telegramGroupTarget } from "../_shared/battle-group-target.ts";
import {
  dueSessionPosts,
  makeSessionNotice,
  sessionAnnouncementSlot,
  type SessionNotice,
  type SessionTopic,
} from "../_shared/session-notice.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { callTelegramGateway, TAMAYZAK_BOT_USERNAME } from "../_shared/telegram-gateway.ts";
import { deliverMarketPrivateBatch } from "../_shared/code-market-private.ts";
import { deliverUsernameRequestBatch } from "../_shared/username-request-telegram.ts";
import { deliverStudyTimerStops } from "../_shared/study-timer-telegram.ts";
import { deliverBotStudyNotices } from "../_shared/bot-study-notices.ts";
import { runDailyQuiz, DHS_DAILY_QUIZ_CHANNEL } from "../_shared/daily-telegram-quiz.ts";
import { deliverCustomCourseReminders } from "../_shared/course-exam-reminders.ts";

// Keep these URLs immutable. Telegram can reuse an earlier upload for the same URL.
const SESSION_BANNER_REVISION = "75388b21432e7fa7e594bcd57d2823bd35bf8b13";
const SESSION_BANNER_BASE = `https://raw.githubusercontent.com/jokeravenge-source/tamyzak-v2-/${SESSION_BANNER_REVISION}/public/`;

function hasScheduledServiceBearer(req: Request, key: string) {
  // The checked-in pg_cron job uses the service-role key. The platform-managed
  // scheduler can still authenticate with the rotating cron secret.
  const authorization = req.headers.get("authorization") ?? "";
  const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();
  return timingSafeEqual(digest(authorization), digest(`Bearer ${key}`));
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return Response.json({ error: "METHOD_NOT_ALLOWED" }, { status: 405 });
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const url = Deno.env.get("SUPABASE_URL");
  const denied = authenticateCronRequest(req);
  if (denied && !(key && hasScheduledServiceBearer(req, key))) return denied;
  if (!key || !url) return Response.json({ error: "SERVER_CONFIG" }, { status: 500 });

  const admin = createClient(url, key);
  try {
    const now = Date.now();
    const slotTime = sessionAnnouncementSlot(now);
    const slot = new Date(slotTime).toISOString();
    const due = dueSessionPosts(slotTime, now);
    const timerStops = deliverStudyTimerStops(admin).catch(() => ({ sent: 0, state: "queue_unavailable" }));
    const botStudyNotices =
      Deno.env.get("TELEGRAM_STUDY_ENABLED") === "true"
        ? deliverBotStudyNotices(admin).catch(() => ({ sent: 0, state: "queue_unavailable" }))
        : Promise.resolve({ sent: 0, state: "disabled" });
    const courseReminders = deliverCustomCourseReminders(admin, now).catch(() => ({
      sent: 0,
      state: "queue_unavailable",
    }));
    // Daily contest is independent of the ordinary session & battle reservation.
    // Leave the flag unset until bank and gateway smoke tests have succeeded.
    const dailyQuiz =
      Deno.env.get("TELEGRAM_QUIZ_ENABLED") === "true" && Deno.env.get("TELEGRAM_DAILY_QUIZ_ENABLED") === "true"
        ? runDailyQuiz(now, {
            tg: callTelegramGateway,
            rpc: async (name, args) => {
              const { data, error } = await admin.rpc(name, args);
              if (error) throw new Error("daily_quiz_rpc_failed");
              return data;
            },
            validateChannel: async () => {
              const [me, chat] = await Promise.all([
                callTelegramGateway("getMe", {}),
                callTelegramGateway("getChat", { chat_id: DHS_DAILY_QUIZ_CHANNEL }),
              ]);
              const bot = me.data?.result as { id?: number; username?: string } | undefined;
              const destination = chat.data?.result as { type?: string; username?: string } | undefined;
              const chatId = resolvedBattleChatId(destination);
              if (
                !me.ok ||
                !bot?.id ||
                bot.username?.toLowerCase() !== TAMAYZAK_BOT_USERNAME ||
                !chat.ok ||
                !chatId ||
                destination?.type !== "channel" ||
                destination.username?.toLowerCase() !== DHS_DAILY_QUIZ_CHANNEL.slice(1).toLowerCase()
              )
                return null;
              const member = await callTelegramGateway("getChatMember", { chat_id: chatId, user_id: bot.id });
              return member.ok && botCanPostBattle(destination, member.data?.result) ? chatId : null;
            },
          })
            .then((state) => {
              if (/unconfirmed|unavailable/.test(state)) console.warn("DHS daily quiz:", state);
              return state;
            })
            .catch(() => {
              console.error("DHS daily quiz scheduler failed; inspect private day state");
              return "scheduler_unavailable";
            })
        : Promise.resolve("disabled");
    // Drain private deliveries outside the session, battle and break posting windows.
    if (!due.length) {
      const [market, usernames, timers, courses, botStudy, quiz] = await Promise.all([
        deliverMarketPrivateBatch(admin),
        deliverUsernameRequestBatch(admin).catch(() => ({ sent: 0, state: "queue_unavailable" })),
        timerStops,
        courseReminders,
        botStudyNotices,
        dailyQuiz,
      ]);
      return Response.json({ due: false, market, usernames, timers, courses, botStudy, quiz });
    }
    // Private timer notices are independent of the public channel's schedule.
    // deno-lint-ignore no-explicit-any
    const rt = (globalThis as any).EdgeRuntime;
    const privateReminders = Promise.all([timerStops, courseReminders, botStudyNotices, dailyQuiz]);
    if (rt?.waitUntil) rt.waitUntil(privateReminders);
    else await privateReminders;
    const stillDue = (kind: SessionNotice["kind"]) => dueSessionPosts(slotTime, Date.now()).includes(kind);

    const lookup = await admin.from("session_telegram_posts").select("kind").eq("slot", slot).in("kind", due);
    if (lookup.error) throw lookup.error;
    const reserved = new Set(lookup.data?.map((row) => row.kind));
    const pending = due.filter((kind) => !reserved.has(kind));
    if (!pending.length) return Response.json({ due: true, delivery: "already_reserved" });

    const battleDue = pending.includes("battle");
    let winner: SessionTopic | undefined;
    if (battleDue) {
      const { data: roundId, error } = await admin.rpc("_royale_finalize", { _slot: slot });
      if (error) throw error;
      if (!roundId) return Response.json({ due: false });
      const round = await admin.from("session_royales").select("subject,chapter,language").eq("id", roundId).single();
      if (round.error || !round.data) throw new Error("WINNER_UNAVAILABLE");
      winner = round.data as SessionTopic;
    }

    // All scheduled session notices, including the scheduled Royale, use
    // the same sessions destination, independent of the student challenge group.
    // Owner-selected sessions channel; do not inherit stale environment destinations.
    const sessionsChannel = "@DHSSession";
    const target = telegramGroupTarget(sessionsChannel, "");
    if (!target) return Response.json({ due: true, delivery: "destination_not_configured" });

    const [me, chat] = await Promise.all([
      callTelegramGateway("getMe", {}),
      callTelegramGateway("getChat", { chat_id: target }),
    ]);
    const bot = me.data?.result as { id?: number; username?: string } | undefined;
    const destination = chat.data?.result;
    const chatId = resolvedBattleChatId(destination);
    if (!me.ok || !bot?.id || bot.username?.toLowerCase() !== TAMAYZAK_BOT_USERNAME || !chat.ok || !chatId) {
      return Response.json({ error: "BOT_OR_GROUP_UNAVAILABLE" }, { status: 409 });
    }
    const member = await callTelegramGateway("getChatMember", { chat_id: chatId, user_id: bot.id });
    if (!member.ok || !botCanPostBattle(destination, member.data?.result))
      return Response.json({ error: "BOT_POST_PERMISSION_REQUIRED" }, { status: 409 });

    if (!stillDue(pending[0])) return Response.json({ due: false });
    let studentCount = 0;
    if (pending.includes("session") || pending.includes("break")) {
      const count = await admin.rpc("session_telegram_room_count");
      if (count.error || typeof count.data !== "number" || !Number.isSafeInteger(count.data) || count.data < 0) {
        throw new Error("ROOM_COUNT_UNAVAILABLE");
      }
      studentCount = count.data;
    }

    const origin = Deno.env.get("PUBLIC_SITE_URL") || "https://tamyzak.lovable.app";
    const notices: SessionNotice[] = winner
      ? [{ kind: "battle", winner }]
      : pending.flatMap((kind) => (kind === "battle" ? [] : [{ kind, studentCount }]));
    const deliveries: Record<string, string> = {};
    for (const notice of notices) {
      const { kind } = notice;
      if (!stillDue(kind)) continue;
      const message = makeSessionNotice(slot, origin, notice);
      const reservation = await admin
        .from("session_telegram_posts")
        .upsert({ slot, kind }, { onConflict: "slot,kind", ignoreDuplicates: true })
        .select("slot")
        .maybeSingle();
      if (reservation.error) throw reservation.error;
      if (!reservation.data) {
        deliveries[kind] = "already_reserved";
        continue;
      }

      // Send the distinct study-start and break banners with the existing caption
      // and room button. A definite rejection permits a fallback; a timeout
      // does not, since Telegram might already have delivered the message.
      let result;
      if (kind === "session" || kind === "break") {
        const banner = kind === "session" ? "session-start" : "session-break";
        const photo = (filename: string) =>
          callTelegramGateway("sendPhoto", {
            chat_id: chatId,
            photo: SESSION_BANNER_BASE + filename,
            caption: message.text,
            reply_markup: message.reply_markup,
          });
        const rejected = (response: Awaited<ReturnType<typeof callTelegramGateway>>) =>
          !response.ok && [400, 404, 405, 413, 415, 422].includes(response.status);
        // Telegram compresses sendPhoto uploads. Fetch the pinned original and
        // upload it as a document to retain its exact PNG bytes. A failed asset
        // fetch is safe to fall back from because nothing has been sent yet.
        let original: Blob | undefined;
        try {
          const asset = await fetch(SESSION_BANNER_BASE + banner + "-HD.png", {
            signal: AbortSignal.timeout(5_000),
          });
          if (asset.ok) {
            const bytes = await asset.arrayBuffer();
            const signature = new Uint8Array(bytes, 0, Math.min(8, bytes.byteLength));
            if (
              bytes.byteLength <= 10_000_000 &&
              signature.length === 8 &&
              [137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => signature[i] === value)
            ) {
              original = new Blob([bytes], { type: "image/png" });
            }
          }
        } catch (error) {
          console.warn("Original session banner download failed", banner, error);
        }
        if (original) {
          // The Bot API requires multipart for a PNG document (not a remote URL).
          const form = new FormData();
          form.set("chat_id", String(chatId));
          form.set("document", original, banner + "-HD.png");
          form.set("caption", message.text);
          form.set("reply_markup", JSON.stringify(message.reply_markup));
          result = await callTelegramGateway("sendDocument", form);
        }
        // Keep the channel announcement working if the original is unavailable
        // or the gateway definitely rejects multipart. Never retry a timeout.
        if (!result || rejected(result)) {
          result = await photo(banner + "-HD.png");
        }
        if (rejected(result)) {
          console.warn("HD session banner rejected; using legacy banner", banner, result.status);
          result = await photo(banner + ".jpg");
        }
        if (rejected(result)) {
          result = await callTelegramGateway("sendMessage", { chat_id: chatId, ...message });
        }
      } else {
        result = await callTelegramGateway("sendMessage", { chat_id: chatId, ...message });
      }
      const messageId = (result.data?.result as { message_id?: number } | undefined)?.message_id;
      const state =
        result.ok && messageId ? "sent" : result.status >= 400 && result.status < 500 ? "failed" : "unknown";
      const { error } = await admin
        .from("session_telegram_posts")
        .update({ state, telegram_message_id: messageId ? String(messageId) : null })
        .eq("slot", slot)
        .eq("kind", kind);
      if (error) throw error;
      deliveries[kind] = state;
    }
    return Response.json({ due: true, deliveries });
  } catch (error) {
    console.error("session-telegram", error);
    return Response.json({ error: "SESSION_POST_FAILED" }, { status: 500 });
  }
});
