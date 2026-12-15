import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Crown, Flame, Heart, Loader2, RotateCcw, Shield, Sparkles, Trophy, Volume2, VolumeX, X, Zap } from "lucide-react";
import dragon from "@/assets/boss-dragon.webp";
import { useCharacterPractice } from "@/hooks/useCharacterPractice";
import { bossRules, drawBossRound, type BossDeck } from "@/lib/bossBattle";
import { gradeBankAnswer, type BankGrade } from "@/lib/gradeBankAnswer";
import { safeLocalStorage } from "@/lib/safeStorage";
import FeatureIcon3D from "./ui/FeatureIcon3D";
import "./BossBattle.css";

type Player = { lang: "ar" | "en"; userId?: string | null };
type Answer = BankGrade & { choice: number };
const badgeKey = (deck: BossDeck, userId: string, lang: string) =>
  `tmz:boss:v1:${userId}:${lang}:${deck.rows[0].subject}:${deck.key}`;

export function BossEntry({ decks, chapter, lang, userId, onStart, lastKey }: Player & {
  decks: BossDeck[]; chapter: string | null; lastKey?: string; onStart: (deck: BossDeck) => void;
}) {
  const [selected, setSelected] = useState(lastKey ?? decks[0].key);
  const deck = chapter ? decks.find(d => d.key === chapter) : decks.find(d => d.key === selected) ?? decks[0];
  if (!deck) return null;
  const ar = lang === "ar";
  const { size, target, hearts } = bossRules(deck.rows.length);
  const cleared = userId && safeLocalStorage.getItem(badgeKey(deck, userId, lang)) === "won";
  return <section className="boss-entry mb-5" aria-label={ar ? "تحدي الفصل" : "Chapter challenge"}>
    <div className="boss-cover">
      <img src={dragon} alt="" />
      <div className="boss-caption">
        <p><Sparkles size={15} />{ar ? "تحدّي نهاية الفصل" : "Chapter finale"}</p>
        <h2>{ar ? "مواجهة الزعيم" : "Boss Battle"}</h2>
      </div>
      {cleared && <span className="boss-badge"><Crown size={16} />{ar ? "هزمت الزعيم" : "Cleared"}</span>}
    </div>
    <div className="p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        {chapter ? <p className="min-w-0 flex-1 font-bold"><bdi>{deck.title}</bdi></p> :
          <label className="relative min-w-0 flex-[2_1_10rem]">
            <span className="sr-only">{ar ? "فصل المواجهة" : "Battle chapter"}</span>
            <select value={deck.key} onChange={e => setSelected(e.target.value)}
              className="min-h-12 w-full appearance-none truncate rounded-2xl border border-indigo-300/40 bg-[#213063] ps-3 pe-9 text-sm font-bold text-white">
              {decks.map(item => <option key={item.key} value={item.key}>{item.title}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" size={17} />
          </label>}
        <button type="button" className="boss-gold flex-1" onClick={() => onStart(deck)}>
          <Zap size={18} fill="currentColor" />{ar ? "ابدأ المواجهة" : "Start battle"}
        </button>
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-indigo-100">
        <span className="inline-flex items-center gap-1.5"><Heart size={15} fill="#ff5678" stroke="#ff9baa" />{hearts}</span>
        {ar ? `جاوب صح على ${target} من ${size} حتى تهزم التنّين.` : `Get ${target} of ${size} right to defeat the dragon.`}
      </p>
    </div>
  </section>;
}

function useBattleSound() {
  const ctx = useRef<AudioContext | null>(null);
  const [sound, setSound] = useState(() => safeLocalStorage.getItem("tmz:boss:sound") === "on");
  useEffect(() => () => { void ctx.current?.close().catch(() => {}); }, []);
  function prime() {
    try {
      ctx.current ??= new AudioContext();
      if (ctx.current.state === "suspended") void ctx.current.resume().catch(() => {});
    } catch { /* Sound is optional in embedded browsers. */ }
  }
  function play(notes: number[]) {
    const audio = ctx.current;
    if (!audio || audio.state !== "running") return;
    notes.forEach((hz, i) => {
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      const t = audio.currentTime + .095 * i;
      tone.type = "triangle";
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(.09, t + .016);
      gain.gain.exponentialRampToValueAtTime(.0001, t + .34);
      tone.connect(gain).connect(audio.destination);
      tone.start(t);
      tone.stop(t + .35);
    });
  }
  function toggle() {
    if (!sound) prime();
    safeLocalStorage.setItem("tmz:boss:sound", sound ? "off" : "on");
    setSound(!sound);
  }
  return { sound, toggle, prime, play };
}

export function BossBattle({ deck, lang, userId, onLeave }: Player & { deck: BossDeck; onLeave: () => void }) {
  const ar = lang === "ar";
  const Back = ar ? ArrowRight : ArrowLeft;
  const { size, hearts, target } = bossRules(deck.rows.length);
  const [questions, setQuestions] = useState(() => drawBossRound(deck));
  const [history, setHistory] = useState<Answer[]>([]);
  const [pending, setPending] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [summary, setSummary] = useState(false);
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const sound = useBattleSound();
  const stage = useRef<HTMLElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const question = questions[index];
  const choices = (question.choices as unknown[]).map(String);
  const answer = history[index];
  const hits = history.filter(h => h.correct).length;
  const lives = hearts - (history.length - hits);
  const combo = history.reduce((n, a) => a.correct ? n + 1 : 0, 0);
  const won = hits === target;
  const over = won || lives === 0;
  const remaining = target - hits;
  const totalPoints = history.reduce((n, h) => n + h.points, 0);
  const previous = userId ? badgeKey(deck, userId, lang) : null;
  useCharacterPractice(!over);

  useEffect(() => {
    stage.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [index, summary, questions]);
  useEffect(() => {
    if (won && previous) safeLocalStorage.setItem(previous, "won");
  }, [won, previous]);
  useEffect(() => {
    if (!answer || summary) return;
    const panel = feedback.current;
    if (panel && panel.getBoundingClientRect().bottom > window.innerHeight - 90) {
      const timer = window.setTimeout(() => panel.scrollIntoView?.({ block: "nearest", behavior:
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }), 500);
      return () => window.clearTimeout(timer);
    }
  }, [answer, summary]);

  async function submit(choice: number) {
    if (pending !== null || answer || over || lock.current) return;
    lock.current = true;
    setPending(choice);
    setError(false);
    if (sound.sound) sound.prime();
    try {
      const grade = await gradeBankAnswer(question, choice, lang, userId);
      setHistory(old => [...old, { ...grade, choice }]);
      if (sound.sound) sound.play(grade.correct
        ? remaining === 1 ? [523, 659, 784, 1046, 1318] : [659, 988]
        : [294, 196]);
    } catch {
      setError(true);
    } finally {
      setPending(null);
      lock.current = false;
    }
  }
  function retry() {
    setQuestions(drawBossRound(deck));
    setHistory([]);
    setIndex(0);
    setSummary(false);
  }
  const effect = summary ? won ? "victory" : "defeat" : answer ? answer.correct ? "hit" : "miss" : "ready";
  const title = ar ? "مواجهة الزعيم" : "Boss Battle";
  const hpLabel = ar ? "طاقة التنّين" : "Dragon HP";
  const livesLabel = ar ? "قلوبك" : "Your hearts";
  return <main className="boss-play min-h-screen px-3 pb-32 pt-3 text-foreground sm:px-5" dir={ar ? "rtl" : "ltr"}
    ref={stage} tabIndex={-1} aria-label={title}>
    <div className="mx-auto max-w-2xl">
      <header className="mb-3 flex items-center gap-3 pt-2">
        <button type="button" className="boss-icon" aria-label={ar ? "رجوع" : "Back"} onClick={onLeave}><Back size={20}/></button>
        <div className="min-w-0 flex-1 text-center">
          <h1 className="text-lg font-black">{title}</h1>
          <p className="truncate text-sm text-muted-foreground"><bdi>{deck.title}</bdi></p>
        </div>
        <button type="button" className="boss-icon" aria-label={ar ? "صوت المواجهة" : "Battle sound"}
          aria-pressed={sound.sound} disabled={pending !== null} onClick={sound.toggle}>
          {sound.sound ? <Volume2 size={19}/> : <VolumeX size={19}/>}
        </button>
      </header>
      <section className="boss-stage" data-effect={effect}>
        <div className="boss-arena">
          <img src={dragon} alt="" />
          <div className="boss-motes" aria-hidden="true" />
          {(effect === "hit" || effect === "victory") && <div aria-hidden="true" className="boss-impact" key={effect}>
            {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ "--angle": i * 20 + "deg", "--reach": 50 + i % 4 * 18 + "px" } as CSSProperties}/>)}
          </div>}
          {answer && !summary && <span className="boss-damage" aria-hidden="true" dir="ltr">
            {answer.correct ? <Shield size={17}/> : <Heart size={17} fill="currentColor"/>} −1
          </span>}
        </div>
        <div className="boss-hud">
          <div className="flex-1">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-extrabold">
              <span className="flex items-center gap-1.5"><Shield size={15} className="text-cyan-200"/>{hpLabel}</span>
              <bdi dir="ltr">{remaining} / {target}</bdi>
            </div>
            <div className="boss-energy" role="meter" aria-label={hpLabel} aria-valuemin={0} aria-valuemax={target} aria-valuenow={remaining}>
              {Array.from({length:target}, (_,i) => <i key={i} className={i < remaining ? "charged" : ""}/>)}
            </div>
          </div>
          <div className="text-center text-xs font-bold">
            <p>{livesLabel}</p>
            <span className="mt-1 flex gap-1" role="img" aria-label={`${livesLabel} ${lives}/${hearts}`}>
              {Array.from({length:hearts}, (_,i) => <Heart key={i} size={18} aria-hidden="true" fill="currentColor"
                className={i < lives ? "text-rose-400" : "text-slate-600"} />)}
            </span>
          </div>
        </div>
      </section>
      {summary ? <section className="boss-summary mt-4 rounded-3xl border border-border bg-card p-5 text-center" aria-live="polite">
        <div className="mx-auto w-16" data-home-tone={won ? "points" : "challenge"}><FeatureIcon3D icon={won ? Trophy : Shield}/></div>
        <h2 className="mt-4 text-2xl font-black">{won ? ar ? "هزمت تنّين الفصل!" : "Dragon defeated!" : ar ? "خلصت قلوبك" : "Out of hearts"}</h2>
        <p className="mb-4 mt-2 text-sm text-muted-foreground">{won
          ? ar ? "أحسنت! فزت بتاج الفصل." : "You earned the chapter crown!"
          : ar ? "راجع الأجوبة وجرّب مواجهة جديدة." : "Review your answers and try a new round."}</p>
        <div className="grid grid-cols-3 gap-2">
          {[[ar ? "صح" : "Correct", hits], [ar ? "خطأ" : "Missed", history.length - hits], [ar ? "نقاط" : "Points", totalPoints]].map(([text, n]) =>
            <div key={text} className="rounded-2xl bg-secondary p-2 text-sm"><b className="block text-xl">{n}</b>{text}</div>)}
        </div>
        <div className="my-4 flex flex-wrap justify-center gap-2">
          <button type="button" className="boss-gold" onClick={retry}><RotateCcw size={17}/>{ar ? "واجهه مرة ثانية" : "Play again"}</button>
          <button type="button" className="rounded-2xl border border-border px-4 py-3 font-bold" onClick={onLeave}>{ar ? "رجوع للبنك" : "Back to bank"}</button>
        </div>
        {history.length > hits && <div className="space-y-3 text-start">
          <h3 className="font-black">{ar ? "راجع أخطاءك" : "Review your mistakes"}</h3>
          {history.map((item,i) => item.correct ? null : <div key={i} className="space-y-1 rounded-2xl border border-border p-3 text-sm">
            <p className="font-bold"><bdi>{questions[i].question}</bdi></p>
            <p>{ar ? "جوابك" : "Your answer"} · <bdi>{String((questions[i].choices as unknown[])[item.choice])}</bdi></p>
            <p className="font-bold text-emerald-800 dark:text-emerald-300">{ar ? "الصح" : "Correct"} · <bdi>{String((questions[i].choices as unknown[])[item.answer_index])}</bdi></p>
            {item.explanation && <p className="text-muted-foreground"><bdi>{item.explanation}</bdi></p>}
          </div>)}
        </div>}
      </section> : <section className="boss-question mt-3 rounded-3xl border border-border bg-card p-3 sm:p-5" key={question.id}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-muted-foreground">
          <span>{ar ? `السؤال ${index+1} من ${size}` : `Question ${index+1} of ${size}`}</span>
          {combo > 1 ? <span className="flex items-center gap-1 text-orange-800 dark:text-orange-300"><Flame size={16}/>{ar ? `${combo} صح ورا بعض` : `${combo} in a row`}</span>
            : <span>{ar ? `الهدف · ${target} صح` : `Goal · ${target} correct`}</span>}
        </div>
        <h2 className="my-3 text-base font-extrabold leading-relaxed sm:text-lg" aria-live="polite"><bdi>{question.question}</bdi></h2>
        <div className="grid gap-2">
          {choices.map((choice, i) => {
            const correct = answer?.answer_index === i;
            const wrong = answer?.choice === i && !correct;
            return <button type="button" key={i} className="boss-choice" data-state={correct ? "correct" : wrong ? "wrong" : ""}
              disabled={!!answer || pending !== null} onClick={() => submit(i)}>
              <span>{String.fromCharCode(65+i)}</span><bdi className="flex-1">{choice}</bdi>
              {pending === i && <Loader2 size={19} className="motion-safe:animate-spin"/>}
              {correct && <Check size={20}/>} {wrong && <X size={20}/>}
            </button>;
          })}
        </div>
        {error && <p role="alert" className="mt-3">{ar ? "تعذّر التصحيح، جرّب مرة ثانية." : "Couldn't grade this answer. Try again."}</p>}
        {answer && <div ref={feedback} className="mt-3 scroll-mb-32 space-y-2" role="status">
          <p className="font-extrabold">{won ? ar ? "فزت بالمواجهة!" : "You won!" : !lives ? ar ? "انتهت المواجهة" : "Battle over"
            : answer.correct ? ar ? "صح! نقصت طاقة التنّين." : "Correct! The dragon lost energy."
            : ar ? "خسرت قلب، ركّز بالجواب الصح." : "One heart lost. Check the correct answer."}
            {answer.points > 0 && <span className="ms-2 text-sm text-primary"><bdi>+{answer.points}</bdi> {ar ? "نقطة" : "pts"}</span>}</p>
          {!answer.correct && <p className="text-sm">{ar ? "الجواب الصحيح" : "Correct answer"} · <bdi>{choices[answer.answer_index]}</bdi></p>}
          {answer.explanation && <p className="text-sm leading-relaxed text-muted-foreground"><bdi>{answer.explanation}</bdi></p>}
          <button type="button" className="boss-gold w-full" onClick={() => over ? setSummary(true) : setIndex(i=>i+1)}>
            {over ? ar ? "شوف النتيجة" : "See result" : ar ? "السؤال التالي" : "Next question"}<Back className="rotate-180" size={18}/>
          </button>
        </div>}
      </section>}
    </div>
  </main>;
}
