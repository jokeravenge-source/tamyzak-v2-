// Subject/chapter labels mirror src/data/missions.ts. Do not expose the legacy laser-only course.
export const SUBJECTS: Record<string,{ar:string;en:string;chapters:{key:string;ar:string;en:string}[]}> = {
  "islamic": {
    "ar": "التربية الإسلامية",
    "en": "Islamic Education",
    "chapters": [
      {
        "key": "isl-1",
        "ar": "الوحدة الأولى",
        "en": "Unit 1"
      },
      {
        "key": "isl-2",
        "ar": "الوحدة الثانية",
        "en": "Unit 2"
      },
      {
        "key": "isl-3",
        "ar": "الوحدة الثالثة",
        "en": "Unit 3"
      },
      {
        "key": "isl-4",
        "ar": "الوحدة الرابعة",
        "en": "Unit 4"
      },
      {
        "key": "isl-tilawa",
        "ar": "أحكام التلاوة",
        "en": "Rules of Recitation"
      },
      {
        "key": "isl-5",
        "ar": "الوحدة الخامسة",
        "en": "Unit 5"
      }
    ]
  },
  "arabic": {
    "ar": "اللغة العربية",
    "en": "Arabic",
    "chapters": [
      {
        "key": "ar-istifham",
        "ar": "الاستفهام",
        "en": "Interrogation"
      },
      {
        "key": "ar-nafy",
        "ar": "النفي",
        "en": "Negation"
      },
      {
        "key": "ar-taqdim",
        "ar": "التقديم والتأخير",
        "en": "Fronting and Postposing"
      },
      {
        "key": "ar-tawkid",
        "ar": "التوكيد",
        "en": "Emphasis"
      },
      {
        "key": "ar-nida",
        "ar": "النداء",
        "en": "Vocative"
      },
      {
        "key": "ar-taajub",
        "ar": "التعجب",
        "en": "Exclamation"
      },
      {
        "key": "ar-madh",
        "ar": "المدح والذم",
        "en": "Praise and Blame"
      },
      {
        "key": "ar-tamanni",
        "ar": "التمني والترجي",
        "en": "Wish and Hope"
      },
      {
        "key": "ar-ardh",
        "ar": "العرض والتحضيض",
        "en": "Offer and Urging"
      },
      {
        "key": "ar-tahdir",
        "ar": "التحذير والإغراء",
        "en": "Warning and Enticement"
      },
      {
        "key": "ar-adab",
        "ar": "الأدب الحديث",
        "en": "Modern Literature"
      },
      {
        "key": "ar-nusos",
        "ar": "النصوص الواجب حفظها",
        "en": "Texts to Memorize"
      }
    ]
  },
  "english": {
    "ar": "اللغة الإنجليزية",
    "en": "English",
    "chapters": [
      {
        "key": "eng-g1",
        "ar": "القواعد - الوحدة 1",
        "en": "Grammar — Unit 1"
      },
      {
        "key": "eng-g2",
        "ar": "القواعد - الوحدة 2",
        "en": "Grammar — Unit 2"
      },
      {
        "key": "eng-g3",
        "ar": "القواعد - الوحدة 3",
        "en": "Grammar — Unit 3"
      },
      {
        "key": "eng-g5",
        "ar": "القواعد - الوحدة 5",
        "en": "Grammar — Unit 5"
      },
      {
        "key": "eng-g6",
        "ar": "القواعد - الوحدة 6",
        "en": "Grammar — Unit 6"
      },
      {
        "key": "eng-g4",
        "ar": "القواعد - الوحدة 4 (مراجعة)",
        "en": "Grammar — Unit 4 (Review 1,2,3)"
      },
      {
        "key": "eng-g8",
        "ar": "القواعد - الوحدة 8 (مراجعة)",
        "en": "Grammar — Unit 8 (Review 5,6)"
      },
      {
        "key": "eng-r1",
        "ar": "القطع - الوحدة 1",
        "en": "Reading — Unit 1"
      },
      {
        "key": "eng-r2",
        "ar": "القطع - الوحدة 2",
        "en": "Reading — Unit 2"
      },
      {
        "key": "eng-r3",
        "ar": "القطع - الوحدة 3",
        "en": "Reading — Unit 3"
      },
      {
        "key": "eng-r5",
        "ar": "القطع - الوحدة 5",
        "en": "Reading — Unit 5"
      },
      {
        "key": "eng-r6",
        "ar": "القطع - الوحدة 6",
        "en": "Reading — Unit 6"
      },
      {
        "key": "eng-r4",
        "ar": "القطع - الوحدة 4",
        "en": "Reading — Unit 4"
      },
      {
        "key": "eng-r8",
        "ar": "القطع - الوحدة 8",
        "en": "Reading — Unit 8"
      },
      {
        "key": "eng-lit",
        "ar": "الأدب",
        "en": "Literature"
      }
    ]
  },
  "math": {
    "ar": "الرياضيات",
    "en": "Mathematics",
    "chapters": [
      {
        "key": "math-1",
        "ar": "الفصل 1: الأعداد المركبة",
        "en": "Chapter 1: Complex Numbers"
      },
      {
        "key": "math-2",
        "ar": "الفصل 2: القطوع المخروطية",
        "en": "Chapter 2: Conic Sections"
      },
      {
        "key": "math-3",
        "ar": "الفصل 3: تطبيقات التفاضل",
        "en": "Chapter 3: Applications of Differentiation"
      },
      {
        "key": "math-4",
        "ar": "الفصل 4: التكامل",
        "en": "Chapter 4: Integration"
      },
      {
        "key": "math-5",
        "ar": "الفصل 5: المعادلات التفاضلية الاعتيادية",
        "en": "Chapter 5: Ordinary Differential Equations"
      },
      {
        "key": "math-6",
        "ar": "الفصل 6: الهندسة الفضائية",
        "en": "Chapter 6: Space Geometry"
      }
    ]
  },
  "physics": {
    "ar": "الفيزياء",
    "en": "Physics",
    "chapters": [
      {
        "key": "phys-1",
        "ar": "الفصل 1: المتسعات",
        "en": "Chapter 1: Capacitors"
      },
      {
        "key": "phys-2",
        "ar": "الفصل 2: الحث الكهرومغناطيسي",
        "en": "Chapter 2: Electromagnetic Induction"
      },
      {
        "key": "phys-3",
        "ar": "الفصل 3: التيار المتناوب",
        "en": "Chapter 3: Alternating Current"
      },
      {
        "key": "phys-4",
        "ar": "الفصل 4: الموجات الكهرومغناطيسية",
        "en": "Chapter 4: Electromagnetic Waves"
      },
      {
        "key": "phys-5",
        "ar": "الفصل 5: البصريات الفيزيائية",
        "en": "Chapter 5: Physical Optics"
      },
      {
        "key": "phys-6",
        "ar": "الفصل 6: الفيزياء الحديثة",
        "en": "Chapter 6: Modern Physics"
      },
      {
        "key": "phys-7",
        "ar": "الفصل 7: إلكترونيات الحالة الصلبة",
        "en": "Chapter 7: Solid State Electronics"
      },
      {
        "key": "phys-8",
        "ar": "الفصل 8: الطيف الذري والليزر",
        "en": "Chapter 8: Atomic Spectra and Laser"
      },
      {
        "key": "phys-9",
        "ar": "الفصل 9: الفيزياء النووية",
        "en": "Chapter 9: Nuclear Physics"
      },
      {
        "key": "phys-act",
        "ar": "نشاطات الفيزياء",
        "en": "Physics Activities"
      }
    ]
  },
  "chemistry": {
    "ar": "الكيمياء",
    "en": "Chemistry",
    "chapters": [
      {
        "key": "chem-1",
        "ar": "الفصل 1: الديناميكا الحرارية",
        "en": "Chapter 1: Thermodynamics"
      },
      {
        "key": "chem-2",
        "ar": "الفصل 2: الاتزان الكيميائي",
        "en": "Chapter 2: Chemical Equilibrium"
      },
      {
        "key": "chem-3",
        "ar": "الفصل 3: الاتزان الأيوني",
        "en": "Chapter 3: Ionic Equilibrium"
      },
      {
        "key": "chem-4",
        "ar": "الفصل 4: الكهروكيمياء",
        "en": "Chapter 4: Electrochemistry"
      },
      {
        "key": "chem-6",
        "ar": "الفصل 6: التحليل الكيميائي",
        "en": "Chapter 6: Chemical Analysis"
      },
      {
        "key": "chem-5",
        "ar": "الفصل 5: كيمياء التناسق",
        "en": "Chapter 5: Coordination Chemistry"
      },
      {
        "key": "chem-7",
        "ar": "الفصل 7: الكيمياء العضوية",
        "en": "Chapter 7: Organic Chemistry"
      },
      {
        "key": "chem-8",
        "ar": "الفصل 8: الكيمياء الحياتية",
        "en": "Chapter 8: Biochemistry"
      }
    ]
  },
  "biology": {
    "ar": "الأحياء",
    "en": "Biology",
    "chapters": [
      {
        "key": "bio-1",
        "ar": "الفصل 1: الخلية",
        "en": "Chapter 1: The Cell"
      },
      {
        "key": "bio-2",
        "ar": "الفصل 2: الأنسجة",
        "en": "Chapter 2: The Tissues"
      },
      {
        "key": "bio-5",
        "ar": "الفصل 5: علم الوراثة",
        "en": "Chapter 5: Genetics"
      },
      {
        "key": "bio-3",
        "ar": "الفصل 3: التكاثر",
        "en": "Chapter 3: Reproduction"
      },
      {
        "key": "bio-4",
        "ar": "الفصل 4: التطور الجنيني",
        "en": "Chapter 4: Embryonic Development"
      },
      {
        "key": "bio-draw",
        "ar": "الرسم المطلوب",
        "en": "Required Drawings"
      }
    ]
  }
};
export const subjectKeys = Object.keys(SUBJECTS);
export type Curriculum = "ar"|"en";
export type Source = "p"|"g";
export type Item = {id:string;source:Source;subject:string;chapter:string;curriculum:Curriculum;title:string;createdAt:string};
export type Done = {id:string;source:Source;subject:string;completedAt:string};
export type Plan = {exam_mode?:string;free_curriculum?:string|null;custom_exams?:{subject:string;chapter:string;curriculum:Curriculum;date:string;time:string}[]|null}|null;
export type Status = "completed"|"available"|"waiting"|"locked";
export type Entry = Item & {status:Status;dueAt?:number};
export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPEN:Record<string,string[]> = {islamic:["isl-3"],arabic:["ar-taqdim"],english:["eng-g3","eng-r3"],math:["math-3"],physics:["phys-3"],chemistry:["chem-3"],biology:["bio-3"]};
const legacy:Record<string,Record<string,string>>={biology:{"genetics":"bio-5","الوراثة":"bio-5"},chemistry:{"organic chemistry":"chem-7","الكيمياء العضوية":"chem-7"},math:{"space engineering":"math-6","الهندسة":"math-6"},physics:{"الفصل السابع":"phys-7","الفصل الثامن":"phys-8"}};
const normalize=(s:string)=>s.toLowerCase().replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).trim();
export function curriculumForTitle(title:string):Curriculum {
  if (/نكل[يِ]زي|جل[يِ]زي|\b(?:english|en)\s*$/iu.test(title)) return "en";
  if (/العربية|عربي\s*$|Arabic\s*$/iu.test(title)) return "ar";
  return /[\u0600-\u06ff]/u.test(title)?"ar":"en";
}
export function matchChapter(subject:string, value:string) {
  const chapters=SUBJECTS[subject]?.chapters ?? [];
  const raw=normalize(value);
  if(legacy[subject]?.[raw]) return legacy[subject][raw];
  const exact=chapters.find(c=>[c.key,c.en,c.ar,c.en.replace(/^Chapter \d+:\s*/i,""),c.ar.replace(/^الفصل \d+:\s*/,"")].some(label=>normalize(label)===raw));
  if(exact)return exact.key;
  const numeric=raw.match(/^(?:ch(?:apter)?|unit|الفصل|الوحدة)\s*(\d+)(?:\D.*)?$/i);
  if(numeric){const matches=chapters.filter(c=>c.key.endsWith("-"+Number(numeric[1])));if(matches.length===1)return matches[0].key;}
  return undefined;
}
type Pdf = {id:string;subject:string;chapter_key:string|null;title:string;created_at:string;is_published:boolean};
type Graded = {id:string;course_id:string;chapter:string;title:string;created_at:string};
export function courseCatalog(packs:Pdf[],exams:Graded[]):Item[]{
  const result:Item[]=[];
  for(const p of packs){if(p.is_published && uuid.test(p.id) && subjectKeys.includes(p.subject) && SUBJECTS[p.subject]?.chapters.some(c=>c.key===p.chapter_key))result.push({id:p.id,subject:p.subject,chapter:p.chapter_key!,source:"p",title:p.title,curriculum:curriculumForTitle(p.title),createdAt:p.created_at});}
  for(const e of exams){if(!uuid.test(e.id)||!subjectKeys.includes(e.course_id))continue;const chapter=matchChapter(e.course_id,e.chapter);if(chapter)result.push({id:e.id,subject:e.course_id,chapter,source:"g",title:e.title,curriculum:curriculumForTitle(e.title+(/en|english|إنكليزي|انكليزي|عربي/i.test(e.chapter)?" "+e.chapter:"")),createdAt:e.created_at});}
  return result;
}
export const key=(i:Pick<Item,"id"|"source">)=>i.source+":"+i.id;
const sort=(a:Item,b:Item)=>Date.parse(a.createdAt)-Date.parse(b.createdAt)||key(a).localeCompare(key(b));
export const freeMode=(plan:Plan)=>plan?.exam_mode==="free"&&(plan.free_curriculum==="ar"||plan.free_curriculum==="en");
export function availableEntries(items:Item[],done:Done[],plan:Plan,now=Date.now()):Entry[]{
  const completed=new Set(done.map(key));
  if(freeMode(plan))return items.filter(i=>i.curriculum===plan!.free_curriculum).sort(sort).map(i=>({...i,status:completed.has(key(i))?"completed":"available"}));
  if(!Array.isArray(plan?.custom_exams))return [];
  const rows:Entry[]=[];
  const seen=new Set<string>();
  for(const p of plan.custom_exams){
    if(!subjectKeys.includes(p.subject)||seen.has(p.subject))continue;seen.add(p.subject);
    const queue=items.filter(i=>i.subject===p.subject&&i.curriculum===p.curriculum&&OPEN[p.subject]?.includes(i.chapter)).sort(sort);
    const latest=done.filter(d=>d.subject===p.subject).reduce((n,d)=>Math.max(n,Date.parse(d.completedAt)||0),0);
    const due=Math.max(Date.parse(p.date+"T"+p.time.slice(0,5)+":00+03:00"),latest?latest+48*3600000:0);
    let pending=false;
    for(const i of queue){if(completed.has(key(i))){rows.push({...i,status:"completed"});continue;}
      if(pending||!Number.isFinite(due)){rows.push({...i,status:"locked"});continue;}
      pending=true;rows.push({...i,status:now<due?"waiting":"available",dueAt:due});
    }
  }
  return rows;
}
