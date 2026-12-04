import { protect } from "../_shared/guard.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { callTelegramGateway } from "../_shared/telegram-gateway.ts";
import {
  createTelegramBroadcastSender, getTelegramResumePage, summarizeTelegramDelivery, telegramBroadcastRequest,
  telegramCopySourceMissing, telegramDeliveryUnconfirmed, telegramErrorCode, type TelegramDelivery, type TelegramSourceMessage,
} from "../_shared/telegram-broadcast.ts";

const BATCH_SIZE = 100;
const RESUME_SEND_LIMIT = 24;
const CONCURRENCY = 8;
const MAX_HOPS = 123;
const STATUS_PAGE_SIZE = 500;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function recipientQuery(admin: SupabaseClient, count?: "exact") {
  return admin.from("telegram_verifications")
    .select("telegram_user_id,user_id", { count })
    .eq("verified", true)
    .not("telegram_user_id", "is", null)
    .order("user_id", { ascending: true });
}

async function readTelegramDelivery(admin: SupabaseClient, notificationKey: string) {
  const eligible = new Set<number>();
  for (let offset = 0; ; offset += STATUS_PAGE_SIZE) {
    const { data, error } = await recipientQuery(admin).range(offset, offset + STATUS_PAGE_SIZE - 1);
    if (error) throw error;
    for (const row of data ?? []) {
      const id = Number(row.telegram_user_id);
      if (id) eligible.add(id);
    }
    if ((data?.length ?? 0) < STATUS_PAGE_SIZE) break;
  }
  const receipts: TelegramDelivery[] = [];
  for (let offset = 0; ; offset += STATUS_PAGE_SIZE) {
    const { data, error } = await admin.from("telegram_notifications_sent")
      .select("telegram_user_id,message_id")
      .eq("notification_key", notificationKey)
      .order("telegram_user_id")
      .range(offset, offset + STATUS_PAGE_SIZE - 1);
    if (error) throw error;
    receipts.push(...(data ?? []));
    if ((data?.length ?? 0) < STATUS_PAGE_SIZE) break;
  }
  return summarizeTelegramDelivery(eligible, receipts);
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (b: unknown, s = 200) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization") ?? "";
    const bearer = authHeader.replace("Bearer ", "").trim();
    const isInternal = bearer.length > 0 && bearer === SERVICE_KEY;

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);

    if (!isInternal) {
      const guard = await protect(req, "telegram-notify", { max: 10, windowSeconds: 60 });
      if (!guard.ok) return json({ error: guard.error }, guard.status);
      const userClient = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } });
      const { data: u, error: uErr } = await userClient.auth.getUser();
      if (uErr || !u?.user) return json({ error: "unauthorized" }, 401);
      const { data: roleRow } = await admin
        .from("user_roles").select("role").eq("user_id", u.user.id).eq("role", "admin").maybeSingle();
      if (!roleRow) return json({ error: "forbidden" }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const resumeBatch = body.action === "resume_batch";
    const savedNotification = resumeBatch || body.action === "status" || body.action === "resume";
    const resumeCursor = resumeBatch ? body.cursor ?? null : null;
    if (resumeCursor !== null && (typeof resumeCursor !== "string" || !UUID.test(resumeCursor))) {
      return json({ error: "Invalid Telegram delivery cursor." }, 400);
    }
    let notificationKey = body.notification_key ? String(body.notification_key).slice(0, 200) : null;
    let link = body.link ? String(body.link).slice(0, 500) : null;
    let sources: TelegramSourceMessage[] = [];

    if (savedNotification) {
      const id = String(body.notification_id ?? "");
      if (!UUID.test(id)) return json({ error: "Invalid notification ID." }, 400);
      const { data: notification, error } = await admin.from("notifications").select("id,link").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!notification) return json({ error: "Notification not found." }, 404);
      notificationKey = `notif:${notification.id}`;
      link = notification.link;

      if (body.action === "status") return json(await readTelegramDelivery(admin, notificationKey));

      // The delivered message is the source of truth for earlier photo and video uploads.
      const { data, error: sourceError } = await admin.from("telegram_notifications_sent")
        .select("telegram_user_id,message_id")
        .eq("notification_key", notificationKey)
        .gt("message_id", 0)
        .order("sent_at", { ascending: false })
        .limit(3);
      if (sourceError) throw sourceError;
      if (!data?.length) return json({ error: "No confirmed Telegram message is available to resume this notification." }, 409);
      sources = data.map(row => ({ telegram_user_id: Number(row.telegram_user_id), message_id: Number(row.message_id) }));
    }

    const title = String(body.title ?? "").slice(0, 200).trim();
    const text = String(body.body ?? "").slice(0, 3500).trim();
    const photoUrl = body.photo_url ? String(body.photo_url).slice(0, 1000) : null;
    const videoUrl = body.video_url ? String(body.video_url).slice(0, 1000) : null;
    const audience = !savedNotification && body.audience === "user" ? "user" : "all";
    const targetUserId = body.target_user_id ? String(body.target_user_id) : null;
    const offset = isInternal ? Math.max(0, Math.floor(Number(body.offset ?? 0)) || 0) : 0;
    const hop = isInternal ? Math.max(0, Math.floor(Number(body.hop ?? 0)) || 0) : 0;
    if (!sources.length && !title && !text) return json({ error: "empty_message" }, 400);

    let query = resumeBatch
      ? recipientQuery(admin).limit(BATCH_SIZE)
      : recipientQuery(admin, offset === 0 ? "exact" : undefined).range(offset, offset + BATCH_SIZE - 1);
    if (resumeCursor !== null) query = query.gt("user_id", resumeCursor);
    if (audience === "user") {
      if (!targetUserId) return json({ error: "missing_target_user" }, 400);
      query = query.eq("user_id", targetUserId);
    }

    const { data: rows, error: rErr, count } = await query;
    if (rErr) return json({ error: rErr.message }, 500);

    const msg = [title ? `<b>${esc(title)}</b>` : "", text ? esc(text) : ""].filter(Boolean).join("\n\n");
    const ids = [...new Set((rows ?? []).map(row => Number(row.telegram_user_id)).filter(Boolean))];
    let recorded = new Set<number>();
    if (notificationKey && ids.length) {
      const { data, error } = await admin.from("telegram_notifications_sent")
        .select("telegram_user_id").eq("notification_key", notificationKey).in("telegram_user_id", ids);
      if (error) throw error;
      recorded = new Set((data ?? []).map(row => Number(row.telegram_user_id)));
    }
    const page = resumeBatch ? getTelegramResumePage(rows ?? [], recorded, RESUME_SEND_LIMIT, rows?.length === BATCH_SIZE) : null;
    const pending = page?.pending ?? ids.filter(id => !recorded.has(id));
    const sender = createTelegramBroadcastSender(callTelegramGateway);
    let sent = 0, failed = 0, skipped = recorded.size, unconfirmed = 0, unavailable = 0, cursor = 0, sourceIndex = 0;
    const sourceUnavailable = () => sources.length > 0 && sourceIndex >= sources.length;

    const send = async (chatId: number) => {
      while (!sourceUnavailable()) {
        const index = sourceIndex;
        const source = sources[index];
        const response = await sender.dispatch(telegramBroadcastRequest({ chatId, text: msg, link, photoUrl, videoUrl, source }));
        if (!source || !telegramCopySourceMissing(response)) return response;
        if (sourceIndex === index) sourceIndex++;
      }
      return { ok: false, status: 400, data: null, error: "original_message_unavailable" };
    };

    const worker = async () => {
      while (cursor < pending.length && !sender.isPaused() && !sourceUnavailable()) {
        const id = pending[cursor++];
        let deliveryId: string | null = null;
        if (notificationKey) {
          const { data, error } = await admin.from("telegram_notifications_sent")
            .insert({ notification_key: notificationKey, telegram_user_id: id }).select("id").single();
          if (error || !data?.id) {
            if (error?.code === "23505") skipped++;
            else failed++;
            continue;
          }
          deliveryId = data.id;
        }

        const response = await send(id);
        if (response.ok) {
          sent++;
          const messageId = Number((response.data?.result as { message_id?: unknown } | undefined)?.message_id);
          if (deliveryId && Number.isSafeInteger(messageId) && messageId > 0) {
            const { error } = await admin.from("telegram_notifications_sent").update({ message_id: messageId }).eq("id", deliveryId);
            if (error) unconfirmed++;
          } else if (deliveryId) {
            unconfirmed++;
          }
        } else if (telegramDeliveryUnconfirmed(response)) {
          // Telegram may have accepted the request before a timeout. Keep its reservation.
          unconfirmed++;
        } else {
          failed++;
          const code = telegramErrorCode(response);
          if (code === 403 || (code === 400 && /chat not found/i.test(response.error ?? ""))) unavailable++;
          if (deliveryId) {
            const { error } = await admin.from("telegram_notifications_sent").delete().eq("id", deliveryId);
            if (error) unconfirmed++;
          }
        }
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    const hasMore = !resumeBatch && audience === "all" && (rows?.length ?? 0) === BATCH_SIZE && hop < MAX_HOPS && !sender.isPaused() && !sourceUnavailable();
    if (hasMore) {
      const next = fetch(`${SUPABASE_URL}/functions/v1/telegram-notify`, {
        method: "POST",
        headers: { Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, offset: offset + BATCH_SIZE, hop: hop + 1 }),
      }).then(async (response) => {
        if (!response.ok) console.error("telegram-notify next batch failed", response.status);
        await response.body?.cancel();
      }).catch((error) => console.error("telegram-notify next batch failed", error));
      // deno-lint-ignore no-explicit-any
      const rt = (globalThis as any).EdgeRuntime;
      if (rt?.waitUntil) rt.waitUntil(next); else await next;
    }
    console.log(`telegram-notify hop ${hop} offset ${offset}: sent ${sent}, failed ${failed}, skipped ${skipped}, unconfirmed ${unconfirmed}, more ${hasMore}`);

    return json({
      sent, failed, skipped, unconfirmed, total: count ?? rows?.length ?? 0,
      continuing: hasMore, paused: sender.isPaused(), source_unavailable: sourceUnavailable(),
      ...(page && {
        next_cursor: sender.isPaused() ? resumeCursor : page.nextCursor,
        retry_after_ms: sender.retryAfterMs(),
        unavailable,
      }),
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
