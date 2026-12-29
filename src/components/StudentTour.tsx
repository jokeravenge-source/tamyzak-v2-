import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Globe2, Headphones, LibraryBig, Trophy, X } from "lucide-react";
import type { AppLanguage } from "./LanguageGate";
import MutamayizMascot from "./MutamayizMascot";
import FeatureIcon3D from "./ui/FeatureIcon3D";
import "./studentTour.css";

const copy = {
  ar: {
    brand: "تميّزك", skip: "تخطّي", next: "التالي", back: "رجوع", start: "ابدأ بتميّزك", library: "تصفّح ملازم السادس العلمي 2027",
    titles: ["هلا بيك بتميّزك!", "خلّ نفهمها سوا", "جرّب اللي تعلّمته"],
    intro: "آني متميّز، رفيقك بالسادس العلمي. وياي تگدر تقرأ ملازمك، تفهم دروسك وتتدرّب على الوزاريات.",
    study: "اختار صفحة من ملزمتك واسألني عن اللي محيّرك. مثلاً، إذا سرعة الموجة ثابتة، كلّما يزيد التردّد يقلّ الطول الموجي.",
    subject: "الفيزياء", lesson: "الموجات", practice: "اختار جواب وشوف السبب.",
    question: "إذا تضاعف التردّد وبقت سرعة الموجة ثابتة، شنو يصير للطول الموجي؟",
    answers: ["يتضاعف", "يقلّ للنصف"], correct: "عاشت إيدك! حاصل ضرب التردّد بالطول الموجي يبقى ثابت.",
    wrong: "يقلّ للنصف، لأنّ الطول الموجي يتناسب عكسياً ويّا التردّد عند ثبات السرعة.",
  },
  en: {
    brand: "Tamayzak", skip: "Skip", next: "Next", back: "Back", start: "Start studying", library: "Browse the study booklet library",
    titles: ["Welcome to Tamayzak!", "Let’s work it out", "Try it yourself"],
    intro: "I’m Mutamayiz, your study partner for sixth scientific. Read your notes, explore a lesson and practise past exam questions with me.",
    study: "Ask me about a page in your notes. At a fixed wave speed, a higher frequency means a shorter wavelength.",
    subject: "Physics", lesson: "Waves", practice: "Pick an answer to see why.",
    question: "At a fixed wave speed, what happens to wavelength when frequency doubles?",
    answers: ["It doubles", "It halves"], correct: "Exactly! Frequency times wavelength stays constant.",
    wrong: "It halves because frequency × wavelength stays constant.",
  },
};

function Scene({ step, language, correct }: { step: number; language: AppLanguage; correct: boolean }) {
  const t = copy[language];
  return (
    <div aria-hidden="true" dir="ltr" className="tour-sky" data-scene={step}>
      <div className="tour-stars" />
      <div className="tour-world" key={step}>
        <div className="tour-orbit" /><div className="tour-orbit tour-orbit-alt" />
        <i className="tour-spark" /><i className="tour-spark" /><i className="tour-spark" />
        {step === 0 && <>
          <span className="tour-tile tour-book" data-home-tone="continue"><FeatureIcon3D icon={BookOpen} /></span>
          <span className="tour-tile tour-audio" data-home-tone="challenge"><FeatureIcon3D icon={Headphones} /></span>
          <span className="tour-tile tour-cup" data-home-tone="points"><FeatureIcon3D icon={Trophy} /></span>
        </>}
        {step === 1 && <div className="tour-paper">
          <div className="tour-paper-title" dir={language === "ar" ? "rtl" : "ltr"}>{t.subject} · {t.lesson}</div>
          <svg viewBox="0 0 240 85" fill="none" strokeLinecap="round">
            <path d="M2 42H238" stroke="#97b3dc" strokeDasharray="4 5" strokeWidth="2" />
            <path className="tour-wave" d="M2 42Q31.5 -28 61 42T120 42T179 42T238 42" pathLength="1" stroke="#2563cf" strokeWidth="5" />
          </svg>
          <strong>v = f λ</strong>
        </div>}
        {step === 2 && <div className="tour-award" data-home-tone="points">
          <FeatureIcon3D icon={Trophy} />
        </div>}
        <div className="tour-buddy"><MutamayizMascot className="size-full" /></div>
        {step === 1 && <div className="tour-voice">{Array.from({length: 17}, (_, i) =>
          <i key={i} style={{height: (20 + Math.abs(Math.sin(i * 4)) * 75) + "%", animationDelay: i * 45 + "ms"}} />)}</div>}
        {step === 2 && correct && <div className="tour-burst">{Array.from({length: 18}, (_, i) =>
          <span key={i} style={{transform: "rotate(" + i * 20 + "deg)"}}><i /></span>)}</div>}
      </div>
    </div>
  );
}

export default function StudentTour({ onFinish, initialLanguage = "ar" }: {
  onFinish: (language: AppLanguage) => void;
  initialLanguage?: AppLanguage;
}) {
  const [language, setLanguage] = useState<AppLanguage>(initialLanguage);
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const swipe = useRef<{x: number; y: number} | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    if (step !== previousStep.current) heading.current?.focus({ preventScroll: true });
    previousStep.current = step;
  }, [step]);
  const ar = language === "ar";
  const t = copy[language];
  const Next = ar ? ArrowLeft : ArrowRight;
  const Back = ar ? ArrowRight : ArrowLeft;
  const last = step === t.titles.length - 1;
  const move = (delta: number) => setStep(current => Math.max(0, Math.min(current + delta, t.titles.length - 1)));

  return (
    <main dir={ar ? "rtl" : "ltr"} lang={language} className="tmz-home student-tour">
      <section className="tour-shell" aria-labelledby="tour-heading">
        <header className="tour-header">
          <div className="tour-logo"><img src="/app-icon-192.png" width="36" height="36" alt="" />{t.brand}</div>
          <button type="button" lang={ar ? "en" : "ar"} dir={ar ? "ltr" : "rtl"} onClick={() => setLanguage(ar ? "en" : "ar")}>
            <Globe2 size={17} aria-hidden="true" />{ar ? "English" : "العربية"}
          </button>
        </header>
        <div className="tour-panel" data-step={step}>
          <div className="tour-art" onTouchStart={e => {
            const point = e.touches[0];
            swipe.current = e.touches.length === 1 ? {x: point.clientX, y: point.clientY} : null;
          }} onTouchCancel={() => { swipe.current = null; }} onTouchEnd={e => {
            const origin = swipe.current;
            swipe.current = null;
            if (!origin || !e.changedTouches.length) return;
            const dx = e.changedTouches[0].clientX - origin.x;
            const dy = e.changedTouches[0].clientY - origin.y;
            if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) move((dx > 0) === ar ? 1 : -1);
          }}>
            <Scene step={step} language={language} correct={answer === 1} />
          </div>
          <div className="tour-content">
            <div className="tour-topline">
              <div className="tour-dots" aria-hidden="true">{t.titles.map((title, i) =>
                <i key={title} className={i === step ? "active" : ""} />)}</div>
              {!last && <button type="button" onClick={() => onFinish(language)}>{t.skip}</button>}
            </div>
            <div className="tour-copy" key={step}>
              <div>
                <h1 id="tour-heading" ref={heading} tabIndex={-1}><span className="sr-only">{step + 1} / 3 </span>{t.titles[step]}</h1>
                <p>{[t.intro, t.study, t.practice][step]}</p>
              </div>
              {last && <div className="tour-quiz" role="group" aria-labelledby="tour-question">
                <p id="tour-question">{t.question}</p>
                <div className="tour-options">{t.answers.map((label, i) => (
                  <button key={i} type="button" aria-pressed={answer === i}
                    data-result={answer === null ? undefined : i === 1 ? "correct" : answer === i ? "wrong" : undefined}
                    onClick={() => setAnswer(i)}>
                    {answer !== null && i === 1 && <Check size={18} aria-hidden="true" />}
                    {answer === 0 && i === 0 && <X size={18} aria-hidden="true" />}{label}
                  </button>
                ))}</div>
                <div role="status">{answer === null ? "" : answer === 1 ? t.correct : t.wrong}</div>
              </div>}
            </div>
            <div className="tour-nav">
              {step > 0 && <button type="button" className="tour-back" aria-label={t.back} onClick={() => move(-1)}><Back size={21} aria-hidden="true" /></button>}
              <button type="button" className="tour-next home-illustrated-card" data-home-tone="league"
                onClick={() => last ? onFinish(language) : move(1)}>
                {last ? t.start : t.next}<Next size={21} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
        <a href="/malazam/" className="tour-library"><LibraryBig size={17} aria-hidden="true" />{t.library}</a>
      </section>
    </main>
  );
}
