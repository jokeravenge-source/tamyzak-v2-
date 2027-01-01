import { courseCatalog, SUBJECTS } from "./course-exam-catalog.ts";
import type { InlineItem, InlineKind, InlineSearch } from "./inline-search.ts";
type Ref={kind:InlineKind;id:string};
// A narrow structural dependency keeps this module testable in Node without
// importing a Deno URL or giving the search access to other database operations.
type CatalogQuery = {
  eq(column:string,value:string|boolean):CatalogQuery;
  order(column:string,options:{ascending:boolean}):CatalogQuery;
  range(from:number,to:number):PromiseLike<{data:unknown;error:unknown}>;
};
type CatalogDb={from(table:string):{select(columns:string):CatalogQuery}};
const MAX=1000; // Bounded like the existing bot summary search.
const PAGE=250;
export function inlineCatalog(db:CatalogDb){
  // All projections contain public catalogue metadata only, never uploader IDs,
  // filenames, signed storage URLs, personal study state or answers.
  async function rows(kind:InlineKind,subject?:string,id?:string):Promise<InlineItem[]>{
    const table=kind==="s"?"summaries":kind==="b"?"malazam":"question_bank_pdfs";
    const columns=kind==="s"?"id,name,subject,approved":
      kind==="b"?"id,name,subject,topic,is_published,library_section":"id,title,subject,chapter_key,created_at,is_published";
    const collected:Record<string,unknown>[]=[];
    for(let offset=0;offset<MAX;offset+=PAGE){
      let query=db.from(table).select(columns);
      query=kind==="s"?query.eq("approved",true):query.eq("is_published",true);
      if(kind==="b")query=query.eq("library_section","malazam");
      if(subject)query=query.eq("subject",subject);
      if(id)query=query.eq("id",id);
      const {data,error}=await query.order("created_at",{ascending:false}).order("id",{ascending:true})
        .range(offset, id?offset:Math.min(MAX,offset+PAGE)-1);
      if(error)throw Error("inline_catalog_unavailable");
      if(!Array.isArray(data))throw Error("inline_catalog_unavailable");
      const page=data as Record<string,unknown>[];
      collected.push(...page);
      if(id||page.length<PAGE)break;
    }
    if(kind==="e"){
      const packs=collected.filter(r=>r.is_published===true &&
        typeof r.id==="string"&&typeof r.title==="string"&&typeof r.subject==="string"&&
        typeof r.chapter_key==="string"&&typeof r.created_at==="string")
        .map(r=>({id:r.id as string,title:r.title as string,subject:r.subject as string,
          chapter_key:r.chapter_key as string,created_at:r.created_at as string,is_published:true}));
      return courseCatalog(packs,[]).map(p=>{
        const chapter=SUBJECTS[p.subject]?.chapters.find(c=>c.key===p.chapter);
        return {kind,id:p.id,title:p.title,subject:p.subject,searchable:(chapter?.ar??"")+" "+(chapter?.en??""),public:true};
      });
    }
    return collected.filter(r=>typeof r.id==="string"&&typeof r.name==="string"&&typeof r.subject==="string"&&
      (kind==="s"?r.approved===true:r.is_published===true&&r.library_section==="malazam"))
      .map(r=>({kind,id:r.id as string,title:r.name as string,subject:r.subject as string,
        searchable:kind==="b"&&typeof r.topic==="string"?r.topic:undefined,public:true}));
  }
  return {
    list:async (filter:InlineSearch)=>(await Promise.all(filter.kinds.map(k=>rows(k,filter.subject)))).flat(),
    get:async (ref:Ref)=>(await rows(ref.kind,undefined,ref.id))[0]??null
  };
}
