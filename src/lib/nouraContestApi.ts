import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { AppLanguage } from "@/components/LanguageGate";

export const NOURA_CONTEST_TITLE = {
  ar: "مسابقة نورا الدايني",
  en: "Noura Al-Daini’s competition",
};

export const NOURA_CURRICULUM = {
  ar: { ar: "العربي", en: "الإنكليزي" },
  en: { ar: "Arabic", en: "English" },
};

export const NOURA_PARTICIPANTS_PAGE_SIZE = 50;
export const normalizeNouraTelegramUsername = (value: string) => value.trim().replace(/^@/, "").toLowerCase();
export const isValidNouraTelegramUsername = (value: string) => /^[A-Za-z0-9_]{4,32}$/.test(value.trim().replace(/^@/, ""));

const curriculum = z.enum(["ar", "en"]);
const timestamp = z.string().refine(value => Number.isFinite(Date.parse(value)));
const count = z.coerce.number().int().nonnegative();
const questionTimeLimit = z.number().int().positive().nullish();
const base = z.object({ server_now: timestamp, total_questions: z.number().int().positive(), closes_at: timestamp.optional() });
const registered = base.extend({ attempt_id: z.string().min(1), curriculum });
const stateSchema = z.discriminatedUnion("status", [
  base.extend({
    status: z.literal("registration"), display_name: z.string().nullable(),
    telegram_username: z.string().nullable(), duration_seconds: z.number().int().positive(), seconds_per_question: questionTimeLimit,
  }),
  base.extend({ status: z.literal("closed"), closes_at: timestamp }),
  registered.extend({
    status: z.literal("active"), deadline_at: timestamp, question_index: count, seconds_per_question: questionTimeLimit,
    question: z.object({ prompt: z.string().min(1), choices: z.array(z.string()).length(4) }),
  }),
  registered.extend({ status: z.literal("completed"), score: count, elapsed_ms: count, timed_out: z.boolean() }),
]);

const rankSchema = z.object({
  place: count, display_name: z.string(), curriculum, score: count, elapsed_ms: count, is_me: z.boolean(),
});
const participantsSchema = z.object({
  total: count,
  participants: z.array(z.object({
    id: z.string(), participant_name: z.string(), telegram_username: z.string().regex(/^[a-z0-9_]{4,32}$/),
    curriculum, started_at: timestamp, score: count, status: z.enum(["active", "completed", "timed_out"]),
  })),
});

export type NouraContestState = z.infer<typeof stateSchema>;
export type NouraContestReply = { state: NouraContestState; clockOffset: number };
export type NouraContestRegistration = { name: string; telegram: string; curriculum: AppLanguage };

type NouraRpc = (
  name: "get_noura_contest_state" | "start_noura_contest" | "answer_noura_contest"
    | "get_noura_contest_leaderboard" | "admin_noura_contest_participants",
  args?: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
const rpc: NouraRpc = (name, args) => (supabase.rpc as unknown as NouraRpc).call(supabase, name, args);

async function requestState(name: "get_noura_contest_state" | "start_noura_contest" | "answer_noura_contest", args?: Record<string, unknown>): Promise<NouraContestReply> {
  const sentAt = Date.now();
  const { data, error } = await rpc(name, args);
  if (error) throw new Error(error.message);
  const state = stateSchema.parse(data);
  return { state, clockOffset: Date.parse(state.server_now) - (sentAt + Date.now()) / 2 };
}

export const getNouraContestState = () => requestState("get_noura_contest_state");

export const startNouraContest = ({ name, telegram, curriculum }: NouraContestRegistration) =>
  requestState("start_noura_contest", {
    _participant_name: name.trim(), _telegram_username: normalizeNouraTelegramUsername(telegram), _curriculum: curriculum,
  });

export const submitNouraContestAnswer = (attemptId: string, index: number, choice: number) =>
  requestState("answer_noura_contest", { _attempt_id: attemptId, _question_index: index, _choice: choice });

export async function getNouraContestRankings() {
  const { data, error } = await rpc("get_noura_contest_leaderboard");
  if (error) throw new Error(error.message);
  return z.array(rankSchema).parse(data);
}

export async function getNouraContestParticipants(search: string, page: number) {
  const { data, error } = await rpc("admin_noura_contest_participants", {
    _search: search, _offset: page * NOURA_PARTICIPANTS_PAGE_SIZE,
  });
  if (error) throw new Error(error.message);
  return participantsSchema.parse(data);
}
