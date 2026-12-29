import { useState, type CSSProperties } from "react";
import { Check, ChevronDown, ChevronRight, Eye, EyeOff, BookOpen } from "lucide-react";
import { DIWAN_BOOK_QUESTIONS, questionsForBookPage, questionMatch, type BookQuestion, type HighlightRect } from "@/data/diwanBookQuestions";
import type { AppLanguage } from "@/components/LanguageGate";

const tr=(l:AppLanguage,ar:string,en:string)=>l==="ar"?ar:en;
const colors={
 question:"rgba(250, 204, 21, .36)",
 answer:"rgba(34, 197, 94, .29)",
 related:"rgba(59, 130, 246, .13)"
};
const rectStyle=([x,y,w,h]:HighlightRect):CSSProperties=>({left:x+"%",top:y+"%",width:w+"%",height:h+"%"});
const kindName=(q:BookQuestion,l:AppLanguage)=>({
 theory:tr(l,"حفظيات","Theory"),mcq:tr(l,"اختيار من متعدد","MCQ"),review:tr(l,"أسئلة الفصل","Chapter review"),example:tr(l,"مثال","Example"),problem:tr(l,"مسألة","Problem")
})[q.kind];
const code=(q:BookQuestion)=>q.id.startsWith("M")?"MCQ "+q.id.slice(1):q.id.startsWith("R")?"Review "+q.id.slice(1):q.id.startsWith("E")?"Ex "+q.id.slice(1):q.id;
export function BookQuestionHighlights({question,page,visible,answerShown,onOpen,language:l}:{question:BookQuestion|undefined;page:number;visible:boolean;answerShown:boolean;onOpen:()=>void;language:AppLanguage}){
 const m=question&&questionMatch(question,page);
 if(!visible||!question||!m)return null;
 const anchor=m.topics?.[0]??m.answers[0];
 if(!anchor)return null;
 return <div data-book-question-highlights data-question-id={question.id} data-reference-only={m.related?"true":"false"} className="pointer-events-none absolute inset-0 z-[1]" aria-label={tr(l,"تظليل السؤال والجواب","Question and answer highlights")}>
  {answerShown&&m.answers.map((r,i)=><span key={"answer-"+i} aria-hidden="true" data-highlight-kind={m.related?"related":"answer"} className="absolute rounded-[2px]" style={{...rectStyle(r),background:m.related?colors.related:colors.answer,mixBlendMode:"multiply",...(m.related?{outline:"1px dashed rgba(37, 99, 235, .85)",outlineOffset:"-1px"}:{})}}/>)}
  {m.topics?.map((r,i)=><span key={"topic-"+i} aria-hidden="true" data-highlight-kind="question" className="absolute rounded-[2px]" style={{...rectStyle(r),background:colors.question,mixBlendMode:"multiply"}}/>)}
  <button type="button" data-question-anchor aria-label={tr(l,"عرض السؤال ","Open question ")+code(question)} title={question.question} onClick={onOpen} className="pointer-events-auto absolute z-[2] flex min-h-6 items-center rounded-r-md border border-amber-500 bg-amber-200 px-1.5 text-[10px] font-black leading-4 text-amber-950 shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 sm:min-h-7 sm:text-xs" style={{left:0,top:Math.max(1,Math.min(anchor[1],94))+"%"}} dir="ltr">{code(question)}</button>
 </div>;
}

export function BookQuestionReview({page,question,language:l,visible,answerShown,onAnswerToggle,onToggle,onSelect,onJump,onLocate}:{page:number;question:BookQuestion|undefined;language:AppLanguage;visible:boolean;answerShown:boolean;onAnswerToggle:()=>void;onToggle:()=>void;onSelect:(id:string)=>void;onJump:(page:number,id:string)=>void;onLocate:()=>void}){
 const questions=questionsForBookPage(page);
 const [expanded,setExpanded]=useState(true);
 const m=question&&questionMatch(question,page);
 const current=question&&m?question:undefined;
 const switchQuestion=(id:string)=>onSelect(id);
 return <section data-book-question-review className="min-w-0 scroll-mt-4 rounded-[1.4rem] border border-border bg-card p-3 sm:p-4">
  <div className="flex items-start justify-between gap-2">
   <div className="min-w-0">
    <h3 className="flex items-center gap-2 text-base font-black"><BookOpen aria-hidden="true" className="size-5 shrink-0 text-primary"/>{tr(l,"أسئلة وأجوبة ديوان","Diwan Q&A")}</h3>
    <p className="mt-1 text-xs text-muted-foreground">{tr(l,"ملزمة الفصل الرابع · 78 سؤالاً وتمريناً","Chapter 4 booklet · 78 questions & exercises")}</p>
   </div>
   <button type="button" onClick={()=>setExpanded(v=>!v)} aria-label={tr(l,expanded?"طي الأسئلة":"فتح الأسئلة",expanded?"Collapse questions":"Expand questions")} aria-expanded={expanded} className="grid size-11 shrink-0 place-items-center rounded-xl border border-border hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><ChevronDown className={"size-4 transition-transform "+(expanded?"":"-rotate-90")}/></button>
  </div>
  {expanded&&<div className="mt-3 space-y-3">
   <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
    <span className="flex items-center gap-1.5"><span className="size-3.5 rounded-sm border border-amber-400 bg-amber-300/60"/>{tr(l,"السؤال / الموضوع","Question / topic")}</span>
    <span className="flex items-center gap-1.5"><span className="size-3.5 rounded-sm border border-emerald-500 bg-emerald-400/40"/>{tr(l,"نص الجواب","Answer text")}</span>
    <span className="flex items-center gap-1.5"><span className="size-3.5 rounded-sm border border-dashed border-blue-500 bg-blue-400/15"/>{tr(l,"قانون أو مرجع فقط","Formula / reference only")}</span>
   </div>
   <button type="button" aria-pressed={visible} onClick={onToggle} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 text-xs font-bold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><span>{visible?tr(l,"إخفاء التظليل من الكتاب","Hide book highlights"):tr(l,"إظهار التظليل على الكتاب","Show book highlights")}</span>{visible?<Eye className="size-4"/>:<EyeOff className="size-4"/>}</button>
   {questions.length>0?<><div className="flex items-center justify-between text-xs text-muted-foreground"><span>{tr(l,"أسئلة مرتبطة بهذه الصفحة","Questions linked to this page")}</span><bdi>{questions.length}</bdi></div>
    <div role="group" aria-label={tr(l,"اختر سؤالاً","Select a question")} className="flex flex-wrap gap-1.5">{questions.map(q=><button type="button" key={q.id} aria-label={code(q)+" · "+q.question} aria-pressed={current?.id===q.id} onClick={()=>switchQuestion(q.id)} className={"min-h-10 rounded-lg border px-2.5 text-xs font-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 "+(current?.id===q.id?"border-amber-500 bg-amber-200 text-amber-950 dark:bg-amber-900 dark:text-amber-100":"border-border bg-background text-foreground hover:border-amber-400")} dir="ltr">{code(q)}</button>)}</div>
    {current&&<article key={current.id} data-book-question-card data-question-id={current.id} className="space-y-2">
     <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-medium text-muted-foreground"><span>{kindName(current,l)} · <bdi>{code(current)}</bdi></span><span>{tr(l,"صفحة الملزمة","Booklet p.")} <bdi>{current.sourcePages}</bdi></span></div>
     <div className="rounded-xl border border-amber-500/40 bg-amber-100 p-3 text-amber-950 dark:bg-amber-950/50 dark:text-amber-100"><div className="mb-1 text-xs font-black text-amber-800 dark:text-amber-300">{tr(l,"السؤال","Question")}</div><p dir="ltr" className="text-left text-sm font-bold leading-relaxed">{current.question}</p>
      {current.options&&<div dir="ltr" className="mt-2 space-y-1.5 text-left">{current.options.map((option,i)=><div key={i} className={"flex items-start gap-2 rounded-lg px-2 py-1.5 text-xs leading-relaxed "+(answerShown&&i===current.correctIndex?"bg-emerald-100 font-semibold text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100":"bg-white/45 dark:bg-black/10")}><bdi className="shrink-0 font-bold">{String.fromCharCode(65+i)}.</bdi><span className="flex-1">{option}</span>{answerShown&&i===current.correctIndex&&<Check className="size-4 shrink-0"/>}</div>)}</div>}
     </div>
     <div className="rounded-xl border border-emerald-500/40 bg-emerald-100 p-3 text-emerald-950 dark:bg-emerald-950/45 dark:text-emerald-100">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-black text-emerald-800 dark:text-emerald-300">{tr(l,"الجواب","Answer")}</span><button type="button" onClick={onAnswerToggle} aria-expanded={answerShown} className="flex min-h-9 items-center gap-1.5 rounded-md px-2 text-xs font-bold text-emerald-800 hover:bg-emerald-200 dark:text-emerald-200 dark:hover:bg-emerald-900">{answerShown?<EyeOff className="size-3.5"/>:<Eye className="size-3.5"/>}{answerShown?tr(l,"إخفاء","Hide"):tr(l,"إظهار","Reveal")}</button></div>
      {answerShown?<p dir="ltr" data-qa-answer className="whitespace-pre-line text-left text-sm font-medium leading-relaxed">{current.answer}</p>:<p className="text-xs">{tr(l,"جاوب بنفسك ثم اضغط إظهار للتأكد.","Try answering, then reveal to check.")}</p>}
     </div>
     {current.note&&answerShown&&<div className="rounded-lg border border-border bg-background p-2.5 text-xs leading-relaxed"><strong>{tr(l,"ملاحظة على المصدر:","Source note:")}</strong><p dir="ltr" className="mt-1 text-left">{current.note}</p></div>}
     <button type="button" onClick={onLocate} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/5 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"><BookOpen className="size-4"/>{tr(l,"شاهد موضع التظليل في الكتاب","Locate highlights in the book")}</button>
     <div className="space-y-1.5 text-xs text-muted-foreground">
      <p>{m?.related?tr(l,"الإطار الأزرق المتقطع يحدد القانون أو المفهوم المرتبط فقط؛ نص السؤال أو المسألة في ملزمة ديوان، وليس مطبوعاً حرفياً هنا.","The dashed blue reference marks only the applicable formula or concept. The question or problem is in Diwan's booklet, not printed verbatim here."):tr(l,"الأخضر يحدد النص المرتبط بالإجابة. العلامة الصفراء تربط السؤال بموضعه حتى لو لم يرد بصيغته في الكتاب.","Green marks the corresponding answer text. The yellow marker links the question to its topic, even when not printed verbatim in the book.")}</p>
      {current.matches.length>1&&<div className="flex flex-wrap gap-1.5">{current.matches.map(match=><button key={match.page} type="button" aria-current={match.page===page?"page":undefined} onClick={()=>onJump(match.page,current.id)} className={"inline-flex min-h-10 items-center gap-1 rounded-md border px-2 font-bold "+(match.page===page?"border-emerald-500 bg-emerald-500/10 text-foreground":"border-border bg-background hover:bg-accent")}><bdi>{tr(l,"ص","p.")} {match.page}</bdi>{match.page!==page&&<ChevronRight className="size-3"/>}</button>)}</div>}
     </div>
    </article>}
   </>:<div className="rounded-xl border border-dashed border-border bg-background p-3 text-xs leading-relaxed text-muted-foreground">{tr(l,"لا توجد أسئلة مرتبطة مباشرة بهذه الصفحة. انتقل إلى صفحة أخرى أو استخدم فهرس الأسئلة أدناه.","No questions are linked directly to this page. Choose another page or use the question index below.")}</div>}
   <label className="block text-xs font-bold">{tr(l,"فهرس جميع الأسئلة","All questions index")}
    <select aria-label={tr(l,"فهرس جميع الأسئلة","All questions index")} value={current?.id??""} onChange={e=>{const q=DIWAN_BOOK_QUESTIONS.find(v=>v.id===e.target.value);if(q)onJump(q.matches[0].page,q.id);}} className="mt-1 h-11 w-full min-w-0 rounded-xl border border-border bg-background px-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
     <option value="">{tr(l,"اختر سؤالاً من الـ78","Choose one of 78 questions")}</option>
     {(["theory","mcq","review","example","problem"] as const).map(kind=><optgroup key={kind} label={kindName(DIWAN_BOOK_QUESTIONS.find(q=>q.kind===kind)!,l)}>{DIWAN_BOOK_QUESTIONS.filter(q=>q.kind===kind).map(q=><option value={q.id} key={q.id}>{code(q)} · {q.question}</option>)}</optgroup>)}
    </select>
   </label>
  </div>}
 </section>;
}
