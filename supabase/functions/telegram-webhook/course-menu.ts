import { BANK_MENU, COURSE_MENU } from "./bank-menu.ts";
import { SUBJECTS, subjectKeys, uuid, type Entry, type Plan, type Source, type Curriculum, freeMode } from "./course-exam-catalog.ts";
const SITE = "https://tamyzak.lovable.app/courses";
const PAGE=8;
type Gateway=(method:string,body:unknown)=>Promise<{ok:boolean}>;
type View={linked:boolean; plan:Plan;entries:Entry[]};
type Button={text:string;callback_data?:string;url?:string};
type Deps={
  tg:Gateway;
  load:(telegramId:number)=>Promise<View>;
  chooseFree:(telegramId:number,curriculum:Curriculum)=>Promise<boolean>;
  complete:(telegramId:number,source:Source,id:string)=>Promise<boolean>;
  file:(telegramId:number,source:Source,id:string,kind:"questions"|"answers")=>Promise<string|null>;
};
type Action={id:number;cb?:string;command:string};
export function isCourseCallback(data:unknown):boolean{return typeof data==="string"&&data.startsWith("ce:");}
function action(raw:unknown):Action|null {
  if(!raw||typeof raw!=="object")return null;
  const u=raw as {message?:{chat?:{type?:string;id?:number};from?:{id?:number;is_bot?:boolean};text?:string;forward_origin?:unknown;forward_from?:unknown;forward_from_chat?:unknown;forward_date?:unknown;is_automatic_forward?:unknown};callback_query?:{id?:string;data?:string;from?:{id?:number;is_bot?:boolean};message?:{chat?:{type?:string;id?:number}}}};
  const cb=u.callback_query;const m=cb?cb.message:u.message;const actor=cb?cb.from:u.message?.from;const id=actor?.id;
  if(m?.chat?.type!=="private"||typeof id!=="number"||!Number.isSafeInteger(id)||id<=0||m.chat.id!==id||actor?.is_bot)return null;
  if(cb){if(typeof cb.id!=="string"||!isCourseCallback(cb.data))return null;return {id,cb:cb.id,command:cb.data!};}
  if(u.message?.forward_origin||u.message?.forward_from||u.message?.forward_from_chat||u.message?.forward_date||u.message?.is_automatic_forward)return null;
  const input=u.message?.text?.trim();
  return input&&(input===COURSE_MENU||["امتحانات الدورات","امتحانات","دورات","/courses","/exams","/start courses"].includes(input.toLowerCase()))?{id,command:"ce:home"}:null;
}
const button=(text:string,callback_data:string):Button=>({text:short(text,64),callback_data});
const site:Button={text:"🌐 افتح الدورات في تميّزك",url:SITE};
const home=button("↩️ المواد","ce:home");
const selection=(p:Plan)=>freeMode(p)?"امتحانات بدون جدول — "+(p!.free_curriculum==="ar"?"المنهج العربي":"English curriculum"):"امتحانات حسب جدولك";
function short(s:string,n:number){return s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").trim().slice(0,n).replace(/[\uD800-\uDBFF]$/g,"");}
const symbol=(s:Entry["status"])=>s==="completed"?"✅":s==="available"?"📝":s==="waiting"?"⏳":"🔒";
const subjectLabel=(s:string)=>SUBJECTS[s]?.ar??s;
const chapterLabel=(s:string,c:string)=>SUBJECTS[s]?.chapters.find(x=>x.key===c)?.ar??c;
const state=(entry:Entry)=>entry.status==="completed"?"مكتمل":entry.status==="available"?"متاح للحل":entry.status==="locked"?"مغلق حتى إكمال الامتحان السابق":
  "يفتح "+new Intl.DateTimeFormat("ar-IQ",{timeZone:"Asia/Baghdad",dateStyle:"short",timeStyle:"short"}).format(new Date(entry.dueAt!));
export async function handleCourseMenu(raw:unknown,d:Deps):Promise<boolean>{
  const a=action(raw);if(!a)return false;
  const send=(text:string,rows?:Button[][])=>d.tg("sendMessage",{chat_id:a.id,text,disable_web_page_preview:true,reply_markup:rows?{inline_keyboard:rows}:BANK_MENU});
  if(a.cb)await d.tg("answerCallbackQuery",{callback_query_id:a.cb});
  try {
    let view=await d.load(a.id);
    if(!view.linked){await send("🔗 اربط حساب تميّزك حتى تفتح الامتحانات وتحفظ تقدمك.\nافتح الموقع وولّد كود الربط وأرسله للبوت، بعدها اضغط امتحانات الدورات.",[[site]]);return true;}
    const parts=a.command.split(":");
    const cmd=parts[1];
    const freeButtons=[[button("بدون جدول — عربي","ce:free:ar"),button("بدون جدول — English","ce:free:en")],[site]];
    if(cmd==="free"&&parts.length===3&&(parts[2]==="ar"||parts[2]==="en")){
      await send("هذا الخيار يغيّر وضع امتحانات حسابك إلى «بدون جدول» بالمنهج المختار. جدولك السابق يبقى محفوظاً وتكدر ترجع له بالموقع.",[[button("✅ تأكيد الاختيار","ce:set:"+parts[2])],[home,site]]);return true;
    }
    if(cmd==="set"&&parts.length===3&&(parts[2]==="ar"||parts[2]==="en")){
      if(!await d.chooseFree(a.id,parts[2]))throw Error("course_mode_failed");
      view=await d.load(a.id);
    }
    if((cmd==="home"&&parts.length===2)||cmd==="set"){
      const subjects=subjectKeys.map(s=>button(subjectLabel(s)+" ("+view.entries.filter(e=>e.subject===s).length+")","ce:s:"+s));
      const rows=Array.from({length:Math.ceil(subjects.length/2)},(_,i)=>subjects.slice(i*2,i*2+2));
      await send(COURSE_MENU+"\n"+selection(view.plan)+"\n\nاختار المادة، ثم الفصل والامتحان. الأجوبة بعد إكمال الحل.\nالأعداد حسب وضع ومنهج حسابك.\nإذا ما عندك خطة، اختار امتحان بدون جدول أو اضبط جدولك بالموقع.",[...rows,...freeButtons]);return true;
    }
    if(cmd==="s"&&parts.length===3&&subjectKeys.includes(parts[2])){
      const s=parts[2];const matches=view.entries.filter(e=>e.subject===s);
      const chapters=SUBJECTS[s].chapters.filter(c=>matches.some(e=>e.chapter===c.key));
      await send("📚 "+subjectLabel(s)+"\n"+(chapters.length?"اختار الفصل:":"ماكو امتحانات متاحة حسب وضعك الحالي. جرّب المنهج الآخر أو وضع بدون جدول."),[...chapters.map(c=>[button(c.ar+" ("+matches.filter(e=>e.chapter===c.key).length+")","ce:l:"+s+":"+c.key+":0")]),[home,site]]);return true;
    }
    if(cmd==="l"&&parts.length===5&&subjectKeys.includes(parts[2])&&SUBJECTS[parts[2]].chapters.some(c=>c.key===parts[3])&&/^\d{1,5}$/.test(parts[4])){
      const [s,c]=parts.slice(2,4);const matching=view.entries.filter(e=>e.subject===s&&e.chapter===c);
      const maxPage=Math.max(0,Math.ceil(matching.length/PAGE)-1);
      const page=Math.min(maxPage,Number(parts[4]));
      const rows=matching.slice(page*PAGE,(page+1)*PAGE).map(e=>[button(symbol(e.status)+" "+e.title,"ce:item:"+e.source+":"+e.id)]);
      const nav:Button[]=[];if(page>0)nav.push(button("◀ السابق","ce:l:"+s+":"+c+":"+(page-1)));if(page<maxPage)nav.push(button("التالي ▶","ce:l:"+s+":"+c+":"+(page+1)));
      await send(subjectLabel(s)+" · "+chapterLabel(s,c)+"\n"+matching.length+" امتحان · صفحة "+(page+1)+"/"+(maxPage+1)+"\nاختار الامتحان.",[...rows,...(nav.length?[nav]:[]),[button("↩️ الفصول","ce:s:"+s),home]]);return true;
    }
    if(parts.length===4&&["item","q","finish","done","a"].includes(cmd)&&["p","g"].includes(parts[2])&&uuid.test(parts[3])){
      const source=parts[2] as Source,id=parts[3];let e=view.entries.find(i=>i.id===id&&i.source===source);
      if(!e){await send("الامتحان مو متاح ضمن منهجك أو وضعك الحالي.",[[home,site]]);return true;}
      const suffix=":"+source+":"+id;
      const back=[button("↩️ الامتحانات","ce:l:"+e.subject+":"+e.chapter+":0"),home];
      const take=e.status==="available"||e.status==="completed";
      if(cmd==="item"){
        const options:Button[][]=[];
        if(take)options.push([button("📄 ورقة الأسئلة","ce:q"+suffix)]);
        if(e.status==="completed")options.push([button("📗 الأجوبة النموذجية","ce:a"+suffix)]);
        else if(e.status==="available")options.push([button("✅ أكملت الامتحان","ce:finish"+suffix)]);
        await send("📝 "+short(e.title,180)+"\n"+subjectLabel(e.subject)+" · "+chapterLabel(e.subject,e.chapter)+"\n"+symbol(e.status)+" "+state(e)+"\nحل بالدفتر، ثم أكد الإكمال حتى تظهر الأجوبة.",[...options,back]);return true;
      }
      if(cmd==="finish"){
        if(e.status!=="available"){await send("ما تكدر تكمل هذا الامتحان حالياً. افتحه مرة ثانية.",[[button("الامتحان","ce:item"+suffix)]]);return true;}
        await send("هل حلّيت الامتحان كاملاً بالدفتر؟ تأكيدك ينحفظ بحساب تميّزك"+(freeMode(view.plan)?".":"، ويبدأ انتظار 48 ساعة للامتحان التالي."),[[button("✅ إي، أكملت الامتحان","ce:done"+suffix)],[button("إلغاء","ce:item"+suffix)]]);return true;
      }
      if(cmd==="done"){
        if(e.status!=="completed"&&(e.status!=="available"||!await d.complete(a.id,source,id))){await send("ما انحفظ الإكمال. تأكد من وقت الامتحان ومن حالة حسابك ثم حاول مرة ثانية.",[[button("الامتحان","ce:item"+suffix),site]]);return true;}
        view=await d.load(a.id);e=view.entries.find(i=>i.id===id&&i.source===source);
        if(e?.status!=="completed"){await send("تعذّر التأكد من حفظ الإكمال. حاول تحديث الامتحان.",[[home,site]]);return true;}
        await send("✅ تم حفظ إكمال الامتحان بحسابك. تكدر هسه تفتح الأجوبة النموذجية.",[[button("📗 فتح الأجوبة","ce:a"+suffix)],back]);return true;
      }
      if((cmd==="q"&&!take)||(cmd==="a"&&e.status!=="completed")){await send(cmd==="a"?"🔒 الأجوبة تظهر فقط بعد إكمال الامتحان.":"🔒 الامتحان غير متاح حالياً.",[[button("رجوع للامتحان","ce:item"+suffix)]]);return true;}
      const kind=cmd==="q"?"questions":"answers";
      const url=await d.file(a.id,source,id,kind);
      if(!url){await send("تعذّر فتح الملف أو ما عندك صلاحية حالياً. حاول مرة ثانية.",[[button("رجوع للامتحان","ce:item"+suffix),site]]);return true;}
      const label=kind==="questions"?"📄 ورقة الأسئلة":"📗 الأجوبة النموذجية";
      const next=kind==="questions"&&e.status!=="completed"?[button("✅ أكملت الامتحان","ce:finish"+suffix)]:[button("رجوع للامتحان","ce:item"+suffix)];
      const result=await d.tg("sendDocument",{chat_id:a.id,document:url,caption:label+" — "+short(e.title,180),reply_markup:{inline_keyboard:[next,back]}});
      // Telegram can reject remote file fetching; a short-lived signed link is the fallback.
      if(!result.ok)await send(label+" — "+short(e.title,180)+"\nاضغط فتح PDF (الرابط مؤقت).",[[{text:"📎 فتح PDF",url}],next,back]);
      return true;
    }
    await send("هذا الزر مو صالح. ارجع لقائمة الامتحانات.",[[home,site]]);
  }catch{await send("تعذّر تحميل امتحانات تميّزك حالياً. جرّب مرة ثانية أو افتح الموقع.",[[home,site]]);}
  return true;
}
