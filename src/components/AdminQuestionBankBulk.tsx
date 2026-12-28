import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { missionsData } from "@/data/missions";
import { Button } from "./ui/button";
import type { AppLanguage } from "./LanguageGate";
import { addQuestionBankSet, listQuestionBankSets, questionBankQueryKey, type QuestionBankSubject } from "@/lib/questionBankPdfs";
import { parseStoredTopicZip, type TopicIndex, type BulkTopicPack, type BulkSubject } from "@/lib/questionBankBulk";

const topicIndex:TopicIndex=Object.fromEntries(Object.entries(missionsData).flatMap(([subject,entry])=>entry.chapters.flatMap(chapter=>chapter.topics.map(topic=>[topic.key,{subject:subject as BulkSubject,chapterKey:chapter.key,ar:topic.ar,en:topic.en}]))));
type Result = { title:string; status:"added"|"existing"|"failed"; reason?:string };
export default function AdminQuestionBankBulk({language}:{language:AppLanguage}){
 const ar=language==="ar", client=useQueryClient();
 const [packs,setPacks]=useState<BulkTopicPack[]>([]),[file,setFile]=useState(""),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[publish,setPublish]=useState(false),[results,setResults]=useState<Result[]>([]),[error,setError]=useState("");
 const active=useRef(false);
 const load=async (archive:File)=>{
   setLoading(true);setError("");setPacks([]);setResults([]);setFile(archive.name);
   try{setPacks(await parseStoredTopicZip(archive,topicIndex));}
   catch(e){setError(e instanceof Error?e.message:"invalid_archive");}
   finally{setLoading(false);}
 };
 const go=async()=>{
   if(active.current||!packs.length)return;
   active.current=true;setBusy(true);setError("");setResults([]);
   try{
     // Re-read catalogue at the start. Exact identifiers make a lost-response
     // retry idempotent. Never overwrite or remove an existing completed set.
     const previous=await listQuestionBankSets(false);
     const ids=new Map(previous.map(p=>[p.id,p]));
     const titleKeys=new Set(previous.map(p=>p.subject+"\0"+(p.chapter_key??"")+"\0"+p.title.trim().toLowerCase()));
     let cursor=0;
     const worker=async()=>{
       while(cursor<packs.length){
         const p=packs[cursor++];
         const key=p.subject+"\0"+p.chapterKey+"\0"+p.title.trim().toLowerCase();
         let result:Result;
         if(ids.has(p.id)||titleKeys.has(key))result={title:p.title,status:"existing"};
         else{
           try{
             await addQuestionBankSet({id:p.id,title:p.title,subject:p.subject as QuestionBankSubject,chapter_key:p.chapterKey,is_published:publish},{questions:p.questions,answers:p.answers});
             titleKeys.add(key);result={title:p.title,status:"added"};
           }catch(e){result={title:p.title,status:"failed",reason:e instanceof Error?e.message:"upload_failed"};}
         }
         setResults(prev=>[...prev,result]);
       }
     };
     // Bounded concurrency. Each item independently checks/commits both PDFs.
     await Promise.all(Array.from({length:Math.min(6,packs.length)},worker));
     await client.invalidateQueries({queryKey:questionBankQueryKey});
     toast.success(ar?"انتهت دفعة الرفع. راجع الملخص.":"Batch finished. Review the summary.");
   }catch(e){setError(e instanceof Error?e.message:"catalogue_unavailable");}
   finally{active.current=false;setBusy(false);}
 };
 const count=(status:Result["status"])=>results.filter(x=>x.status===status).length;
 const bySubject=Object.entries(packs.reduce<Record<string,number>>((m,p)=>{m[p.subject]=(m[p.subject]??0)+1;return m;},{}));
 return <section className="rounded-3xl border border-border bg-card p-4 sm:p-5 space-y-3" aria-label={ar?"رفع جماعي للامتحانات":"Bulk topic exam import"}>
   <h3 className="font-black text-lg">{ar?"رفع جماعي للامتحانات":"Bulk topic exam import"}</h3>
   <p className="text-sm text-muted-foreground">{ar?"اختَر ملف ZIP من نوع STORE يحتوي مسارات PDFs/المادة/المنهج/الموضوع/questions.pdf و answers.pdf. يتم التحقق من تطابق الموضوع والفصل ووجود الملفين، بدون استبدال الامتحانات الموجودة.":"Choose a stored ZIP with PDFs/subject/track/topic/questions.pdf and answers.pdf. Each pair is checked against the checklist; existing sets are not overwritten."}</p>
   <label className="block text-sm font-bold">{ar?"ملف الدفعة ZIP":"Batch ZIP file"}
     <input aria-label="Batch ZIP file" type="file" accept=".zip,application/zip" disabled={busy||loading} onChange={e=>{const f=e.target.files?.[0];if(f)void load(f);}} className="block w-full mt-2" />
   </label>
   {loading&&<p role="status">{ar?"دا نتحقق من الملفات…":"Checking archive…"}</p>}
   {file&&<p className="text-sm break-all">{file}</p>}
   {error&&<p role="alert" className="text-destructive">{ar?"تعذّر تجهيز الدفعة: ":"Batch error: "}{error}</p>}
   {packs.length>0&&<>
     <p role="status" className="font-bold">{ar?"المجموعات الجاهزة: ":"Validated pairs: "}{packs.length}</p>
     <p className="text-sm">{bySubject.map(([s,n])=>`${s}: ${n}`).join(" · ")}</p>
     <label className="flex gap-2 items-center text-sm">
       <input type="checkbox" aria-label="Publish imported pairs" disabled={busy} checked={publish} onChange={e=>setPublish(e.target.checked)} className="size-5"/>
       {ar?"انشر الملفات الجديدة للطلاب بعد نجاح الرفع":"Publish new pairs to students after successful upload"}
     </label>
     <Button type="button" disabled={busy||loading} onClick={()=>void go()}>{busy?(ar?"دا نرفع…":"Uploading…"):(ar?"ابدأ رفع الدفعة":"Start batch upload")}</Button>
     <p role="status" aria-label="Batch upload progress" className="text-sm font-bold">{results.length}/{packs.length} | {ar?"مضافة":"Added"}: {count("added")} | {ar?"موجودة":"Existing"}: {count("existing")} | {ar?"فشلت":"Failed"}: {count("failed")}</p>
     {!busy&&results.length>0&&<p className="text-sm">{ar?"اكتملت المحاولة؛ تقدر تعيد الرفع للمجموعات الفاشلة دون تكرار المكتملة.":"Batch attempt finished. Re-run to retry failed pairs without duplicating completed pairs."}</p>}
     {results.some(x=>x.status==="failed")&&<details><summary>{ar?"تفاصيل الفشل":"Failed items"}</summary><ul className="max-h-48 overflow-auto text-xs">{results.filter(x=>x.status==="failed").map((r,i)=><li key={i}>{r.title}: {r.reason}</li>)}</ul></details>}
   </>}
 </section>
}
