import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import confetti from "canvas-confetti";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { awardPoints } from "@/lib/points";
import { recordMistake } from "@/lib/mistakes";
import type { AppLanguage } from "@/components/LanguageGate";
import { Button } from "@/components/ui/button";
import { Check, X, Sparkles, Loader2, ArrowLeft, ArrowRight, CalendarClock } from "lucide-react";
import DailyGiftArtwork from "@/components/ui/DailyGiftArtwork";
import "@/components/home/homeCards.css";

type GiftQuestion = {
  q: string;
  choices: string[];
  answer: number;
  subject: string;
  chapter: number;
};

const SUBJECT_AR: Record<string, string> = {
  arabic: "العربية", english: "الإنجليزية", math: "الرياضيات", chemistry: "الكيمياء",
  biology: "الأحياء", physics: "الفيزياء", islamic: "التربية الإسلامية", french: "الفرنسية",
};

const FEATURE = "gift_daily_mcq";
const LOCAL_KEY = "gift_daily_state_v1";
const clip = (s: string, n = 220) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const todayKey = () => new Date().toISOString().slice(0, 10);

type LocalState = { day: string; question: GiftQuestion; picked: number | null };

function readLocal(): LocalState | null {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || "null") as LocalState | null;
    return raw && raw.day === todayKey() ? raw : null;
  } catch { return null; }
}
function writeLocal(state: LocalState) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

function celebrate() {
  const end = Date.now() + 1200;
  const tick = () => {
    confetti({ particleCount: 40, spread: 70, startVelocity: 45, origin: { x: Math.random(), y: 0.2 } });
    if (Date.now() < end) requestAnimationFrame(tick);
  };
  tick();
}

/** Full-screen daily gift question drawn from the ministerial bank (chapters 1-2). */
export default function GiftDailyScreen({ language, onClose }: { language: AppLanguage; onClose: () => void }) {
  const isAr = language === "ar";
  const reduceMotion = useReducedMotion();
  const [loading, setLoading] = useState(true);
  const [question, setQuestion] = useState<GiftQuestion | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<"correct" | "wrong" | null>(null);
  const [alreadyPlayed, setAlreadyPlayed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // One question per calendar day: reuse today's draw, and show the result
      // again if it was already answered.
      const cached = readLocal();
      if (cached) {
        setQuestion(cached.question);
        if (cached.picked !== null) {
          setPicked(cached.picked);
          setResult(cached.picked === cached.question.answer ? "correct" : "wrong");
        }
        return;
      }

      const { data: used } = await supabase.rpc("feature_usage_today", { _feature: FEATURE });
      if ((used ?? 0) > 0) { setAlreadyPlayed(true); return; }

      // Consume the single daily attempt up front so the question can't be rerolled.
      await supabase.rpc("claim_daily_feature_limit", { _feature: FEATURE, _limit: 1 });

      const lang = isAr ? "ar" : "en";

      // Prefer real MCQs from the MCQ bank (with authored choices).
      const { count: mcqCount } = await supabase
        .from("mcq_banks")
        .select("*", { count: "exact", head: true })
        .eq("language", lang);
      if (mcqCount) {
        const mcqOffset = Math.floor(Math.random() * mcqCount);
        const { data: mcqPick } = await supabase
          .from("mcq_banks")
          .select("id, subject, chapter, question, choices, answer_index")
          .eq("language", lang)
          .order("id", { ascending: true })
          .range(mcqOffset, mcqOffset);
        const m = mcqPick?.[0];
        const rawChoices = Array.isArray(m?.choices) ? (m!.choices as unknown[]).map((c) => String(c)) : [];
        if (m && rawChoices.length >= 2) {
          const correctText = rawChoices[m.answer_index] ?? rawChoices[0];
          const shuffled = [...rawChoices];
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
          }
          const drawnMcq: GiftQuestion = {
            q: m.question,
            choices: shuffled,
            answer: shuffled.indexOf(correctText),
            subject: m.subject,
            chapter: m.chapter,
          };
          setQuestion(drawnMcq);
          writeLocal({ day: todayKey(), question: drawnMcq, picked: null });
          return;
        }
      }

      const { count } = await supabase
        .from("bank_text_questions")
        .select("*", { count: "exact", head: true })
        .eq("language", lang)
        .in("chapter", [1, 2]);
      if (!count) { setQuestion(null); return; }

      const offset = Math.floor(Math.random() * count);
      const { data: picks } = await supabase
        .from("bank_text_questions")
        .select("id, subject, chapter, question, answer")
        .eq("language", lang)
        .in("chapter", [1, 2])
        .order("id", { ascending: true })
        .range(offset, offset);
      const row = picks?.[0];
      if (!row) { setQuestion(null); return; }

      const { data: siblings } = await supabase
        .from("bank_text_questions")
        .select("id, answer")
        .eq("language", lang)
        .eq("subject", row.subject)
        .eq("chapter", row.chapter)
        .neq("id", row.id)
        .limit(60);

      const pool = Array.from(new Set(
        (siblings ?? []).map((s) => (s.answer ?? "").trim()).filter((a) => a && a !== row.answer.trim()),
      ));
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const correct = clip(row.answer.trim());
      const choices = [correct, ...pool.slice(0, 3).map((c) => clip(c))];
      for (let i = choices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [choices[i], choices[j]] = [choices[j], choices[i]];
      }
      const drawn: GiftQuestion = {
        q: row.question,
        choices,
        answer: choices.indexOf(correct),
        subject: row.subject,
        chapter: row.chapter,
      };
      setQuestion(drawn);
      writeLocal({ day: todayKey(), question: drawn, picked: null });
    } finally {
      setLoading(false);
    }
  }, [isAr]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const answer = async (i: number) => {
    if (picked !== null || !question) return;
    setPicked(i);
    writeLocal({ day: todayKey(), question, picked: i });
    const ok = i === question.answer;
    setResult(ok ? "correct" : "wrong");
    if (ok) {
      celebrate();
      await awardPoints("mcq", `gift-${todayKey()}`);
    } else {
      void recordMistake({
        source: "daily_gift",
        question: question.q,
        subject: question.subject,
        chapter: String(question.chapter),
        language: isAr ? "ar" : "en",
        choices: question.choices,
        correctAnswer: question.choices[question.answer],
        userAnswer: question.choices[i],
      });
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate?.([60, 40, 60]);
      }
    }
  };

  const Back = isAr ? ArrowRight : ArrowLeft;

  const optionLabel = (index: number) => (isAr ? ["أ", "ب", "ج", "د", "هـ"] : ["A", "B", "C", "D", "E"])[index] ?? String(index + 1);
  const subject = question && (isAr ? SUBJECT_AR[question.subject] ?? question.subject : question.subject);

  return createPortal(
    <div dir={isAr ? "rtl" : "ltr"} className="fixed inset-0 z-[1000] overflow-y-auto bg-background overscroll-contain">
      <main className="mx-auto w-full max-w-2xl px-4 pb-[max(6rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
        <button type="button" onClick={onClose}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <Back className="size-4" aria-hidden="true" />{isAr ? "رجوع" : "Back"}
        </button>

        <header data-home-tone="points" className="home-surface-card relative isolate mt-5 grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-3 overflow-hidden rounded-[1.75rem] border p-4 sm:grid-cols-[minmax(0,1fr)_7rem] sm:gap-5 sm:p-6">
          <div aria-hidden="true" className="pointer-events-none absolute -end-14 -top-14 -z-10 size-64 rounded-full border border-white/15 bg-white/[0.04] shadow-[0_0_0_24px_rgba(255,255,255,.04)]" />
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/10 px-2.5 py-1 text-xs font-bold"><Sparkles aria-hidden="true" className="size-3.5"/>{isAr ? "هدية تميّزك" : "TAMAYZAK DAILY GIFT"}</span>
            <h1 className="mt-2 text-xl font-black leading-snug tracking-tight sm:text-2xl">{isAr ? "سؤال الهدية اليومي" : "Daily gift question"}</h1>
            <p className="mt-1 text-xs font-medium leading-relaxed text-white sm:text-sm">{isAr ? "سؤال من بنك الأسئلة، محاولة واحدة كل يوم" : "A question from the study bank, one attempt per day"}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="rounded-full border border-white/25 bg-black/10 px-2.5 py-1 text-[11px] font-bold tabular-nums">{isAr ? "+٥ نقاط للإجابة الصحيحة" : "+5 points for a correct answer"}</span>
              {picked !== null && <span className="rounded-full border border-white/25 bg-black/10 px-2.5 py-1 text-[11px] font-bold">{isAr ? "تمت الإجابة" : "Answered"}</span>}
            </div>
          </div>
          <DailyGiftArtwork className="w-full" />
        </header>

        {loading ? (
          <div role="status" className="mt-5 flex min-h-40 items-center justify-center gap-2 rounded-3xl border border-border bg-card p-6 text-sm text-muted-foreground">
            <Loader2 aria-hidden="true" className="size-5 motion-safe:animate-spin" />{isAr ? "جاري تحميل السؤال…" : "Loading your question…"}
          </div>
        ) : alreadyPlayed ? (
          <div className="mt-5 rounded-3xl border border-border bg-card p-6 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"><CalendarClock aria-hidden="true" className="size-7" /></div>
            <p className="mt-3 font-bold">{isAr ? "استخدمت هديتك اليوم" : "You used today's gift"}</p>
            <p className="mt-1 text-sm text-muted-foreground">{isAr ? "عد غداً لسؤال جديد." : "Come back tomorrow for a new one."}</p>
          </div>
        ) : !question ? (
          <div role="status" className="mt-5 rounded-3xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">{isAr ? "لا يوجد سؤال متاح الآن." : "No question available right now."}</div>
        ) : (
          <section aria-label={isAr ? "السؤال اليومي" : "Today's question"} className="mt-5 space-y-4">
            <div className="rounded-[1.5rem] border border-border bg-card p-4 shadow-sm sm:p-6">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold capitalize text-primary">{subject}</span>
                <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-muted-foreground">{isAr ? `الفصل ${question.chapter}` : `Chapter ${question.chapter}`}</span>
                <span className="ms-auto text-xs font-semibold text-muted-foreground" dir="ltr">01 / 01</span>
              </div>
              <h2 className="break-words text-lg font-extrabold leading-relaxed text-foreground sm:text-xl">{question.q}</h2>
            </div>
            <p className="text-xs font-bold text-muted-foreground">{isAr ? "اختار إجابة واحدة" : "Choose one answer"}</p>
            <div className="grid gap-2.5" aria-label={isAr ? "الاختيارات" : "Answer choices"}>
              {question.choices.map((c, i) => {
                const isCorrect = i === question.answer;
                const answered = picked !== null;
                const correct = answered && isCorrect;
                const wrong = answered && !isCorrect && i === picked;
                const state = correct
                  ? "border-emerald-600/55 bg-emerald-500/10"
                  : wrong
                    ? "border-destructive/60 bg-destructive/10"
                    : answered ? "border-border bg-card/70" : "border-border bg-card shadow-sm hover:border-primary/50 hover:bg-accent/30";
                return (
                  <button key={i} type="button" disabled={answered} onClick={() => void answer(i)}
                    data-answer-state={correct ? "correct" : wrong ? "wrong" : answered ? "other" : "ready"}
                    className={`group flex min-h-[4rem] w-full items-center gap-3 rounded-2xl border p-3 text-start text-sm font-medium leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-default motion-safe:transition-colors motion-safe:active:scale-[0.99] sm:p-4 sm:text-base ${state}`}>
                    <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-black ${correct ? "bg-emerald-600 text-white" : wrong ? "bg-destructive text-destructive-foreground" : "bg-primary/10 text-primary"}`}>
                      {correct ? <Check className="size-5" /> : wrong ? <X className="size-5" /> : optionLabel(i)}
                    </span>
                    <span className="min-w-0 flex-1 break-words text-foreground">{c}
                      {correct && <span className="mt-1 block text-xs font-bold text-emerald-700 dark:text-emerald-300">{isAr ? "الإجابة الصحيحة" : "Correct answer"}</span>}
                      {wrong && <span className="mt-1 block text-xs font-bold text-destructive">{isAr ? "إجابتك" : "Your answer"}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: reduceMotion ? 1 : 0 }} animate={{ opacity: 1 }} exit={{ opacity: reduceMotion ? 1 : 0 }}
            className="fixed inset-0 z-[1010] flex items-start justify-center overflow-y-auto bg-background/80 backdrop-blur-sm px-6 py-[max(6vh,env(safe-area-inset-top))]">
            <motion.div role="dialog" aria-modal="true" aria-labelledby="daily-gift-result-title"
              initial={reduceMotion ? false : { scale: 0.88, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 22 }}
              className="w-full max-w-sm overflow-hidden rounded-[1.75rem] border border-border bg-card p-4 text-center shadow-[var(--shadow-card)] sm:p-5">
              <div data-home-tone={result === "correct" ? "points" : "mistakes"} className="home-surface-card rounded-[1.35rem] border p-5">
                {result === "correct" ? <DailyGiftArtwork className="mx-auto size-24" /> :
                  <span className="mx-auto grid size-16 place-items-center rounded-2xl border border-white/20 bg-black/10 text-white"><X aria-hidden="true" className="size-9"/></span>}
                <h2 id="daily-gift-result-title" className="mt-3 text-xl font-black">
                  {result === "correct" ? isAr ? "أحسنت! 🎉" : "Congrats! 🎉" : isAr ? "أوبس!" : "Oops!"}
                </h2>
                <p className="mt-2 text-sm font-semibold leading-relaxed text-white">
                  {result === "correct" ? isAr ? "إجابة صحيحة — حصلت على 5 نقاط" : "Correct — you earned 5 points" : isAr ? "إجابة خاطئة، حاول غداً" : "Wrong answer, try again tomorrow"}
                </p>
              </div>
              <Button className="mt-4 min-h-11 w-full rounded-xl font-bold" onClick={onClose}>{isAr ? "تم" : "Done"}</Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
