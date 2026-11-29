import { protect } from "../_shared/guard.ts";
import { findStudentPremiumPlan } from "../_shared/student-premium-plans.ts";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

async function getCallerUserId(authHeader: string | null): Promise<string | null> {
  if (!authHeader) return null;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON, Authorization: authHeader },
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.id ?? null;
}

async function isAdmin(userId: string): Promise<boolean> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/user_roles?user_id=eq.${userId}&role=eq.admin&select=role`,
    { headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` } },
  );
  if (!res.ok) return false;
  const arr = await res.json().catch(() => []);
  return Array.isArray(arr) && arr.length > 0;
}

async function getAuthUser(userId: string) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
    headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
  });
  if (!r.ok) return null;
  return await r.json().catch(() => null);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const guard = await protect(req, "admin-manage-users", { max: 10, windowSeconds: 60, maxBytes: 25 * 1024 * 1024 });
  if (!guard.ok) return new Response(JSON.stringify({ error: guard.error }), { status: guard.status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  try {
    const callerId = await getCallerUserId(req.headers.get("Authorization"));
    if (!callerId) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!(await isAdmin(callerId))) {
      return new Response(JSON.stringify({ error: "forbidden" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    if (action === "topic_practice") {
      const targetId = String(body?.user_id || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId)) {
        return new Response(JSON.stringify({ error: "invalid_user_id" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const url = `${SUPABASE_URL}/rest/v1/topic_practice_attempts?user_id=eq.${targetId}&select=subject,chapter,category_key,source,question_key,question_text,correct,created_at&order=created_at.desc&limit=1000`;
      let result = await fetch(url, {
        headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
      });
      if (!result.ok) {
        const legacyUrl = url.replace("question_key,question_text,correct", "question_key,correct");
        result = await fetch(legacyUrl, {
          headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
        });
      }
      if (!result.ok) {
        return new Response(JSON.stringify({ error: "failed_to_load_topic_practice" }), {
          status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ attempts: await result.json() }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "search") {
      const q = String(body?.q || "").trim();
      if (!q) {
        return new Response(JSON.stringify({ users: [] }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const H = { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` };
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q);
      const found = new Map<string, string>();
      if (isUuid) {
        const r0 = await fetch(`${SUPABASE_URL}/rest/v1/profiles?user_id=eq.${q}&select=user_id,display_name`, { headers: H });
        const rows: any[] = await r0.json().catch(() => []);
        if (rows.length) rows.forEach((p) => found.set(p.user_id, p.display_name));
        else { const u = await getAuthUser(q); if (u?.id) found.set(u.id, ""); }
      } else {
        const ex = await fetch(`${SUPABASE_URL}/rest/v1/profiles?display_name=ilike.${encodeURIComponent(q)}&select=user_id,display_name&limit=50`, { headers: H });
        ((await ex.json().catch(() => [])) as any[]).forEach((p) => found.set(p.user_id, p.display_name));
        const em = await fetch(`${SUPABASE_URL}/rest/v1/rpc/admin_analytics_search_users`, {
          method: "POST",
          headers: { apikey: ANON, Authorization: req.headers.get("Authorization")!, "Content-Type": "application/json" },
          body: JSON.stringify({ _q: q }),
        });
        const emRows: any = await em.json().catch(() => []);
        if (Array.isArray(emRows)) emRows
          .filter((u: any) => (u.email ?? "").toLowerCase().includes(q.toLowerCase()))
          .forEach((u: any) => { if (!found.has(u.user_id)) found.set(u.user_id, u.display_name ?? ""); });
        const pr = await fetch(`${SUPABASE_URL}/rest/v1/profiles?display_name=ilike.%25${encodeURIComponent(q)}%25&select=user_id,display_name&limit=50`, { headers: H });
        ((await pr.json().catch(() => [])) as any[]).forEach((p) => { if (!found.has(p.user_id)) found.set(p.user_id, p.display_name); });
      }
      const profiles = [...found.entries()].slice(0, 50).map(([user_id, display_name]) => ({ user_id, display_name }));

      // Enrich with email + banned status
      const users = await Promise.all(
        (profiles ?? []).map(async (p) => {
          const u = await getAuthUser(p.user_id);
          const banned_until = u?.banned_until ?? null;
          const isBanned = !!banned_until && new Date(banned_until).getTime() > Date.now();
          // Ignore expired rows before selecting the longest live entitlement.
          const nowIso = encodeURIComponent(new Date().toISOString());
          const subRes = await fetch(
            `${SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${p.user_id}&environment=eq.live&status=in.(active,trialing,past_due)&or=(current_period_end.is.null,current_period_end.gt.${nowIso})&select=id,current_period_end&order=current_period_end.desc.nullsfirst&limit=1`,
            { headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` } },
          );
          const subs: any[] = await subRes.json().catch(() => []);
          const activeSub = (subs ?? []).find((s) => !s.current_period_end || new Date(s.current_period_end).getTime() > Date.now());
          const progressRes = await fetch(
            `${SUPABASE_URL}/rest/v1/user_progress?user_id=eq.${p.user_id}&select=current_streak&limit=1`,
            { headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` } },
          );
          const progressRows: { current_streak?: number }[] = await progressRes.json().catch(() => []);
          return {
            user_id: p.user_id,
            display_name: p.display_name,
            email: u?.email ?? null,
            banned: isBanned,
            banned_until,
            is_premium: !!activeSub,
            premium_expires_at: activeSub?.current_period_end ?? null,
            current_streak: Math.min(60, Math.max(0, Number(progressRows?.[0]?.current_streak ?? 0))),
          };
        }),
      );
      return new Response(JSON.stringify({ users }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "set_streak") {
      const targetId = String(body?.user_id || "");
      const requestedDays = Number(body?.days);
      if (!targetId) {
        return new Response(JSON.stringify({ error: "missing user_id" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!Number.isInteger(requestedDays) || requestedDays < 0 || requestedDays > 60) {
        return new Response(JSON.stringify({ error: "streak_must_be_between_0_and_60" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const currentRes = await fetch(
        `${SUPABASE_URL}/rest/v1/user_progress?user_id=eq.${targetId}&select=current_streak,longest_streak&limit=1`,
        { headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` } },
      );
      const currentRows: { current_streak?: number; longest_streak?: number }[] = await currentRes.json().catch(() => []);
      const current = Math.min(60, Math.max(0, Number(currentRows?.[0]?.current_streak ?? 0)));
      const longest = Math.min(60, Math.max(0, Number(currentRows?.[0]?.longest_streak ?? 0)));
      if (requestedDays < current) {
        return new Response(JSON.stringify({ error: "streak_can_only_be_increased", current_streak: current }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const baghdadToday = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const saveRes = await fetch(`${SUPABASE_URL}/rest/v1/user_progress?on_conflict=user_id`, {
        method: "POST",
        headers: {
          apikey: SERVICE_ROLE,
          Authorization: `Bearer ${SERVICE_ROLE}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify({
          user_id: targetId,
          current_streak: requestedDays,
          longest_streak: Math.max(longest, requestedDays),
          last_active_date: baghdadToday,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!saveRes.ok) {
        const detail = await saveRes.text();
        return new Response(JSON.stringify({ error: detail || "failed_to_update_streak" }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, current_streak: requestedDays, longest_streak: Math.max(longest, requestedDays) }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "ban" || action === "unban") {
      const targetId = String(body?.user_id || "");
      if (!targetId) {
        return new Response(JSON.stringify({ error: "missing user_id" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (targetId === callerId) {
        return new Response(JSON.stringify({ error: "cannot_ban_self" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // Block banning other admins
      if (await isAdmin(targetId)) {
        return new Response(JSON.stringify({ error: "cannot_ban_admin" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const ban_duration = action === "ban" ? "876000h" : "none";
      const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${targetId}`, {
        method: "PUT",
        headers: {
          apikey: SERVICE_ROLE,
          Authorization: `Bearer ${SERVICE_ROLE}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ban_duration }),
      });
      if (!r.ok) {
        const txt = await r.text();
        return new Response(JSON.stringify({ error: txt }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "list_sessions") {
      const targetId = String(body?.user_id || "");
      if (!targetId) {
        return new Response(JSON.stringify({ error: "missing user_id" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const url = `${SUPABASE_URL}/rest/v1/study_sessions?user_id=eq.${targetId}&select=id,subject,mission,duration_seconds,points,mission_completed,created_at&order=created_at.desc&limit=200`;
      const r = await fetch(url, {
        headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
      });
      const sessions = await r.json().catch(() => []);
      return new Response(JSON.stringify({ sessions }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "delete_session") {
      const sessionId = String(body?.session_id || "");
      if (!sessionId) {
        return new Response(JSON.stringify({ error: "missing session_id" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // Delete awarded points first (source=session, ref_id=session uuid)
      await fetch(
        `${SUPABASE_URL}/rest/v1/user_points?source=eq.session&ref_id=eq.${sessionId}`,
        { method: "DELETE", headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` } },
      );
      const r = await fetch(`${SUPABASE_URL}/rest/v1/study_sessions?id=eq.${sessionId}`, {
        method: "DELETE",
        headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` },
      });
      if (!r.ok) {
        const txt = await r.text();
        return new Response(JSON.stringify({ error: txt }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "activate_paid_premium") {
      const targetId = body?.user_id;
      const plan = findStudentPremiumPlan(body?.plan);
      const reference = typeof body?.payment_reference === "string" ? body.payment_reference.trim() : "";
      const H = { ...corsHeaders, "Content-Type": "application/json" };
      if (typeof targetId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId)) {
        return new Response(JSON.stringify({ error: "invalid_user_id" }), { status: 400, headers: H });
      }
      if (!plan || body?.amount_iqd !== plan.amountIqd) {
        return new Response(JSON.stringify({ error: "incorrect_plan_amount" }), { status: 400, headers: H });
      }
      if (!/^[A-Za-z0-9:_./-]{6,120}$/.test(reference)) {
        return new Response(JSON.stringify({ error: "invalid_payment_reference" }), { status: 400, headers: H });
      }
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/activate_student_premium_plan`, {
        method: "POST",
        headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          _user_id: targetId, _plan: plan.id, _amount_iqd: plan.amountIqd, _payment_reference: reference,
        }),
      });
      const result = await r.json().catch(() => null);
      if (!r.ok || typeof result?.ok !== "boolean") {
        return new Response(JSON.stringify({ error: "premium_activation_unavailable" }), { status: 502, headers: H });
      }
      return new Response(JSON.stringify(result), { headers: H });
    }

    if (action === "grant_premium") {
      const targetId = String(body?.user_id || "");
      if (!targetId) {
        return new Response(JSON.stringify({ error: "missing user_id" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // Default: 1 year from now unless caller passed months (1-120)
      const months = Math.min(120, Math.max(1, Number(body?.months || 12)));
      const endsAt = new Date();
      endsAt.setMonth(endsAt.getMonth() + months);
      const manualId = `manual_${targetId}_${Date.now()}`;
      const payload = {
        user_id: targetId,
        paddle_subscription_id: manualId,
        paddle_customer_id: `manual_customer_${targetId}`,
        product_id: "manual_premium",
        price_id: "manual_premium_monthly",
        status: "active",
        current_period_start: new Date().toISOString(),
        current_period_end: endsAt.toISOString(),
        cancel_at_period_end: false,
        environment: "live",
      };
      const r = await fetch(`${SUPABASE_URL}/rest/v1/subscriptions`, {
        method: "POST",
        headers: {
          apikey: SERVICE_ROLE,
          Authorization: `Bearer ${SERVICE_ROLE}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify(payload),
      });
      if (!r.ok) {
        const txt = await r.text();
        return new Response(JSON.stringify({ error: txt }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, expires_at: endsAt.toISOString() }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "revoke_premium") {
      const targetId = String(body?.user_id || "");
      if (!targetId) {
        return new Response(JSON.stringify({ error: "missing user_id" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const r = await fetch(
        `${SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${targetId}&status=in.(active,trialing,past_due)`,
        {
          method: "PATCH",
          headers: {
            apikey: SERVICE_ROLE,
            Authorization: `Bearer ${SERVICE_ROLE}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          },
          body: JSON.stringify({ status: "canceled", cancel_at_period_end: true, current_period_end: new Date().toISOString() }),
        },
      );
      if (!r.ok) {
        const txt = await r.text();
        return new Response(JSON.stringify({ error: txt }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "set_password") {
      const targetId = String(body?.user_id || "");
      const newPassword = String(body?.password || "");
      if (!targetId) {
        return new Response(JSON.stringify({ error: "missing user_id" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (newPassword.length < 8 || newPassword.length > 72) {
        return new Response(JSON.stringify({ error: "password_must_be_8_to_72_chars" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (await isAdmin(targetId)) {
        return new Response(JSON.stringify({ error: "cannot_change_admin_password" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const r = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${targetId}`, {
        method: "PUT",
        headers: {
          apikey: SERVICE_ROLE,
          Authorization: `Bearer ${SERVICE_ROLE}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password: newPassword }),
      });
      if (!r.ok) {
        const txt = await r.text();
        return new Response(JSON.stringify({ error: txt || "failed_to_set_password" }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "send_password_reset") {
      const targetId = String(body?.user_id || "");
      const redirectTo = String(body?.redirect_to || "");
      if (!targetId) {
        return new Response(JSON.stringify({ error: "missing user_id" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const u = await getAuthUser(targetId);
      const email = u?.email;
      if (!email) {
        return new Response(JSON.stringify({ error: "user_has_no_email" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // Ask Auth to send a password recovery email using the standard template.
      const r = await fetch(`${SUPABASE_URL}/auth/v1/recover`, {
        method: "POST",
        headers: {
          apikey: ANON,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          redirectTo ? { email, options: { redirectTo } } : { email },
        ),
      });
      if (!r.ok) {
        const txt = await r.text();
        return new Response(JSON.stringify({ error: txt || "failed_to_send" }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, email }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "unknown_action" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
