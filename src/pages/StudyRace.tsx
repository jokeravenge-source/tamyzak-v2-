import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useGameSfx } from "@/hooks/useGameSfx";
import { Volume2, VolumeX, Flag, Trophy, Pause, Play, Rocket, Gamepad2, ChevronRight } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import { Button } from "@/components/ui/button";
import {
  loadRaceQuestionBank,
  type RaceQuestion as Question,
} from "@/lib/raceQuestionBank";
import boy from "@/assets/character-boy-1.png";
import girl from "@/assets/character-girl-1.png";
import "./StudyRace.css";
import StudyRunner from "@/components/StudyRunner";
import { saveRaceReward, type RaceReward } from "@/lib/racePoints";

const SpaceRush = lazy(() => import("./SpaceRush"));

type Turn = {
  question: Question;
  choices: { text: string; correct: boolean }[];
  retry: boolean;
};
const names: Record<string, string> = {
  biology: "الأحياء",
  physics: "الفيزياء",
  chemistry: "الكيمياء",
  math: "الرياضيات",
  arabic: "العربية",
  english: "الإنكليزية",
  french: "الفرنسية",
  islamic: "الإسلامية",
  english_literature: "الأدب الإنكليزي",
};
function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function turn(question: Question, retry = false): Turn {
  const wrong = shuffle(
    question.choices
      .map((text, index) => ({
        text,
        correct: index === question.answer_index,
      }))
      .filter((c) => !c.correct),
  ).slice(0, 2);
  return {
    question,
    retry,
    choices: shuffle([
      { text: question.choices[question.answer_index], correct: true },
      ...wrong,
    ]),
  };
}

export default function StudyRace({
  language,
  onBack,
}: {
  language: AppLanguage;
  onBack: () => void;
}) {
  const ar = language === "ar";
  const tr = (a: string, e: string) => (ar ? a : e);
  const screen = useRef<HTMLElement>(null);
  const [bank, setBank] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [subject, setSubject] = useState("biology");
  const [chapter, setChapter] = useState(2);
  const [avatar, setAvatar] = useState(boy);
  const { enabled, play, toggle, stop, prime } = useGameSfx("race");
  const [phase, setPhase] = useState<"setup" | "play" | "result">("setup");
  const [game, setGame] = useState<"race" | "space" | null>(null);
  const [spaceRush, setSpaceRush] = useState(false);
  const [queue, setQueue] = useState<Turn[]>([]);
  const [index, setIndex] = useState(0);
  const [lane, setLane] = useState(1);
  const [revealed, setRevealed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [missed, setMissed] = useState<Question[]>([]);
  const [total, setTotal] = useState(0);
  const answerLock = useRef(false);
  const [running, setRunning] = useState(true);
  const [crashed, setCrashed] = useState(false);
  const [lives, setLives] = useState(3);
  const [points, setPoints] = useState(0);
  const [savedPoints, setSavedPoints] = useState(0);
  const [savingRewards, setSavingRewards] = useState(0);
  const [failedRewards, setFailedRewards] = useState<RaceReward[]>([]);
  const current = queue[index];

  const saveReward = async (reward: RaceReward) => {
    setSavingRewards((count) => count + 1);
    try {
      await saveRaceReward(reward);
      setSavedPoints((count) => count + 10);
    } catch {
      setFailedRewards((rows) => [...rows, reward]);
    } finally {
      setSavingRewards((count) => count - 1);
    }
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    if (phase === "play" && running && lives === 0) {
      const timer = window.setTimeout(() => {
        play("lose");
        setCrashed(true);
        setPhase("result");
      }, 700);
      return () => window.clearTimeout(timer);
    }
  }, [lives, running, phase, play]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 60000);
    setLoading(true);
    const load = async () => {
      const { questions, partial } = await loadRaceQuestionBank(
        language,
        controller.signal,
      );
      if (active) {
        setBank(questions);
        setOffline(partial);
        setLoading(false);
        setSubject((previous) =>
          questions.some((q) => q.subject === previous)
            ? previous
            : (questions[0]?.subject ?? ""),
        );
        setChapter((previous) =>
          questions.some((q) => q.subject === subject && q.chapter === previous)
            ? previous
            : (questions.find((q) => q.subject === subject)?.chapter ??
              questions[0]?.chapter ??
              2),
        );
      }
    };
    void load().finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [language]);

  useEffect(() => {
    const hide = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        phase !== "play" ||
        running ||
        paused ||
        revealed ||
        !["ArrowLeft", "ArrowRight"].includes(event.key)
      )
        return;
      event.preventDefault();
      setLane((value) =>
        Math.max(
          0,
          Math.min(
            (current?.choices.length ?? 3) - 1,
            value + (event.key === "ArrowLeft" ? -1 : 1),
          ),
        ),
      );
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [phase, paused, revealed, running, current]);

  const start = () => {
    const selected = shuffle(
      bank.filter((q) => q.subject === subject && q.chapter === chapter),
    ).slice(0, 12);
    if (!selected.length) return;
    if (screen.current) screen.current.scrollTop = 0;
    play("raceStart");
    setQueue(selected.map((q) => turn(q)));
    setTotal(selected.length);
    setIndex(0);
    setCorrect(0);
    setAnswered(0);
    setMissed([]);
    setLane(1);
    setRevealed(false);
    setPaused(false);
    answerLock.current = false;
    setRunning(true);
    setCrashed(false);
    setLives(3);
    setPoints(0);
    setPhase("play");
  };
  const answer = () => {
    if (!current || answerLock.current || paused || running) return;
    answerLock.current = true;
    play(current.choices[lane].correct ? "correct" : "wrong");
    setRevealed(true);
    if (current.choices[lane].correct) {
      setPoints((value) => value + 10);
      void saveReward({
        attemptId: crypto.randomUUID(),
        question: current.question,
        language,
        choice: current.choices[lane].text,
      });
    } else setLives((value) => Math.max(0, value - 1));
    if (!current.retry) {
      setAnswered((n) => n + 1);
      if (current.choices[lane].correct) setCorrect((n) => n + 1);
      else {
        setMissed((rows) => [...rows, current.question]);
        const retry = turn(current.question, true);
        setQueue((rows) => [
          ...rows.slice(0, index + 3),
          retry,
          ...rows.slice(index + 3),
        ]);
      }
    }
  };
  const next = () => {
    if (lives === 0) {
      play("lose");
      setCrashed(true);
      setPhase("result");
      return;
    }
    if (index + 1 >= queue.length) {
      play("win");
      setPhase("result");
      return;
    }
    prime();
    setRunning(true);
    setIndex((n) => n + 1);
    setLane(1);
    setRevealed(false);
    answerLock.current = false;
  };
  const subjects = [...new Set(bank.map((q) => q.subject))];
  const chapters = [
    ...new Set(bank.filter((q) => q.subject === subject).map((q) => q.chapter)),
  ].sort((a, b) => a - b);
  if (spaceRush) return createPortal(
    <Suspense fallback={<div className="fixed inset-0 z-[110] grid place-items-center bg-[#040922] text-white" role="status">{tr("جارٍ تحميل المهمة الفضائية…", "Loading Space Rush…")}</div>}>
      <SpaceRush language={language} questions={bank.filter(q => q.subject === subject && q.chapter === chapter)} onBack={() => setSpaceRush(false)} />
    </Suspense>, document.body,
  );
  return createPortal(
    <main ref={screen} className="study-race" dir={ar ? "rtl" : "ltr"}>
      <header className="race-header">
        <Button variant="ghost" onClick={() => { stop(); if (game === null) onBack(); else { setPhase("setup"); setGame(null); } }}>
          {tr("رجوع", "Back")}
        </Button>
        <span>
          <Gamepad2 size={18} /> Tamaka Games
        </span>
        {game === "race" && (
          <Button variant="ghost" size="icon" className="size-11 shrink-0" data-game-sound
            aria-label={tr("صوت السباق", "Race sound")} aria-pressed={enabled} onClick={toggle}>
            {enabled ? <Volume2 /> : <VolumeX />}
          </Button>
        )}
        {phase === "play" && (
          <Button size="icon" className="size-11 shrink-0"
            variant="ghost"
            onClick={() => { if (paused) prime(); else stop(); setPaused(!paused); }}
            aria-label={tr("إيقاف أو استئناف", "Pause or resume")}
          >
            {paused ? <Play /> : <Pause />}
          </Button>
        )}
      </header>
      {game === null && (
        <section className="mx-auto mt-8 grid w-full max-w-2xl gap-5">
          <div className="px-1 text-center">
            <p className="text-xs font-bold tracking-[.25em] text-cyan-300">TAMAKA GAMES</p>
            <h1 className="mt-2 text-3xl font-black">{tr("اختَر لعبتك", "Choose your game")}</h1>
            <p className="mt-2 text-sm text-slate-300">{tr("لعبتين، وتحديات من منهجك الدراسي.", "Two games, challenges from your curriculum.")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <button type="button" aria-label="Race" onClick={() => setGame("race")} className="group relative isolate flex min-h-56 flex-col items-start justify-end overflow-hidden rounded-[2rem] border border-emerald-300/25 bg-gradient-to-br from-[#124c4b] via-[#17364c] to-[#10253b] p-5 text-start shadow-xl transition-transform hover:-translate-y-1">
              <span aria-hidden="true" className="absolute -end-8 -top-10 size-48 rounded-full bg-emerald-400/15 blur-2xl"/>
              <Flag aria-hidden="true" size={74} className="absolute end-6 top-6 rotate-[-12deg] text-emerald-200 drop-shadow-[0_8px_15px_#34d39955]"/>
              <span className="relative mt-20 block text-2xl font-black text-white">Race</span>
              <span className="relative mt-1 block text-sm text-emerald-100/80">{tr("اركض، تفادى الحواجز وجاوب", "Run, dodge barriers and answer")}</span>
              <span aria-hidden="true" className="relative mt-4 grid size-9 place-items-center rounded-full bg-white/10"><ChevronRight size={20} className={ar?"rotate-180":""}/></span>
            </button>
            <button type="button" aria-label="Space" onClick={() => setGame("space")} className="group relative isolate flex min-h-56 flex-col items-start justify-end overflow-hidden rounded-[2rem] border border-violet-300/25 bg-gradient-to-br from-[#272066] via-[#153c70] to-[#111c42] p-5 text-start shadow-xl transition-transform hover:-translate-y-1">
              <span aria-hidden="true" className="absolute -end-8 -top-10 size-48 rounded-full bg-sky-400/20 blur-2xl"/>
              <Rocket aria-hidden="true" size={74} className="absolute end-6 top-6 rotate-[12deg] text-sky-200 drop-shadow-[0_8px_15px_#38bdf855]"/>
              <span className="relative mt-20 block text-2xl font-black text-white">Space</span>
              <span className="relative mt-1 block text-sm text-sky-100/80">{tr("حلق بالفضاء واجمع الطاقة", "Fly through space and collect energy")}</span>
              <span aria-hidden="true" className="relative mt-4 grid size-9 place-items-center rounded-full bg-white/10"><ChevronRight size={20} className={ar?"rotate-180":""}/></span>
            </button>
          </div>
        </section>
      )}
      {game !== null && phase === "setup" && (
        <section className="race-panel">
          <div className="race-emblem">
            {game === "space" ? <Rocket size={40} /> : <Flag size={40} />}
          </div>
          <h1>{game === "space" ? "Space Rush" : tr("اركض، تفادى، وجاوب", "Run, dodge and answer")}</h1>
          <p>
            {game === "space" ? tr("اختَر المادة والفصل وانطلق بمهمة فضائية ثلاثية الأبعاد.", "Select your subject and chapter for a 3D space mission.") : tr(
              "اجمع النجوم وتفادى الحواجز بثلاث مسارات. كل ١٠ ثواني يوقف اللعب لسؤال من فصلك. عندك ٣ قلوب، والسؤال يبقى لحد ما تجاوب.",
              "Collect stars and dodge barriers in three lanes. Every 10 seconds, play pauses for a chapter question. You have 3 lives and unlimited reading time.",
            )}
          </p>
          {loading ? (
            <p role="status">
              {tr("جارٍ تحميل بنك الأسئلة…", "Loading question bank…")}
            </p>
          ) : (
            <>
              {offline && (
                <p role="status">
                  {tr(
                    "تعذّر تحميل البنك بالكامل. تقدر تلعب بالمواد المتاحة حالياً.",
                    "The full bank could not load. You can play the subjects currently available.",
                  )}
                </p>
              )}
              <label>
                {tr("المادة", "Subject")}
                <select
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setChapter(
                      bank.find((q) => q.subject === e.target.value)?.chapter ??
                        2,
                    );
                  }}
                >
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {ar ? (names[s] ?? s) : s.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {tr("الفصل", "Chapter")}
                <select
                  value={chapter}
                  onChange={(e) => setChapter(Number(e.target.value))}
                >
                  {chapters.map((c) => (
                    <option key={c} value={c}>
                      {tr("الفصل", "Chapter")} {c}
                    </option>
                  ))}
                </select>
              </label>
              {game === "race" && <fieldset>
                <legend>{tr("شخصيتك", "Your runner")}</legend>
                <div className="race-avatars">
                  {[boy, girl].map((src, i) => (
                    <button
                      key={src}
                      aria-label={
                        i === 0
                          ? tr("شخصية طالب", "Boy runner")
                          : tr("شخصية طالبة", "Girl runner")
                      }
                      aria-pressed={avatar === src}
                      onClick={() => setAvatar(src)}
                    >
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
              </fieldset>}
              <Button
                className="race-start"
                onClick={game === "space" ? () => setSpaceRush(true) : start}
                disabled={
                  !bank.some(
                    (q) => q.subject === subject && q.chapter === chapter,
                  )
                }
              >
                {game === "space" ? tr("ابدأ المهمة الفضائية", "Start space mission") : tr("ابدأ السباق", "Start race")}
              </Button>
            </>
          )}
        </section>
      )}
      {game === "race" && phase === "play" && current && (
        <>
          <div className="race-progress">
            <span>
              {points} {tr("نقطة", "points")}
            </span>
            <span>
              {answered} / {total} {tr("سؤال", "questions")}
            </span>
            <span>
              {correct} {tr("صح", "correct")}
            </span>
            <progress value={answered} max={total} />
          </div>
          <StudyRunner
            active={running && !paused && lives > 0}
            segment={index}
            avatar={avatar}
            ar={ar}
            onSfx={play}
            onQuestion={() => {
              play("question");
              setRunning(false);
              setLane(1);
            }}
            lives={lives}
            onHit={() => setLives((value) => Math.max(0, value - 1))}
          />
          {paused ? (
            <section className="race-panel" role="status">
              <h2>{tr("السباق متوقف", "Race paused")}</h2>
              <Button onClick={() => { prime(); setPaused(false); }}>
                {tr("كمّل السباق", "Resume")}
              </Button>
            </section>
          ) : running ? (
            <p className="runner-help">
              {tr(
                "اسحب يمين ويسار لتبديل المسار، واسحب لفوك حتى تقفز. كل ١٠ ثواني يوقف الركض ويطلع سؤال.",
                "Swipe sideways to change lanes and up to jump. Every 10 seconds, running pauses for a question.",
              )}
            </p>
          ) : (
            <section className="race-question">
              {current.retry && (
                <p className="race-retry">
                  {tr("فرصة مراجعة", "Review attempt")}
                </p>
              )}
              <h1 dir="auto">{current.question.question}</h1>
              <div
                className="race-lanes"
                dir="ltr"
                style={{
                  gridTemplateColumns: `repeat(${current.choices.length}, minmax(0, 1fr))`,
                }}
              >
                {current.choices.map((choice, i) => (
                  <button
                    key={i}
                    dir="auto"
                    disabled={revealed}
                    aria-pressed={lane === i}
                    onClick={() => setLane(i)}
                    className={`${lane === i ? "selected" : ""} ${revealed && choice.correct ? "right" : ""} ${revealed && lane === i && !choice.correct ? "wrong" : ""}`}
                  >
                    {choice.text}
                  </button>
                ))}
              </div>
              {revealed ? (
                <div className="race-feedback" aria-live="polite">
                  <h2>
                    {current.choices[lane].correct
                      ? tr("إجابة صحيحة!", "Correct!")
                      : tr("راجع الإجابة", "Review the answer")}
                  </h2>
                  <p>
                    {current.choices[lane].correct
                      ? tr("+١٠ نقاط", "+10 points")
                      : tr("−١ قلب", "−1 life")}
                  </p>
                  <p dir="auto">
                    {current.question.choices[current.question.answer_index]}
                  </p>
                  {current.question.explanation && (
                    <p dir="auto">{current.question.explanation}</p>
                  )}
                  <Button onClick={next}>
                    {lives === 0 || index + 1 >= queue.length
                      ? tr("شوف نتيجتك", "See results")
                      : tr("كمّل", "Continue")}
                  </Button>
                </div>
              ) : (
                <Button className="race-start" onClick={answer}>
                  {tr("تأكيد المسار", "Confirm lane")}
                </Button>
              )}
            </section>
          )}
        </>
      )}
      {game === "race" && phase === "result" && (
        <section className="race-panel">
          <Trophy className="race-trophy" size={60} />
          <h1>
            {crashed
              ? tr("انتهت الجولة", "Run over")
              : tr("وصلت للنهاية!", "Finish line!")}
          </h1>
          <p className="race-score">
            {Math.round((correct / Math.max(answered, 1)) * 100)}%
          </p>
          <p>
            {points} {tr("نقطة بالسباق", "race points")}
          </p>
          <p>
            {correct} / {answered}{" "}
            {tr(
              "إجابة صحيحة من المحاولة الأولى",
              "correct on the first attempt",
            )}
          </p>
          {missed.length > 0 && (
            <>
              <h2>{tr("راجع هاي المواضيع", "Topics to review")}</h2>
              <ul>
                {[
                  ...new Set(
                    missed.flatMap((q) =>
                      q.tags?.length ? q.tags : [q.question],
                    ),
                  ),
                ].map((topic) => (
                  <li key={topic} dir="auto">
                    {topic}
                  </li>
                ))}
              </ul>
            </>
          )}
          <Button onClick={start}>{tr("جولة جديدة", "New race")}</Button>
          <Button variant="ghost" onClick={() => setPhase("setup")}>
            {tr("غيّر المادة والفصل", "Change subject or chapter")}
          </Button>
        </section>
      )}
      {(savedPoints > 0 || savingRewards > 0 || failedRewards.length > 0) && (
        <section className="race-panel" aria-live="polite">
          {savedPoints > 0 && (
            <p>
              {tr("انضاف لحسابك", "Added to your account")} {savedPoints}{" "}
              {tr("نقطة", "points")}
            </p>
          )}
          {savingRewards > 0 && (
            <p>{tr("جارٍ حفظ نقاط الحساب…", "Saving account points…")}</p>
          )}
          {failedRewards.length > 0 && (
            <>
              <p>
                {tr(
                  "تعذّر حفظ بعض نقاط الحساب. أعد المحاولة قبل مغادرة اللعبة.",
                  "Some account points could not be saved. Retry before leaving the game.",
                )}
              </p>
              <Button
                disabled={savingRewards > 0}
                onClick={() => {
                  const pending = failedRewards;
                  setFailedRewards([]);
                  pending.forEach((reward) => void saveReward(reward));
                }}
              >
                {tr("إعادة حفظ النقاط", "Retry saving points")}
              </Button>
            </>
          )}
        </section>
      )}
    </main>,
    document.body,
  );
}
