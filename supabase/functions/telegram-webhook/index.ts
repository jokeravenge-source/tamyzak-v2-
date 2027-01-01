// Two-channel subscription deployment: 2026-12-24.
// Options command deployment: 2026-12-24.
// Telegram course examination menu deployment revision: 2026-12-28.
// Owner callback verification deployment revision: 2026-12-23.
// Quiz reply labels deployment revision: 2026-12-23.
// DHS Telegram integration deployment revision: 2026-12-23.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  callTelegramGateway,
  TAMAYZAK_BOT_USERNAME,
  verifyTamayzakBotConnection,
} from "../_shared/telegram-gateway.ts";
import { handleWeeklyQuiz } from "./weekly-quiz.ts";
import { handleBotStudy } from "./bot-study.ts";
import { ARCHIVE_TOPIC, BANK_MENU, handleBank, SUMMARY_LIMIT } from "./bank-menu.ts";
import { handleForcedJoin } from "./force-join.ts";
import { handleSupport } from "./support-menu.ts";
import { handleThird, THIRD_SUBJECTS, type ThirdSubject } from "./third-intermediate.ts";
import { handleWeeklyPlanner } from "./weekly-planner.ts";
import { withBotTheme, BOT_ANIMATION_TIMEOUT_MS } from "./bot-theme.ts";
import { BOT_THEME_ASSETS } from "./bot-theme-assets.ts";
import { handleCourseMenu } from "./course-menu.ts";
import { handleMcqPractice, type BankRow } from "./mcq-practice.ts";
import { courseBotDb } from "./course-bot-db.ts";
import { handleBotDirectory } from "./bot-directory.ts";
import { handleInlineQuery, handleInlineStart, parseInlineStart } from "./inline-search.ts";
import { inlineCatalog } from "./inline-catalog.ts";
import { forwardedChannelId } from "../_shared/battle-channel-message.ts";
import { groupIdCommand } from "../_shared/battle-group-target.ts";

async function deriveSecret(apiKey: string): Promise<string> {
  const data = new TextEncoder().encode(`telegram-webhook:${apiKey}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function safeEqual(a: string | null, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const SITE_URL = "https://tamyzak.lovable.app/?src=telegram";
const WELCOME_TEXT =
  "👋 <b>أهلاً بك في تميّزك!</b>\n\n" +
  "تم فتح البوت بنجاح ✅\n" +
  "انسخ كود الربط من موقع تميّزك وأرسله هنا برسالة خاصة. فتح البوت وحده لا يربط الحساب.\n" +
  `${SITE_URL}`;
const WELCOME_KEYBOARD = {
  inline_keyboard: [[{ text: "🌐 افتح الموقع وأكمل التسجيل", url: SITE_URL }]],
};
const EXPIRED_TEXT =
  "⏳ <b>كود الربط غير صالح</b>\n\n" +
  "كود الربط صالح لمدة 15 دقيقة ولمرة واحدة. ارجع إلى تميّزك وولّد كوداً جديداً، ثم أرسله هنا برسالة.";

/** Never throws and never hangs: a slow connector must not crash the worker. */
async function rawTg(method: string, body: unknown) {
  return callTelegramGateway(method, body, method === "sendAnimation" ? BOT_ANIMATION_TIMEOUT_MS : undefined);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY");
  if (!TELEGRAM_API_KEY) return new Response("TELEGRAM_API_KEY missing", { status: 500 });

  const expected = await deriveSecret(TELEGRAM_API_KEY);
  const actual = req.headers.get("X-Telegram-Bot-Api-Secret-Token");
  if (!safeEqual(actual, expected)) return new Response("Unauthorized", { status: 401 });

  // Never attach a website account through a Telegram connection belonging
  // to a different bot, even if that connection has a valid webhook secret.
  const bot = await verifyTamayzakBotConnection();
  if (!bot.ok) {
    return new Response(JSON.stringify({ ok: true, ignored: bot.error, actualBotUsername: bot.actualUsername }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const update = await req.json().catch(() => null);
    const tg = withBotTheme(rawTg, update, BOT_THEME_ASSETS);
    const inline = inlineCatalog(supabase);
    // Inline discovery returns only approved public metadata. It never records
    // group participants or delivers a PDF; opening a result uses the private gate.
    if (await handleInlineQuery(update, {tg:rawTg,secret:TELEGRAM_API_KEY,list:inline.list}))
      return new Response(JSON.stringify({ok:true}));
    const inlineStart = await parseInlineStart(update, TELEGRAM_API_KEY);
    // Record verified private contacts before checking membership, so /start
    // users are recorded without weakening the content gate. Preference commands
    // work even if a user has left the required channels.
    if (await handleBotDirectory(update, {
      tg,
      record: async actor => {
        const referred = inlineStart?.referral && inlineStart.ref && actor.isStart && inlineStart.telegramId===actor.telegramId;
        const {data,error}=referred && inlineStart?.ref ? await supabase.rpc("telegram_bot_record_inline_start",{
          _telegram_id:actor.telegramId,_username:actor.username,_kind:inlineStart.ref.kind,_item_id:inlineStart.ref.id
        }) : await supabase.rpc("telegram_bot_record_user",{
          _telegram_id:actor.telegramId,_username:actor.username,
          _is_start:actor.isStart,_notice_choice:actor.noticeChoice
        });
        if(error)throw Error("bot_directory_record_failed");
        return data ?? {recorded:false};
      }
    })) return new Response(JSON.stringify({ok:true}));
    const owner = async () => {
        // Existing owner-only quiz binding, cross-checked against the known
        // support contact and a currently verified administrator account.
        const { data: tester, error: testerError } = await supabase
          .from("telegram_quiz_tester").select("telegram_id").eq("singleton", true).maybeSingle();
        if (testerError || !tester) return null;
        const id = Number(tester.telegram_id);
        if (!Number.isSafeInteger(id) || id <= 0) return null;
        const { data: contact, error: contactError } = await supabase
          .from("telegram_bot_users").select("username").eq("telegram_id", id).maybeSingle();
        if (contactError || contact?.username?.toLowerCase() !== "ias404") return null;
        const { data: links, error: linkError } = await supabase
          .from("telegram_verifications").select("user_id")
          .eq("telegram_user_id", id).eq("verified", true);
        if (linkError || !links?.length) return null;
        const { data: admins, error: adminError } = await supabase
          .from("user_roles").select("user_id").in("user_id", links.map(link => link.user_id))
          .eq("role", "admin").limit(1);
        return !adminError && admins?.length ? id : null;
      }
    // Support remains available even if a student cannot satisfy the membership
    // gate; it never returns restricted content or changes an account.
    if (await handleSupport(update, {
      tg, menu: BANK_MENU,
      owner,
    })) return new Response(JSON.stringify({ ok: true }));
    const thirdDeps: Parameters<typeof handleThird>[1] = {
      tg, owner,
      open: async subject => {
        const {error}=await supabase.from("telegram_third_import_state").upsert({
          singleton:true,subject,expires_at:new Date(Date.now()+2*60*60*1000).toISOString()
        });
        if(error) throw Error("third_import_open_failed");
      },
      close: async () => {
        const {error}=await supabase.from("telegram_third_import_state").delete().eq("singleton",true);
        if(error) throw Error("third_import_close_failed");
      },
      add: async file => {
        const {data,error}=await supabase.rpc("telegram_third_stage",{
         _file_id:file.file_id,_unique_id:file.unique_id,_title:file.title,_size:file.size,_source_url:file.source_url
        });
        if(error) throw Error("third_import_stage_failed");
        return String(data);
      },
      publish: async () => {
        const {data,error}=await supabase.rpc("telegram_third_publish");
        if(error) throw Error("third_publish_failed");
        return Number(data);
      },
      counts: async () => {
        return await Promise.all(Object.keys(THIRD_SUBJECTS).map(async subject=>{
          const count=async (published:boolean)=>{
            const {count,error}=await supabase.from("telegram_third_files").select("id",{count:"exact",head:true})
              .eq("subject",subject).eq("published",published);
            if(error) throw Error("third_count_failed");return count??0;
          };
          return {subject,pending:await count(false),published:await count(true)};
        }));
      },
      page: async (subject,offset,limit)=>{
        const {data,error}=await supabase.from("telegram_third_files").select("id,title")
          .eq("subject",subject).eq("published",true).order("title").order("id").range(offset,offset+limit-1);
        if(error) throw Error("third_list_failed");return data??[];
      },
      get: async id=>{
        const {data,error}=await supabase.from("telegram_third_files").select("id,subject,title,telegram_file_id,source_url")
          .eq("id",id).eq("published",true).maybeSingle();
        if(error) throw Error("third_get_failed");
        return data?{...data,subject:data.subject as ThirdSubject}:null;
      },
    };
    if (await handleThird(update, thirdDeps, true)) return new Response(JSON.stringify({ok:true}));
    if (await handleForcedJoin(update, tg)) return new Response(JSON.stringify({ ok: true }));
    if (await handleInlineStart(inlineStart, {tg,get:inline.get})) return new Response(JSON.stringify({ok:true}));
    if (await handleThird(update, thirdDeps)) return new Response(JSON.stringify({ok:true}));
    if (await handleWeeklyPlanner(update, {
      tg, menu: BANK_MENU,
      step: async args => await supabase.rpc("telegram_weekly_planner", args),
    })) return new Response(JSON.stringify({ ok: true }));
    if (await handleMcqPractice(update, {
      tg, secret: TELEGRAM_API_KEY,
      load: async ({subject,language,chapter}) => {
        const rows: BankRow[] = [];
        const limit = 500;
        for(let offset=0; offset<10000; offset+=limit) {
          let query = supabase.from("mcq_banks").select("id,subject,language,chapter,chapter_title,question,choices,answer_index");
          if(subject) query=query.eq("subject",subject);
          if(language) query=query.eq("language",language);
          if(chapter!==undefined) query=query.eq("chapter",chapter);
          const {data,error}=await query.order("id",{ascending:true}).range(offset,offset+limit-1);
          if(error) throw Error("practice_bank_unavailable");
          rows.push(...(data??[]) as BankRow[]);
          if((data?.length??0)<limit)return rows;
        }
        throw Error("practice_bank_too_large");
      },
    })) return new Response(JSON.stringify({ ok: true }));
    if (
      Deno.env.get("TELEGRAM_QUIZ_ENABLED") === "true" &&
      (await handleWeeklyQuiz(update, {
        tg,
        inlineCallbacks: Deno.env.get("TELEGRAM_QUIZ_INLINE_CALLBACKS") === "true",
        testerTelegramId: Deno.env.get("TELEGRAM_QUIZ_TESTER_ID"),
        testerBindCode: Deno.env.get("TELEGRAM_QUIZ_BIND_CODE"),
        testerBindUsername: Deno.env.get("TELEGRAM_QUIZ_BIND_USERNAME"),
        bindTester: async (player) => await supabase.rpc("telegram_quiz_bind_tester", { _player: player }),
        attemptLookup: {
          aliasFor: async (player, attempt) => {
            const { data, error } = await supabase
              .from("telegram_quiz_attempts")
              .select("alias")
              .eq("telegram_id", player)
              .eq("id", attempt)
              .maybeSingle();
            if (error) throw Error("quiz_attempt_lookup_failed");
            return typeof data?.alias === "string" ? data.alias : null;
          },
          byPrefix: async (player, prefix) => {
            if (!/^[a-f0-9]{4,12}$/.test(prefix)) return [];
            const { data, error } = await supabase
              .from("telegram_quiz_attempts")
              .select("id")
              .eq("telegram_id", player)
              .like("alias", "Player " + prefix + "%")
              .limit(2);
            if (error) throw Error("quiz_attempt_lookup_failed");
            return (data ?? []).map((entry: { id: string }) => entry.id);
          },
        },
        verifiedOwner: async (player) => {
          const { data, error } = await supabase
            .from("telegram_quiz_tester")
            .select("singleton")
            .eq("singleton", true)
            .eq("telegram_id", player)
            .maybeSingle();
          if (error) throw Error("quiz_owner_lookup_failed");
          return data?.singleton === true;
        },
        closePublicRound: async (slug) => {
          const { data, error } = await supabase
            .from("telegram_quiz_rounds")
            .update({ status: "closed" })
            .eq("slug", slug)
            .eq("test_only", false)
            .eq("status", "published")
            .lte("opens_at", new Date().toISOString())
            .gt("closes_at", new Date().toISOString())
            .select("slug")
            .maybeSingle();
          if (error) throw Error("quiz_round_close_failed");
          return data?.slug === slug;
        },
        captureIdentity: async (attempt, player, displayName, username) => {
          // Never store or log raw update data. The private RPC validates
          // attempt ownership and ignores test-only rounds.
          const { error } = await supabase.rpc("telegram_quiz_capture_identity", {
            _attempt: attempt, _player: player, _display_name: displayName, _username: username,
          });
          if (error) throw Error("quiz_identity_capture_failed");
        },
        step: async (args) => await supabase.rpc("telegram_quiz_step", args),
      }))
    )
      return new Response(JSON.stringify({ ok: true }));
    if (
      Deno.env.get("TELEGRAM_STUDY_ENABLED") === "true" &&
      (await handleBotStudy(update, {
        tg,
        step: async (args) => await supabase.rpc("telegram_study_step", args),
      }))
    )
      return new Response(JSON.stringify({ ok: true }));
    if (await handleCourseMenu(update, { tg, ...courseBotDb(supabase) }))
      return new Response(JSON.stringify({ ok: true }));
    if (
      await handleBank(update, {
        tg,
        rounds: async () => {
          if (Deno.env.get("TELEGRAM_QUIZ_ENABLED") !== "true") return [];
          const { data, error } = await supabase
            .from("telegram_quiz_rounds")
            .select("slug,title,opens_at,closes_at,has_english")
            .eq("test_only", false)
            .eq("status", "published")
            .gt("closes_at", new Date().toISOString())
            .order("opens_at", { ascending: true })
            .limit(10);
          if (error) throw Error("public_challenge_catalog_failed");
          return data ?? [];
        },
        list: async (subject) => {
          const { data, error } = await supabase
            .from("malazam")
            .select("id,name,topic")
            .eq("subject", subject)
            .eq("is_published", true)
            .eq("library_section", "malazam")
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .limit(50);
          if (error) throw Error("booklet_catalog_failed");
          return data ?? [];
        },
        archiveDownload: async (item) => {
          // The handler supplies a compile-time allow-listed record. Check that the
          // uploaded item is still in the private bot-only staging catalogue.
          const { data: row, error } = await supabase.from("malazam")
            .select("id,subject,file_path,topic,library_section,is_published")
            .eq("id", item.id).eq("subject", item.subject)
            .eq("topic", ARCHIVE_TOPIC).eq("library_section", "malazam")
            .eq("is_published", false).maybeSingle();
          if (error || !row || row.id !== item.id || row.subject !== item.subject ||
            typeof row.file_path !== "string" ||
            !new RegExp("^malazam/" + item.subject + "/[0-9a-f-]{36}\\.pdf$","i").test(row.file_path)) return null;
          const { data: signed, error: signError } = await supabase.storage
            .from("malazam-files").createSignedUrl(row.file_path, 7200);
          if (signError || !signed?.signedUrl) return null;
          const url=new URL(signed.signedUrl);
          if (url.protocol !== "https:" || url.username || url.password) return null;
          url.searchParams.set("download", "Tamayzak_" + item.track + "_" + item.subject + ".pdf");
          return url.toString();
        },
        listSummaries: async ({subject, query}) => {
          // Search only approved catalogue metadata. Never read or issue file URLs.
          const pageSize = query ? 200 : SUMMARY_LIMIT + 1;
          const maxRows = query ? 1000 : SUMMARY_LIMIT + 1;
          const rows: {id:string;name:string;subject:string;approved:boolean}[] = [];
          for (let offset=0;offset<maxRows;offset+=pageSize) {
            let request = supabase.from("summaries")
              .select("id,name,subject,approved").eq("approved", true);
            if (subject) request = request.eq("subject", subject);
            const { data, error } = await request
              .order("created_at", { ascending: false })
              .order("id", { ascending: true })
              .range(offset, Math.min(maxRows,offset+pageSize)-1);
            if (error) throw Error("summary_catalog_failed");
            rows.push(...(data ?? []));
            if ((data?.length ?? 0)<pageSize) break;
          }
          return rows;
        },
      })
    )
      return new Response(JSON.stringify({ ok: true }));
    const message = update?.message;
    const chatId = message?.chat?.id;
    const chatType = message?.chat?.type;
    const fromId = message?.from?.id;
    const username = message?.from?.username ?? null;
    const text: string = message?.text ?? "";

    if (!chatId || !fromId) return new Response(JSON.stringify({ ok: true }));
    // Group setup is read-only and responds only to an explicit command.
    const groupId = groupIdCommand(message, TAMAYZAK_BOT_USERNAME);
    if (groupId) {
      await tg("sendMessage", {
        chat_id: chatId,
        text: `معرّف هذا الكروب: ${groupId}\n\nانسخه إلى قسم «كروب التحدّيات» بلوحة أدمن تميّزك. هذا الأمر ما يغيّر إعدادات النشر.`,
      });
      return new Response(JSON.stringify({ ok: true }));
    }
    // Account binding still handles 1:1 chats only; other group messages are ignored.
    if (chatType !== "private") return new Response(JSON.stringify({ ok: true, ignored: "non_private_chat" }));

    const channelId = forwardedChannelId(message);
    if (channelId) {
      await tg("sendMessage", {
        chat_id: chatId,
        text: `معرّف القناة: ${channelId}\n\nنشر التحدّيات حالياً للكروبات. للكروب العام استخدم رابطه، وللخاص أرسل /groupid داخل الكروب للحصول على معرّفه. إعادة التوجيه هنا لا تغيّر إعدادات الموقع.`,
      });
      return new Response(JSON.stringify({ ok: true }));
    }

    // A new connection requires the actual code as a private message.
    // /start (with or without a payload) is informational only.
    const code = typeof text === "string" ? text.trim().toLowerCase() : "";
    if (code === "/stop" || code === "/offers") {
      const action =
        code === "/stop"
          ? supabase.from("code_market_dm_opt_out").upsert({ telegram_id: fromId })
          : supabase.from("code_market_dm_opt_out").delete().eq("telegram_id", fromId);
      const { error } = await action;
      await tg("sendMessage", {
        chat_id: chatId,
        text: error
          ? "تعذّر حفظ الإعداد. حاول مرة ثانية."
          : code === "/stop"
            ? "تم إيقاف إعلانات بيع الكودات بالخاص. لإعادتها أرسل /offers."
            : "تم السماح بإعلانات بيع الكودات بالخاص.",
      });
      return new Response(JSON.stringify({ ok: true }));
    }
    if (!/^[a-f0-9]{48}$/.test(code)) {
      await tg("sendMessage", {
        chat_id: chatId,
        text: WELCOME_TEXT,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: BANK_MENU,
      });
      return new Response(JSON.stringify({ ok: true }));
    }
    const { data: redeemed, error: redeemError } = await supabase.rpc("redeem_telegram_connection_code", {
      _code: code,
      _telegram_id: fromId,
      _username: username,
    });
    if (redeemError || redeemed !== true) {
      await tg("sendMessage", {
        chat_id: chatId,
        text: redeemError ? "تعذّر الربط حالياً. حاول مرة ثانية أو تواصل مع الدعم @ias404." : EXPIRED_TEXT,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: WELCOME_KEYBOARD,
      });
      return new Response(JSON.stringify({ ok: true, linked: false }));
    }

    await tg("sendMessage", {
      chat_id: chatId,
      text: "✅ <b>تم الربط بنجاح!</b>\n\nارجع الآن إلى الموقع وأكمل تسجيل الدخول لتصلك تذكيرات الامتحانات والمهام.",
      parse_mode: "HTML",
      disable_web_page_preview: true,
      reply_markup: WELCOME_KEYBOARD,
    });

    return new Response(JSON.stringify({ ok: true }));
  } catch (_e) {
    // Always 200 so Telegram stops re-delivering the same update in a loop.
    return new Response(JSON.stringify({ ok: true, handled: false }));
  }
});
