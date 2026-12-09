import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

export class MutamayizQuotaError extends Error {
  constructor() { super("free_credit_limit"); }
}

export const MUTAMAYIZ_FREE_DAILY_MESSAGES = 5;

const rate = (name: string, fallback: number) => {
  const value = Number(Deno.env.get(name));
  return Number.isFinite(value) && value > 0 ? value : fallback;
};
// Rates in Lovable credits per million tokens. These are configurable estimates,
// not verified invoice data. UTF-8 byte count conservatively reserves input.
const INPUT = rate("MUTAMAYIZ_INPUT_CREDITS_PER_MILLION", 10);
const OUTPUT = rate("MUTAMAYIZ_OUTPUT_CREDITS_PER_MILLION", 60);
const micros = (input: number, output: number) => Math.max(1, Math.ceil(input * INPUT + output * OUTPUT));

export async function mutamayizBudget(userId: string, authorization: string) {
  const url = Deno.env.get("SUPABASE_URL")!;
  const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authorization } } });
  const { data: premium, error: entitlementError } = await caller.rpc("can_use_premium_tools");
  if (entitlementError || typeof premium !== "boolean") throw new Error("premium_entitlement_unavailable");
  if (premium) return null;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // Claim once per incoming message, never once per model continuation.
  const { data: claimed, error: claimError } = await admin.rpc("claim_mutamayiz_message", { p_user: userId });
  if (claimError) throw new Error("message_budget_unavailable");
  if (claimed !== true) throw new MutamayizQuotaError();
  return {
    async reserve(payload: unknown, maxTokens: number): Promise<string> {
      const amount = micros(new TextEncoder().encode(JSON.stringify(payload)).length + 128, maxTokens);
      const { data, error } = await admin.rpc("reserve_mutamayiz_credits", { p_user: userId, p_micros: amount });
      if (error) throw new Error("credit_budget_unavailable");
      if (typeof data !== "string") throw new MutamayizQuotaError();
      return data;
    },
    async settle(id: string, usage: unknown) {
      if (!usage || typeof usage !== "object") return;
      const u = usage as Record<string, unknown>;
      const input = u.prompt_tokens, output = u.completion_tokens;
      if (typeof input !== "number" || typeof output !== "number" || !Number.isSafeInteger(input) || !Number.isSafeInteger(output) || input < 0 || output < 0 || input + output === 0) return;
      const { error } = await admin.rpc("settle_mutamayiz_credits", { p_id: id, p_actual: micros(input, output) });
      if (error) console.error("Mutamayiz quota settlement failed", error.code);
    },
  };
}
export type MutamayizBudget = Awaited<ReturnType<typeof mutamayizBudget>>;
