import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { courseCatalog, availableEntries, type Done, type Plan, type Source, type Curriculum } from "./course-exam-catalog.ts";
type Kind="questions"|"answers";
export function courseBotDb(db:SupabaseClient){
  async function linked(telegramId:number):Promise<string|null>{
    const {data,error}=await db.from("telegram_verifications").select("user_id").eq("telegram_user_id",telegramId).eq("verified",true).maybeSingle();
    if(error)throw Error("course_link_lookup_failed");return data?.user_id??null;
  }
  // Stable pagination: do not silently drop exams when the catalog grows past PostgREST's row cap.
  async function all(q:()=>any,ordering="id"){
    const result:any[]=[];const size=200;
    for(let start=0;;start+=size){
      const {data,error}=await q().order(ordering,{ascending:true}).range(start,start+size-1);
      if(error)throw Error("course_catalog_failed");
      result.push(...(data??[]));if((data?.length??0)<size)return result;
    }
  }
  async function load(telegramId:number){
    const uid=await linked(telegramId);
    if(!uid)return {linked:false,plan:null,entries:[]};
    const [plan,packs,exams,packDone,examDone]=await Promise.all([
      db.from("course_exam_plans").select("exam_mode,free_curriculum,custom_exams").eq("user_id",uid).maybeSingle(),
      all(()=>db.from("question_bank_pdfs").select("id,subject,chapter_key,title,created_at,is_published").eq("is_published",true)),
      all(()=>db.from("course_exams").select("id,course_id,chapter,title,created_at")),
      all(()=>db.from("course_pack_completions").select("pack_id,subject,completed_at").eq("user_id",uid),"pack_id"),
      all(()=>db.from("course_exam_completions").select("exam_id,course_id,completed_at").eq("user_id",uid),"exam_id")
    ]);
    if(plan.error)throw Error("course_plan_failed");
    const completed:Done[]=[...packDone.map(p=>({id:p.pack_id,subject:p.subject,source:"p" as const,completedAt:p.completed_at})),...examDone.map(e=>({id:e.exam_id,subject:e.course_id,source:"g" as const,completedAt:e.completed_at}))];
    return {linked:true,plan:plan.data as Plan,entries:availableEntries(courseCatalog(packs,exams),completed,plan.data as Plan)};
  }
  async function chooseFree(telegramId:number, curriculum:Curriculum){
    const {data,error}=await db.rpc("telegram_course_set_free",{p_telegram:telegramId,p_curriculum:curriculum});
    if(error)throw Error("course_mode_failed");return data===true;
  }
  async function complete(telegramId:number,source:Source,id:string){
    const current=await load(telegramId);const exam=current.entries.find(e=>e.source===source&&e.id===id);
    if(!exam||!["available","completed"].includes(exam.status))return false;
    const {data,error}=await db.rpc("telegram_course_complete",{p_telegram:telegramId,p_source:source,p_id:id});
    if(error)throw Error("course_completion_failed");return data===true;
  }
  async function file(telegramId:number,source:Source,id:string,kind:Kind){
    // Never sign an answer unless a current linked student's completion exists.
    const view=await load(telegramId);const item=view.entries.find(e=>e.source===source&&e.id===id);
    if(!item||(kind==="answers"?item.status!=="completed":!["completed","available"].includes(item.status)))return null;
    let bucket:string,path:string;
    if(source==="p"){
      const {data,error}=await db.from("question_bank_pdfs").select("id").eq("id",id).eq("is_published",true).maybeSingle();
      if(error||!data)return null;
      bucket="question-bank-pdfs";path=id+"/"+kind+".pdf";
    }else{
      const field=kind==="answers"?"answer_path":"exam_path";
      const {data,error}=await db.from("course_exams").select(field).eq("id",id).maybeSingle();
      if(error||!data)return null;
      path=(data as Record<string,string|null>)[field]??"";bucket="course-exams";
      if(!path)return null;
    }
    const {data,error}=await db.storage.from(bucket).createSignedUrl(path,600);
    if(error||!data?.signedUrl)return null;
    return data.signedUrl;
  }
  return {load,chooseFree,complete,file};
}
