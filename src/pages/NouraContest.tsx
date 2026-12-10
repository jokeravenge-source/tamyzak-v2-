import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Clock3, Dna, Loader2, Trophy } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { Button } from "@/components/ui/button";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatNadawiDuration } from "@/lib/ahmedNadawiContestApi";
import {
  NOURA_CONTEST_TITLE, NOURA_CURRICULUM, getNouraContestRankings, getNouraContestState,
  isValidNouraTelegramUsername, normalizeNouraTelegramUsername, startNouraContest, submitNouraContestAnswer,
  type NouraContestRegistration, type NouraContestState,
} from "@/lib/nouraContestApi";
import "@/components/home/homeCards.css";

const copy = {
  ar: {
    back: "الرئيسية", subject: "أحياء", play: "المسابقة", ranking: "الترتيب الموحّد",
    chapter: "الأحياء · الفصل الثاني · الأنسجة", closingTime: "موعد الإغلاق", baghdad: "بتوقيت بغداد", closed: "انتهت المسابقة",
    name: "اسمك", telegram: "معرّف تيليغرام", telegramHelp: "معرّفك يظهر لإدارة المسابقة فقط.",
    invalidTelegram: "اكتب معرّف تيليغرام صحيح مثل @student_01.", curriculum: "اختار المنهج",
    attempts: "محاولة واحدة لكل حساب. المؤقّت يستمر إذا غادرت أو حدّثت الصفحة.",
    questionLimit: (seconds: number) => `${seconds} ثانية لكل سؤال`, totalTime: (minutes: number) => `${minutes} دقايق`,
    autoAdvance: "إذا خلص وقت السؤال، ينتقل تلقائياً للسؤال التالي.", advancing: "جارٍ الانتقال للسؤال التالي…",
    start: "سجّل وابدأ المسابقة", saving: "جارٍ الحفظ…", loading: "جارٍ التحميل…",
    failed: "تعذّر الاتصال بالمسابقة. جرّب مرة ثانية.", retry: "إعادة المحاولة", signIn: "سجّل دخولك حتى تشارك.",
    question: "السؤال", remaining: "الوقت المتبقي", questionTime: "وقت السؤال", submit: "ثبّت الإجابة", finish: "أنهِ المسابقة",
    result: "انحفظت نتيجتك", expired: "انتهى الوقت وانحفظت إجاباتك", showRank: "شوف ترتيبك",
    rankHint: "العربي والإنكليزي بنفس الترتيب. النقاط الأعلى أولاً، وعند التعادل يتقدّم الأسرع.",
    student: "الطالب", score: "النقاط", time: "الوقت", you: "أنت", empty: "بعد ماكو نتائج مكتملة.",
    top: "أفضل ٥٠ مركز، ويظهر مركزك حتى إذا كنت خارجهم.",
  },
  en: {
    back: "Home", subject: "Biology", play: "Competition", ranking: "Combined standings",
    chapter: "Biology · Chapter 2 · Tissues", closingTime: "Closes", baghdad: "Baghdad time", closed: "Competition closed",
    name: "Your name", telegram: "Telegram username", telegramHelp: "Only competition administrators can see your handle.",
    invalidTelegram: "Enter a valid Telegram username such as @student_01.", curriculum: "Choose your curriculum",
    attempts: "One attempt per account. The timer keeps running if you leave or refresh.",
    questionLimit: (seconds: number) => `${seconds} seconds per question`, totalTime: (minutes: number) => `${minutes} minutes`,
    autoAdvance: "When time runs out, the next question opens automatically.", advancing: "Opening the next question…",
    start: "Register and start", saving: "Saving…", loading: "Loading…",
    failed: "Couldn’t reach the competition. Try again.", retry: "Try again", signIn: "Sign in to enter.",
    question: "Question", remaining: "Time remaining", questionTime: "Question time", submit: "Submit answer", finish: "Finish competition",
    result: "Your result is saved", expired: "Time’s up. Your answers are saved.", showRank: "See your rank",
    rankHint: "Arabic and English share one leaderboard. Higher scores rank first, with faster time breaking ties.",
    student: "Student", score: "Score", time: "Time", you: "You", empty: "No completed results yet.",
    top: "Top 50 places, plus your own place if it falls outside them.",
  },
} as const;

const closeTimeOptions = { dateStyle: "medium", timeStyle: "short", hour12: true, timeZone: "Asia/Baghdad" } as const;
const closeTimeFormat = {
  ar: new Intl.DateTimeFormat("ar-IQ", closeTimeOptions),
  en: new Intl.DateTimeFormat("en-US", closeTimeOptions),
};

type Registration = Extract<NouraContestState, { status: "registration" }>;
type Active = Extract<NouraContestState, { status: "active" }>;
type ContestAction = { type: "start"; registration: NouraContestRegistration }
  | { type: "answer"; attempt: Active; choice: number };

function Loading({ label }: { label: string }) {
  return <p role="status" className="flex items-center justify-center gap-2 p-5 text-sm text-muted-foreground">
    <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />{label}
  </p>;
}

function RegistrationForm({ language, state, busy, onStart }: {
  language: AppLanguage; state: Registration; busy: boolean; onStart: (registration: NouraContestRegistration) => void;
}) {
  const t = copy[language];
  const [name, setName] = useState(state.display_name?.trim().slice(0, 80) ?? "");
  const [handle, setHandle] = useState(state.telegram_username && isValidNouraTelegramUsername(state.telegram_username)
    ? `@${normalizeNouraTelegramUsername(state.telegram_username)}` : "");
  const [curriculum, setCurriculum] = useState<AppLanguage | null>(null);
  const [invalidHandle, setInvalidHandle] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !name.trim() || !curriculum) return;
    if (!isValidNouraTelegramUsername(handle)) {
      setInvalidHandle(true);
      return;
    }
    onStart({ name, telegram: handle, curriculum });
  };

  const questionCount = language === "ar" ? `${state.total_questions} سؤال اختيار من متعدد` : `${state.total_questions} multiple-choice questions`;
  const timeLimit = state.seconds_per_question ? t.questionLimit(state.seconds_per_question) : t.totalTime(state.duration_seconds / 60);

  return <form onSubmit={submit} className="space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
    <p className="font-bold">{questionCount} · {timeLimit}</p>
    <fieldset disabled={busy} className="space-y-4">
      <label className="block space-y-1.5 text-sm font-semibold">
        <span>{t.name}</span><Input required maxLength={80} value={name} onChange={event => setName(event.target.value)} dir="auto" className="min-h-11 rounded-xl" />
      </label>
      <div className="space-y-1.5">
        <label htmlFor="noura-telegram" className="block text-sm font-semibold">{t.telegram}</label>
        <Input
          id="noura-telegram"
          required dir="ltr" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={33}
          aria-invalid={invalidHandle} aria-describedby={invalidHandle ? "noura-handle-help noura-handle-error" : "noura-handle-help"}
          placeholder="@student_01" value={handle} className="min-h-11 rounded-xl"
          onChange={event => { setHandle(event.target.value); setInvalidHandle(false); }}
        />
        <p id="noura-handle-help" className="text-xs text-muted-foreground">{t.telegramHelp}</p>
      </div>
      {invalidHandle && <p id="noura-handle-error" role="alert" className="text-sm font-medium text-destructive">{t.invalidTelegram}</p>}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t.curriculum}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["ar", "en"] as const).map(value => <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary/10">
            <input type="radio" name="noura-curriculum" required checked={curriculum === value} onChange={() => setCurriculum(value)} className="size-4 accent-primary" />
            {NOURA_CURRICULUM[language][value]}
          </label>)}
        </div>
      </fieldset>
    </fieldset>
    <p className="text-sm leading-relaxed text-muted-foreground">{t.attempts}{state.seconds_per_question && ` ${t.autoAdvance}`}</p>
    <Button type="submit" disabled={busy} className="min-h-11 w-full rounded-xl font-bold">
      {busy ? t.saving : t.start}
    </Button>
  </form>;
}

function ContestQuestion({ language, state, disabled, busy, onAnswer }: {
  language: AppLanguage; state: Active; disabled: boolean; busy: boolean; onAnswer: (choice: number) => void;
}) {
  const t = copy[language];
  const [choice, setChoice] = useState<number | null>(null);
  return <section className="space-y-4 rounded-3xl border border-border bg-card p-4 sm:p-6">
    <p className="text-sm font-semibold text-muted-foreground">
      {t.question} <bdi>{state.question_index + 1}/{state.total_questions}</bdi> · {NOURA_CURRICULUM[language][state.curriculum]}
    </p>
    <div dir={state.curriculum === "ar" ? "rtl" : "ltr"} className="space-y-4">
      <h2 className="break-words text-lg font-black leading-relaxed">{state.question.prompt}</h2>
      <div className="grid gap-2">
        {state.question.choices.map((label, index) => <button
          key={index} type="button" aria-pressed={choice === index} disabled={disabled} onClick={() => setChoice(index)}
          className="min-h-11 break-words rounded-xl border border-border px-3 py-2.5 text-start text-sm font-semibold leading-relaxed hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary aria-pressed:border-primary aria-pressed:bg-primary/10 disabled:opacity-60"
        >{label}</button>)}
      </div>
    </div>
    <Button type="button" disabled={disabled || choice === null} onClick={() => { if (choice !== null) onAnswer(choice); }} className="min-h-11 w-full rounded-xl font-bold">
      {busy ? t.saving : state.question_index + 1 === state.total_questions ? t.finish : t.submit}
    </Button>
  </section>;
}

function Standings({ language, userId, totalQuestions }: { language: AppLanguage; userId: string; totalQuestions: number }) {
  const t = copy[language];
  const ranks = useQuery({
    queryKey: ["noura-contest-leaderboard", userId], queryFn: getNouraContestRankings, refetchInterval: 15000, retry: false,
  });
  return <section className="space-y-3 rounded-3xl border border-border bg-card p-4 sm:p-6">
    <h2 className="text-lg font-black">{t.ranking}</h2>
    <p className="text-sm leading-relaxed text-muted-foreground">{t.rankHint}</p>
    {ranks.isPending ? <Loading label={t.loading} /> : ranks.isError ? (
      <div role="alert" className="space-y-2 text-sm text-destructive">
        <p>{t.failed}</p><Button variant="outline" type="button" onClick={() => void ranks.refetch()}>{t.retry}</Button>
      </div>
    ) : ranks.data.length === 0 ? <p role="status" className="text-sm text-muted-foreground">{t.empty}</p> : (
      <div className="overflow-x-auto">
        <table className="w-full text-start text-sm">
          <caption className="pb-2 text-start text-xs text-muted-foreground">{t.top}</caption>
          <thead className="border-b border-border">
            <tr><th scope="col" className="p-2 text-start">#</th><th scope="col" className="p-2 text-start">{t.student}</th><th scope="col" className="p-2 text-start">{t.score}</th><th scope="col" className="p-2 text-start">{t.time}</th></tr>
          </thead>
          <tbody>
            {ranks.data.map((row, index) => <tr key={index} className={row.is_me ? "border-b border-border bg-primary/10" : "border-b border-border"}>
              <td className="p-2 font-bold">{row.place}</td>
              <td className="p-2">
                <bdi className="font-semibold [overflow-wrap:anywhere]">{row.display_name}</bdi>
                {row.is_me && <span className="ms-1 text-xs font-bold text-primary">({t.you})</span>}
                <p className="text-xs text-muted-foreground">{NOURA_CURRICULUM[language][row.curriculum]}</p>
              </td>
              <td className="whitespace-nowrap p-2"><bdi>{row.score}/{totalQuestions}</bdi></td>
              <td className="whitespace-nowrap p-2 font-mono text-xs"><bdi>{formatNadawiDuration(row.elapsed_ms, true)}</bdi></td>
            </tr>)}
          </tbody>
        </table>
      </div>
    )}
  </section>;
}

export default function NouraContest({ language, userId, onBack }: { language: AppLanguage; userId: string | null; onBack: () => void }) {
  const t = copy[language];
  const queryClient = useQueryClient();
  const queryKey = ["noura-contest-state", userId] as const;
  const [tab, setTab] = useState("play");
  const [now, setNow] = useState(Date.now);
  const { data, dataUpdatedAt, isPending, isError, refetch } = useQuery({
    queryKey, queryFn: getNouraContestState, enabled: !!userId, retry: false,
  });
  const state = data?.state;
  const offset = data?.clockOffset ?? 0;
  const deadline = state?.status === "active" ? Date.parse(state.deadline_at) : null;
  const closesAt = state?.closes_at ? Date.parse(state.closes_at) : null;
  const refreshAt = state?.status === "registration" ? closesAt : deadline;
  const serverNow = state ? Math.max(now + offset, Date.parse(state.server_now)) : now;
  const remaining = deadline === null ? 0 : Math.max(0, Math.ceil((deadline - serverNow) / 1000));

  const action = useMutation({
    mutationFn: (command: ContestAction) => command.type === "start" ? startNouraContest(command.registration)
      : submitNouraContestAnswer(command.attempt.attempt_id, command.attempt.question_index, command.choice),
    onMutate: async () => { await queryClient.cancelQueries({ queryKey }); },
    onSuccess: async reply => {
      await queryClient.cancelQueries({ queryKey });
      setNow(Date.now());
      queryClient.setQueryData(queryKey, reply);
      if (reply.state.status === "completed") void queryClient.invalidateQueries({ queryKey: ["noura-contest-leaderboard", userId] });
    },
  });

  useEffect(() => {
    if (refreshAt === null) return;
    setNow(Date.now());
    const timer = deadline === null ? undefined : window.setInterval(() => setNow(Date.now()), 250);
    const expiry = window.setTimeout(() => void refetch(), Math.max(0, refreshAt - offset - Date.now()) + 350);
    return () => { window.clearInterval(timer); window.clearTimeout(expiry); };
  }, [dataUpdatedAt, deadline, offset, refetch, refreshAt]);

  const Back = language === "ar" ? ArrowRight : ArrowLeft;
  const submitError = action.error instanceof Error && action.error.message.includes("INVALID_TELEGRAM_USERNAME") ? t.invalidTelegram : t.failed;
  return <main dir={language === "ar" ? "rtl" : "ltr"} className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-28 pt-4 sm:px-6">
    <Button variant="ghost" type="button" onClick={onBack} className="min-h-11 gap-2 rounded-xl">
      <Back aria-hidden="true" className="size-4" />{t.back}
    </Button>
    <header data-home-tone="noura-contest" className="home-illustrated-card flex min-h-28 items-center justify-between gap-3 rounded-3xl border p-4 sm:p-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-black leading-snug sm:text-3xl">{NOURA_CONTEST_TITLE[language]}</h1>
        <p className="home-card-muted mt-1 text-sm font-medium">{closesAt === null ? t.subject : t.chapter}</p>
        {closesAt !== null && <p className="home-card-muted mt-2 text-xs leading-relaxed">
          {t.closingTime} <time dateTime={state?.closes_at}><bdi>{closeTimeFormat[language].format(closesAt)}</bdi></time> <span className="whitespace-nowrap">{t.baghdad}</span>
        </p>}
      </div>
      <span className="w-16 shrink-0 sm:w-20"><FeatureIcon3D icon={Dna} /></span>
    </header>
    {!userId ? <p role="status">{t.signIn}</p> : (
      <Tabs value={tab} onValueChange={setTab} dir={language === "ar" ? "rtl" : "ltr"}>
        <TabsList className="grid h-auto w-full grid-cols-2 rounded-xl border border-border bg-muted/50 p-1">
          <TabsTrigger value="play" className="min-h-11 whitespace-normal rounded-lg font-bold">{t.play}</TabsTrigger>
          <TabsTrigger value="ranking" className="min-h-11 whitespace-normal rounded-lg font-bold">{t.ranking}</TabsTrigger>
        </TabsList>
        {state?.status === "active" && <div role="timer" aria-live="off" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-bold">
          <span className="flex items-center gap-2"><Clock3 aria-hidden="true" className="size-4 text-primary" />
            {state.seconds_per_question ? t.questionTime : t.remaining}
          </span>
          <bdi className="font-mono text-lg tabular-nums">{formatNadawiDuration(remaining * 1000)}</bdi>
        </div>}
        <TabsContent value="play" className="mt-3 space-y-3">
          {isError && <div role="alert" className="space-y-2 rounded-xl border border-destructive/40 p-3 text-sm text-destructive">
            <p>{t.failed}</p><Button type="button" variant="outline" onClick={() => void refetch()}>{t.retry}</Button>
          </div>}
          {action.isError && <p role="alert" className="rounded-xl border border-destructive/40 p-3 text-sm text-destructive">{submitError}</p>}
          {isPending && <Loading label={t.loading} />}
          {state?.status === "registration" && <RegistrationForm language={language} state={state} busy={action.isPending} onStart={registration => action.mutate({ type: "start", registration })} />}
          {state?.status === "active" && <>
            {remaining === 0 && !isError && !action.isPending && <Loading label={deadline !== closesAt && state.seconds_per_question && state.question_index + 1 < state.total_questions ? t.advancing : t.loading} />}
            <ContestQuestion key={`${state.attempt_id}:${state.question_index}`} language={language} state={state}
              busy={action.isPending} disabled={action.isPending || remaining === 0} onAnswer={choice => action.mutate({ type: "answer", attempt: state, choice })} />
          </>}
          {state?.status === "closed" && <section className="space-y-3 rounded-3xl border border-border bg-card p-6 text-center">
            <h2 className="text-xl font-black">{t.closed}</h2>
            <Button type="button" onClick={() => setTab("ranking")} className="min-h-11 rounded-xl font-bold">{t.ranking}</Button>
          </section>}
          {state?.status === "completed" && <section className="space-y-3 rounded-3xl border border-primary/25 bg-card p-6 text-center">
            <Trophy aria-hidden="true" className="mx-auto size-9 text-primary" />
            <h2 className="text-xl font-black">{state.timed_out ? t.expired : t.result}</h2>
            <p dir="ltr" className="text-4xl font-black tabular-nums">{state.score}/{state.total_questions}</p>
            <p className="text-sm text-muted-foreground">{t.time} <bdi className="font-mono">{formatNadawiDuration(state.elapsed_ms, true)}</bdi></p>
            <Button type="button" onClick={() => setTab("ranking")} className="min-h-11 rounded-xl font-bold">{t.showRank}</Button>
          </section>}
        </TabsContent>
        <TabsContent value="ranking" className="mt-3"><Standings language={language} userId={userId} totalQuestions={state?.total_questions ?? 20} /></TabsContent>
      </Tabs>
    )}
  </main>;
}
