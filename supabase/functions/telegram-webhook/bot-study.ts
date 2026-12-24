// A private, server-timed study session; does not intercept quiz answers or linking codes.
export const STUDY_SITE = "https://tamyzak.lovable.app";
export const STUDY_SUBJECTS = {
  physics:"الفيزياء", chemistry:"الكيمياء", biology:"الأحياء", math:"الرياضيات",
  arabic:"العربي", english:"الإنكليزي", islamic:"الإسلامية", french:"الفرنسي", other:"مادة أخرى",
} as const;
type Subject = keyof typeof STUDY_SUBJECTS;
type Action = { action: string; value?: string };
const OPEN = "📚 سشن دراسة";
const SESSIONS = "⏱️ سشنات";
const OPTIONS = "⚙️ الخيارات";
const STATUS = "⏱ حالة سشني";
const START = "✅ ابدأ الدراسة";
const FINISH = "⏹ إنهاء السشن";
const YES = "✅ السماح بنشر اسمي";
const NO = "🔒 إبقاء اسمي خاصاً";
const SHARE = "🔏 خصوصية التقرير";
const numerals = (s: string) => s.replace(/[٠-٩۰-۹]/g,c => String(c.charCodeAt(0)-(c.charCodeAt(0)>=0x6f0?0x6f0:0x660)));
const subjectLabel = (s: unknown) => typeof s==="string" && Object.hasOwn(STUDY_SUBJECTS,s) ? STUDY_SUBJECTS[s as Subject] : "دراسة";

export function parseStudyCommand(raw: unknown): Action | null {
  if (typeof raw !== "string") return null;
  const text = numerals(raw.trim());
  if (["/session","/study","/start study","/start session",OPEN,SESSIONS,"سشنات"].includes(text)) return {action:"open"};
  if (["/studystatus",STATUS].includes(text)) return {action:"status"};
  if (["/studystart",START].includes(text)) return {action:"start"};
  if (["/studyfinish",FINISH].includes(text)) return {action:"finish"};
  if (["/studyshare",SHARE].includes(text)) return {action:"sharing"};
  if (["/studyshare yes",YES].includes(text)) return {action:"share_yes"};
  if (["/studyshare no",NO].includes(text)) return {action:"share_no"};
  const study = text.match(/^(?:\/studytime\s+|دراسة\s+)([0-9]{1,3})(?:\s+دقيقة)?$/);
  if (study) return {action:"study",value:study[1]};
  const rest = text.match(/^(?:\/studyrest\s+|استراحة\s+)([0-9]{1,3})(?:\s+دقيقة)?$/);
  if (rest) return {action:"break",value:rest[1]};
  if (text==="بدون استراحة") return {action:"break",value:"0"};
  const subject = text.match(/^\/studysubject\s+([a-z]+)$/);
  if (subject) return {action:"subject",value:subject[1]};
  for (const [key,label] of Object.entries(STUDY_SUBJECTS))
    if (text===`مادة: ${label}`) return {action:"subject",value:key};
  return null;
}

type StepResult = {state?: string; invalid?: boolean; subject?:string; studyMinutes?:number; breakMinutes?:number;
  elapsedSeconds?:number; focusEndAt?:string; breakEndAt?:string; now?:string; linked?:boolean; optIn?:boolean};
type Inputs = { _telegram_id: number; _update_id: number; _display_name: string; _action: string; _value: string|null };
type Reply = {text:string; reply_markup?:unknown; disable_web_page_preview?:boolean};
type Gateway = (method:string, body:unknown) => Promise<unknown>;
type StudyDeps = { tg:Gateway; step:(input:Inputs)=>Promise<{data:unknown;error:unknown}> };
const keyboard = (rows:string[][]) => ({keyboard:[...rows,[OPTIONS]].map(row=>row.map(text=>({text}))),resize_keyboard:true,is_persistent:true});
const idle = keyboard([[OPEN,STATUS],[SHARE]]);
const active = keyboard([[STATUS,FINISH],[SHARE]]);
const min = (n:unknown) => Number.isSafeInteger(n) && Number(n)>=0 ? Number(n) : 0;
const duration = (n:unknown) => `${Math.floor(min(n)/60).toLocaleString("ar-IQ")} د و ${(min(n)%60).toLocaleString("ar-IQ")} ث`;
function baghdadTime(iso:unknown):string {
  if(typeof iso!=="string") return "—";
  const d=new Date(iso);
  return Number.isFinite(d.getTime()) ? new Intl.DateTimeFormat("ar-IQ",{timeZone:"Asia/Baghdad",hour:"numeric",minute:"2-digit",second:"2-digit"}).format(d) : "—";
}

export function renderStudyReply(r:StepResult):Reply|null {
  const prefix=r.invalid?"⚠️ هذا الاختيار مو صالح لهالخطوة، جرّب من جديد.\n\n":"";
  switch(r.state){
    case "duplicate": return null;
    case "study":
      return {text:prefix+"📚 اختار مدة الدراسة بالسشن. اختار من الأزرار أو اكتب /studytime وبعده الدقائق (٥ إلى ١٨٠).",
        reply_markup:keyboard([["دراسة 25 دقيقة","دراسة 45 دقيقة"],["دراسة 55 دقيقة","دراسة 90 دقيقة"],[STATUS,SHARE]])};
    case "break":
      return {text:prefix+"☕ اختار مدة الاستراحة. ممكن بدون استراحة، أو /studyrest وبعده الدقائق (٠ إلى ٦٠).",
        reply_markup:keyboard([["بدون استراحة","استراحة 5 دقيقة"],["استراحة 10 دقيقة","استراحة 15 دقيقة"],[OPEN,STATUS]])};
    case "subject":
      return {text:prefix+"اختار المادة اللي ناوي تدرسها 👇", reply_markup:keyboard([
        ["مادة: الفيزياء","مادة: الكيمياء"],["مادة: الأحياء","مادة: الرياضيات"],["مادة: العربي","مادة: الإنكليزي"],
        ["مادة: الإسلامية","مادة: الفرنسي"],["مادة: مادة أخرى"],[OPEN,STATUS]])};
    case "confirm":
      return {text:prefix+`جاهز؟ 📖\nالمادة: ${subjectLabel(r.subject)}\nالدراسة: ${min(r.studyMinutes)} دقيقة\nالاستراحة: ${min(r.breakMinutes)} دقيقة\n\nيبدأ المؤقت فقط من تضغط ابدأ الدراسة. نحسب وقت المؤقت ضمن التقرير والاسم يبقى خاص افتراضياً.`,
        reply_markup:keyboard([[START],[OPEN,SHARE]])};
    case "started":
      return {text:`♥️ بدأ سشنك!\nالمادة: ${subjectLabel(r.subject)}\nينتهي وقت الدراسة: ${baghdadTime(r.focusEndAt)} بتوقيت بغداد.\nتنتهي الاستراحة: ${baghdadTime(r.breakEndAt)}.\nتقدر تسأل عن الوقت أو تنهي السشن بدري.\n\n${r.linked ? "حسابك مربوط بتميّزك، لا تشغّل مؤقت ثاني." : "ما تحتاج حساب بالموقع؛ إذا عندك حساب تميزك اربطه حتى ما ينحسب وقتك مرتين."}`,reply_markup:active};
    case "focus":
      return {text:`⏱️ سشنك شغّال\nالمادة: ${subjectLabel(r.subject)}\nالوقت المسجّل: ${duration(r.elapsedSeconds)}\nينتهي: ${baghdadTime(r.focusEndAt)} بتوقيت بغداد.`,reply_markup:active};
    case "rest":
      return {text:`☕ هسه وقت الاستراحة، مو محسوب دراسة!\nالمادة: ${subjectLabel(r.subject)}\nالدراسة المسجّلة: ${duration(r.elapsedSeconds)}\nتنتهي الاستراحة: ${baghdadTime(r.breakEndAt)} بتوقيت بغداد.`,reply_markup:active};
    case "finished":
      return {text:`✅ انتهى السشن وانحفظ بالقاعدة.\nالمادة: ${subjectLabel(r.subject)}\nوقت مؤقت الدراسة: ${duration(r.elapsedSeconds)}\nالاستراحة ما تنحسب دراسة. ابدأ سشن جديد من الزر.`,reply_markup:idle};
    case "none":
      return {text:"ما عندك سشن مسجّل بعد. دوس سشن دراسة حتى تحدد الوقت والمادة.",reply_markup:idle};
    case "sharing":
      return {text:`🔏 خصوصية التقرير\nهسه: ${r.optIn?"موافق على نشر اسمك":"اسمك يبقى خاصاً"}.\nإذا وافقت، ممكن يننشر اسم عرض تليگرام ويّا وقت الدراسة والمادة بقناة DHS Sessions العامة. تقدر تلغي الموافقة بأي وقت، بس المنشورات السابقة قد تبقى متداولة.`,reply_markup:keyboard([[YES],[NO],[OPEN,STATUS]])};
    case "website_active":
      return {text:"عندك دراسة شغّالة مرتبطة بحساب تميّزك. انهيها واحفظ وقتك قبل ما تبدأ هنانا. الإعدادات محفوظة، جرّب ابدأ الدراسة مرة ثانية.",reply_markup:keyboard([[START],[STATUS,OPEN]])};
    case "link_conflict":
      return {text:"تعذّر تأكيد الربط لحسابك، تواصل مع الدعم قبل بداية سشن جديد.",reply_markup:idle};
    default:
      return {text:"تعذّر تشغيل مؤقت الدراسة حالياً. جرّب بعد شويّة.",reply_markup:idle};
  }
}

export async function handleBotStudy(update:unknown,deps:StudyDeps):Promise<boolean>{
  if(typeof update!=="object"||update===null) return false;
  const u=update as {update_id?:unknown;message?:{chat?:{id?:unknown;type?:unknown};from?:{id?:unknown;is_bot?:unknown;first_name?:unknown;last_name?:unknown};text?:unknown}};
  const m=u.message;
  if(!m || m.chat?.type!=="private" || m.from?.is_bot===true) return false;
  const cmd=parseStudyCommand(m.text);
  if(!cmd) return false;
  const id=m.from?.id, updateId=u.update_id;
  if(typeof id!=="number" || !Number.isSafeInteger(id)||id<=0||m.chat?.id!==id ||
     typeof updateId!=="number"||!Number.isSafeInteger(updateId)||updateId<0) return true;
  const name=[m.from?.first_name,m.from?.last_name].filter(v=>typeof v==="string").join(" ")
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,"").trim().slice(0,120);
  let result:Reply|null;
  try{
    const response=await deps.step({_telegram_id:id,_update_id:updateId,_display_name:name,_action:cmd.action,_value:cmd.value??null});
    result=response.error ? renderStudyReply({}) : renderStudyReply((response.data??{}) as StepResult);
  }catch{result=renderStudyReply({});}
  if(result) await deps.tg("sendMessage",{chat_id:id,...result});
  return true;
}
