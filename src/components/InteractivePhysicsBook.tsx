import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Loader2, MousePointerClick, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { AppLanguage } from "@/components/LanguageGate";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import FeatureIcon3D from "@/components/ui/FeatureIcon3D";
import { BOOK_DIAGRAMS, BOOK_FIRST_PAGE, BOOK_LAST_PAGE, BOOK_PAGE_COUNT, BOOK_PAGES, figuresForPage, lessonRange, type BookDiagram } from "@/data/interactivePhysicsBook";
import PhysicsBookDiagram from "@/components/PhysicsBookDiagram";
import { BookQuestionHighlights, BookQuestionReview } from "@/components/PhysicsBookQuestionReview";
import { DIWAN_BOOK_QUESTIONS, questionsForBookPage } from "@/data/diwanBookQuestions";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const control = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-bold hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-40";
const labels = {
 ar:{title:"الكتاب التفاعلي",sub:"الفيزياء · الفصل الرابع · الموجات الكهرومغناطيسية",original:"صفحة الكتاب الأصلية",model:"الرسم التفاعلي",page:"الصفحة",prev:"الصفحة السابقة",next:"الصفحة التالية",zoomIn:"تكبير",zoomOut:"تصغير",loading:"جاري عرض صفحة الكتاب…",failed:"تعذّر فتح الكتاب أو الصفحة. جرّب مرة ثانية.",retry:"إعادة المحاولة",figures:"رسومات هذه الصفحة",choose:"اضغط على أي رسم في صفحة الكتاب أو اختره من القائمة لتشغيل نموذج 2D.",noFig:"لا توجد رسومات مرقّمة في هذه الصفحة. يمكنك الاستمرار بالقراءة أو الانتقال لصفحة أخرى.",reference:"المحتوى الإنجليزي من الكتاب المرفق؛ النماذج التفاعلية تمثيل توضيحي ثنائي الأبعاد وليست قياسات مخبرية.",reset:"إعادة ضبط الرسم",lesson:"صفحات المحاضرة",all:"كل صفحات الفصل",hide:"إخفاء علامات الرسومات",show:"إظهار علامات الرسومات",calculator:"جرّب حاسبة طول الهوائي (الشكلان 13 و14)"},
 en:{title:"Interactive Book",sub:"Physics · Chapter 4 · Electromagnetic Waves",original:"Original textbook page",model:"Interactive diagram",page:"Page",prev:"Previous page",next:"Next page",zoomIn:"Zoom in",zoomOut:"Zoom out",loading:"Rendering textbook page…",failed:"Could not open the book or page. Try again.",retry:"Retry",figures:"Diagrams on this page",choose:"Tap any diagram on the book page or select it below to explore its 2D model.",noFig:"This page has no numbered diagram. Continue reading or choose another page.",reference:"English content is from your supplied textbook. Interactive 2D models are explanatory, not laboratory measurements.",reset:"Reset diagram",lesson:"Lecture pages",all:"All chapter pages",hide:"Hide diagram markers",show:"Show diagram markers",calculator:"Try the antenna length calculator (Figures 13 and 14)"}
};

export default function InteractivePhysicsBook({language,lectureNumber,onClose}:{language:AppLanguage;lectureNumber:number;onClose:()=>void}) {
 const t=labels[language],isAr=language==="ar",range=lessonRange(lectureNumber);
 const first=Math.max(range[0],133);
 const [pdf,setPdf]=useState<PDFDocumentProxy|null>(null);
 const [page,setPage]=useState(first);
 const [selected,setSelected]=useState<number|null>(()=>figuresForPage(first)[0]?.id??null);
 const [zoom,setZoom]=useState(1);
 const [showMarkers,setShowMarkers]=useState(true);
 const [questionId,setQuestionId]=useState<string|null>(()=>questionsForBookPage(first)[0]?.id??null);
 const [showHighlights,setShowHighlights]=useState(true);
 const [answerShown,setAnswerShown]=useState(true);
 const [panel,setPanel]=useState<"questions"|"diagram">("questions");
 const question=DIWAN_BOOK_QUESTIONS.find(q=>q.id===questionId);
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState(false);
 const [loadAttempt,setLoadAttempt]=useState(0);
 const [renderAttempt,setRenderAttempt]=useState(0);
 const [modelKey,setModelKey]=useState(0);
 const canvas=useRef<HTMLCanvasElement>(null), scroll=useRef<HTMLDivElement>(null), model=useRef<HTMLElement>(null), paperScroll=useRef<HTMLDivElement>(null), review=useRef<HTMLDivElement>(null);
 const figures=figuresForPage(page);
 const questionCount=questionsForBookPage(page).length;
 const figure=selected===null?undefined:BOOK_DIAGRAMS.find(f=>f.id===selected);
 const pageInfo=BOOK_PAGES[page-BOOK_FIRST_PAGE];
 const Previous=isAr?ChevronRight:ChevronLeft, Next=isAr?ChevronLeft:ChevronRight;
 useEffect(()=>{
   let active=true;
   let task:ReturnType<typeof pdfjs.getDocument>|undefined;
   setBusy(true);setError(false);setPdf(null);
   void (async()=>{
     // Load the exact source from a Vite-managed lazy chunk, not a hosting-specific static URL.
     const {default:encoded}=await import("@/assets/interactive-books/physics-ch4-dhs.txt?raw");
     const binary=atob(encoded.trim());
     const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
     if(!active)return;
     task=pdfjs.getDocument({data:bytes,useSystemFonts:true});
     const doc=await task.promise;
     if(!active)return;
     if(doc.numPages!==BOOK_PAGE_COUNT) throw Error("Incorrect source page count");
     setPdf(doc);
   })().catch(()=>{if(active){setError(true);setBusy(false);}});
   return ()=>{active=false;void task?.destroy().catch(()=>{});};
 },[loadAttempt]);
 useEffect(()=>{
   if(!pdf||!canvas.current)return;
   let active=true;
   let task:ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]>|undefined;
   setBusy(true);setError(false);
   void pdf.getPage(page-BOOK_FIRST_PAGE+1).then(p=>{
     if(!active||!canvas.current)return;
     // Keep the source page vector rendering sharp at mobile zoom while retaining a fixed aspect ratio.
     const viewport=p.getViewport({scale:2.2});
     const node=canvas.current;
     node.width=Math.ceil(viewport.width);
     node.height=Math.ceil(viewport.height);
     task=p.render({canvas:node,viewport});
     return task.promise;
   }).then(()=>{if(active)setBusy(false);}).catch((err)=>{
     if(active&&err?.name!=="RenderingCancelledException"){setError(true);setBusy(false);}
   });
   return ()=>{active=false;task?.cancel();};
 },[pdf,page,renderAttempt]);
 function goTo(next:number, figureId?:number, nextQuestionId?:string){
   if(!Number.isInteger(next)||next<BOOK_FIRST_PAGE||next>BOOK_LAST_PAGE)return;
   if(next!==page){setBusy(true);setError(false);}
   setPage(next);setSelected(figureId??figuresForPage(next)[0]?.id??null);setZoom(1);
   setQuestionId(nextQuestionId??questionsForBookPage(next)[0]?.id??null);setAnswerShown(true);
   paperScroll.current?.scrollTo({top:0,left:0,behavior:"auto"});
   scroll.current?.scrollTo({top:0,behavior:"auto"});
 }
 function choose(f:BookDiagram) {
   setSelected(f.id);setModelKey(k=>k+1);setPanel("diagram");
   // On narrow screens, bring the activated diagram into view rather than leaving it below a full A4 page.
   if(window.matchMedia("(max-width: 767px)").matches)requestAnimationFrame(()=>model.current?.scrollIntoView({block:"start",behavior:"auto"}));
 }
 function openReview(){
   setPanel("questions");
   if(window.matchMedia("(max-width: 767px)").matches)requestAnimationFrame(()=>review.current?.scrollIntoView({block:"start",behavior:"auto"}));
 }
 function locateQuestion(){
   setShowHighlights(true);
   requestAnimationFrame(()=>paperScroll.current?.querySelector("[data-question-anchor]")?.scrollIntoView({block:"center",inline:"nearest",behavior:"smooth"}));
 }
 function selectQuestion(id:string){setQuestionId(id);setAnswerShown(true);setShowHighlights(true);}
 function jumpQuestion(targetPage:number,id:string){goTo(targetPage,undefined,id);setShowHighlights(true);setPanel("questions");}
 const retry=()=>{setBusy(true);setError(false);if(pdf)setRenderAttempt(n=>n+1);else setLoadAttempt(n=>n+1);};
 return <Dialog open onOpenChange={open=>{if(!open)onClose();}}>
   <DialogContent dir={isAr?"rtl":"ltr"} aria-describedby={undefined} className="z-[120] flex h-[96dvh] max-h-[96dvh] w-[96vw] max-w-6xl flex-col gap-0 overflow-hidden rounded-2xl border-border bg-background p-0 sm:rounded-3xl">
    <div className="shrink-0 border-b border-border bg-card p-3 pr-12 sm:p-4 sm:pr-12">
      <div className="flex items-center gap-3">
        <div data-home-tone="continue" className="w-11 shrink-0"><FeatureIcon3D icon={BookOpen}/></div>
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-lg font-black leading-tight sm:text-xl">{t.title}</DialogTitle>
          <p className="mt-1 truncate text-xs font-semibold text-muted-foreground">{t.sub}</p>
        </div>
        <span className="hidden shrink-0 rounded-full border border-border px-3 py-1 text-xs font-bold sm:block" dir="ltr">18 pages · 29 figures · 78 Q&A</span>
      </div>
    </div>
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border bg-card px-2 py-2 sm:gap-2 sm:px-4">
      <button type="button" aria-label={t.prev} className={control+" size-11 px-0"} disabled={page<=BOOK_FIRST_PAGE} onClick={()=>goTo(page-1)}><Previous className="size-5"/></button>
      <label className="min-w-0 flex-1">
       <span className="sr-only">{t.page}</span>
       <select aria-label={t.page} value={page} onChange={e=>goTo(Number(e.target.value))} className="h-11 w-full min-w-0 rounded-xl border border-border bg-background px-2 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {BOOK_PAGES.map(p=><option value={p.page} key={p.page}>{p.page} · {p[language]}</option>)}
       </select>
      </label>
      <button type="button" aria-label={t.next} className={control+" size-11 px-0"} disabled={page>=BOOK_LAST_PAGE} onClick={()=>goTo(page+1)}><Next className="size-5"/></button>
      <button type="button" aria-label={t.zoomOut} title={t.zoomOut} className={control+" size-11 px-0"} disabled={zoom<=1} onClick={()=>setZoom(z=>Math.max(1,z-.25))}><ZoomOut className="size-4"/></button>
      <button type="button" aria-label={t.zoomIn} title={t.zoomIn} className={control+" size-11 px-0"} disabled={zoom>=2} onClick={()=>setZoom(z=>Math.min(2,z+.25))}><ZoomIn className="size-4"/></button>
      <button type="button" onClick={()=>goTo(first)} className={control+" hidden sm:inline-flex"}><span>{t.lesson}</span><bdi>{range[0]}–{range[1]}</bdi></button>
    </div>
    <div ref={scroll} className="min-h-0 flex-1 overflow-auto overscroll-contain bg-background">
      <div className="grid min-w-0 gap-4 p-3 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-start md:gap-5 md:p-5">
        <section className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="font-black">{t.original} <bdi className="text-primary">{page}</bdi></h2><p className="mt-0.5 text-xs text-muted-foreground">{pageInfo?.[language]}</p></div>
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary"><bdi>{page-BOOK_FIRST_PAGE+1}/{BOOK_PAGE_COUNT}</bdi></span>
          </div>
          <div className="relative overflow-hidden rounded-xl border border-border bg-muted/40">
            <div ref={paperScroll} className="max-w-full overflow-x-auto rounded-xl p-1.5 sm:p-2" dir="ltr" aria-busy={busy}>
              <div className="relative mx-auto bg-white shadow-sm" style={{width:(zoom*100)+"%",aspectRatio:"595.276 / 841.89"}}>
                <canvas key={page+"-"+renderAttempt} ref={canvas} aria-label={"Original textbook page "+page+": "+pageInfo?.en} className={"absolute inset-0 block h-full w-full "+(busy||error?"invisible":"visible")}/>
                {!busy&&!error&&showMarkers&&figures.map(f=>{
                   const [left,top,width,height]=f.rect;
                   const active=selected===f.id;
                   return <button type="button" key={f.id} aria-label={"Figure "+f.id+" — "+f[language]} title={"Figure "+f.id+" — "+f[language]} aria-pressed={active} onClick={()=>choose(f)} className={"group absolute rounded-md border-2 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-400 "+(active?"border-sky-500 bg-sky-400/5":"border-sky-500/70 hover:bg-sky-400/15 hover:border-sky-600")} style={{left:left+"%",top:top+"%",width:width+"%",height:height+"%"}}>
                     <span className="absolute -left-1 -top-1 flex items-center gap-1 rounded-md bg-[#123a69] px-1.5 py-0.5 text-[10px] font-black leading-4 text-white shadow"><MousePointerClick className="size-3"/>F{f.id}</span>
                   </button>;
                })}
                {!busy&&!error&&<BookQuestionHighlights question={question} page={page} visible={showHighlights} answerShown={answerShown} onOpen={openReview} language={language}/>}
                {busy&&!error&&<div role="status" className="absolute inset-0 grid place-items-center bg-card"><div className="flex items-center gap-2 p-3 text-center text-sm text-muted-foreground"><Loader2 className="size-5 animate-spin"/>{t.loading}</div></div>}
                {error&&<div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card p-4 text-center"><p className="text-sm text-destructive">{t.failed}</p><button className={control} type="button" onClick={retry}>{t.retry}</button></div>}
              </div>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">{isAr?"صفحات المحاضرة":"Lecture range"} <bdi>{range[0]}–{range[1]}</bdi></span>
            {questionCount>0&&<button type="button" onClick={openReview} className="min-h-11 rounded-lg px-2 text-xs font-bold text-amber-700 hover:bg-amber-500/10 dark:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">{isAr?"أسئلة الصفحة":"Page Q&A"} · {questionCount}</button>}
            <button type="button" onClick={()=>setShowMarkers(v=>!v)} className="min-h-11 rounded-lg px-2 text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-pressed={showMarkers}>{showMarkers?t.hide:t.show}</button>
          </div>
          {figures.length>0&&<div className="mt-1 space-y-2">
            <h3 className="text-sm font-bold">{t.figures}</h3>
            <div className="grid gap-2 sm:grid-cols-2">{figures.map(f=><button type="button" key={f.id} onClick={()=>choose(f)} aria-pressed={selected===f.id} className={"flex min-h-12 items-center gap-2 rounded-xl border p-2.5 text-start text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary "+(selected===f.id?"border-primary bg-primary/10":"border-border bg-card hover:bg-accent")}>
             <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-xs font-black text-primary" dir="ltr">F{f.id}</span><span className="min-w-0">{f[language]}</span>
            </button>)}</div>
          </div>}
          {page===139&&<button type="button" className={control+" mt-2 w-full"} onClick={()=>choose(BOOK_DIAGRAMS.find(f=>f.id===13)!)}>{t.calculator}</button>}
        </section>
        <div ref={review} className="min-w-0 scroll-mt-4 space-y-3 md:sticky md:top-0">
         <div role="group" aria-label={isAr?"محتوى الصفحة التفاعلي":"Interactive page content"} className="flex rounded-xl border border-border bg-card p-1">
          <button type="button" aria-pressed={panel==="questions"} onClick={()=>setPanel("questions")} className={"min-h-11 flex-1 rounded-lg px-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm "+(panel==="questions"?"bg-primary text-primary-foreground":"hover:bg-accent")}>{isAr?"الأسئلة والأجوبة":"Questions & answers"}</button>
          <button type="button" aria-pressed={panel==="diagram"} onClick={()=>setPanel("diagram")} className={"min-h-11 flex-1 rounded-lg px-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:text-sm "+(panel==="diagram"?"bg-primary text-primary-foreground":"hover:bg-accent")}>{t.model}</button>
         </div>
         {panel==="questions"?<BookQuestionReview page={page} question={question} language={language} visible={showHighlights} answerShown={answerShown} onAnswerToggle={()=>setAnswerShown(v=>!v)} onToggle={()=>setShowHighlights(v=>!v)} onSelect={selectQuestion} onJump={jumpQuestion} onLocate={locateQuestion}/>:<section ref={model} className="min-w-0 scroll-mt-4 rounded-[1.4rem] border border-border bg-card p-3 sm:p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-primary">{t.model}</p>
              {figure&&<span dir="ltr" className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">Figure {figure.id}</span>}
            </div>
            {figure&&<h3 className="mt-1 text-base font-black leading-snug sm:text-lg">{figure[language]}</h3>}</div>
            {figure&&<button type="button" className={control+" size-11 shrink-0 px-0"} aria-label={t.reset} title={t.reset} onClick={()=>setModelKey(k=>k+1)}><RotateCcw className="size-4"/></button>}
          </div>
          {figure?<PhysicsBookDiagram key={figure.id+"-"+modelKey} figure={figure} language={language}/>:<div className="grid min-h-36 place-items-center rounded-xl border border-dashed border-border bg-background p-4 text-center text-sm text-muted-foreground">
            <div><MousePointerClick className="mx-auto mb-2 size-8 text-primary"/><p>{figures.length?t.choose:t.noFig}</p></div>
          </div>}
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{t.reference}</p>
        </section>}
        </div>
      </div>
    </div>
   </DialogContent>
 </Dialog>;
}

