import { protect } from "../_shared/guard.ts";
import { requireUser } from "../_shared/auth.ts";
import { claimFeature } from "../_shared/entitlement.ts";
import { gradeSurah, resolveSurahReference } from "../_shared/surah-grader.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const guard = await protect(req, "verify-surah", { max: 8, windowSeconds: 60 });
  if (!guard.ok) return json({ error: guard.error }, guard.status);
  const auth = await requireUser(req);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  try {
    const body = await req.json();
    const { surah, language, surahName, referenceText } = body ?? {};
    if (typeof surah !== "string" || !surah.trim() || surah.length > 12000)
      return json({ error: "Valid surah text required (max 12000 characters)" }, 400);
    if (typeof referenceText !== "string" || !referenceText.trim() || referenceText.length > 12000)
      return json({ error: "Valid referenceText required" }, 400);
    const reference = resolveSurahReference(referenceText, surahName);
    if (!reference) return json({ error: "Unrecognized curriculum passage" }, 400);

    // Preserve existing authenticated feature access and rate limits; the
    // deterministic correction makes no AI requests and consumes no AI credits.
    const ent = await claimFeature(req, "surah-verify");
    if (!ent.ok) return json({
      error: ent.error, upgrade: ent.status === 403 || ent.status === 429
    }, ent.status);
    try {
      return json({ result: gradeSurah(surah, reference, language) });
    } catch (e) {
      if (e instanceof Error && e.message === "invalid passage length")
        return json({ error: "Answer is too long" }, 400);
      throw e;
    }
  } catch (e) {
    if (e instanceof SyntaxError) return json({ error: "Invalid JSON" }, 400);
    console.error("verify-surah failed", e instanceof Error ? e.message : "Unknown error");
    return json({ error: "Could not check the passage" }, 500);
  }
});
