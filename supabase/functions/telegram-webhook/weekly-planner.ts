import { TAMAYZAK_BOT_USERNAME } from "../_shared/telegram-gateway.ts";

export const PLANNER_MENU = "🗓 سوي جدولك";
const DAYS = ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"] as const;
const MAX_TASKS = 12;
const MAX_TEXT = 150;
type Task = { id:number; day:number; text:string; done:boolean };
type Plan = { week_start:string; revision:number; draft:Task[]; saved:Task[]; has_saved:boolean; status:string };
export type PlannerRpc = { _telegram_id:number; _action:"open"|"add"|"edit"|"delete"|"save"|"toggle"; _week?:string; _revision?:number; _day?:number; _task_id?:number; _text?:string };
type Gateway = (method:string,body:unknown)=>Promise<{ok:boolean}>;
type Deps = { tg:Gateway; menu:{keyboard:{text:string}[][]}; step:(args:PlannerRpc)=>Promise<{data:unknown;error:unknown}> };
type Button = {text:string;callback_data:string};
type Message = {chat?:{type?:unknown;id?:unknown};from?:{id?:unknown;is_bot?:unknown;username?:unknown};text?:unknown;reply_to_message?:Message;
  forward_origin?:unknown;forward_from?:unknown;forward_from_chat?:unknown;forward_date?:unknown;is_automatic_forward?:unknown};
type Command = { kind:"home"|"build"|"view"|"day"|"show"|"a"|"e"|"x"|"save"|"t"; week?:string; rev?:number; day?:number; task?:number };
type Request = { id:number; callback?:string; command:Command|null; text?:unknown };

const integer = (v:unknown):v is number => typeof v==="number" && Number.isSafeInteger(v) && v>=0;
const positive = (v:unknown):v is number => integer(v) && v>0;
const weekday = (v:unknown):v is number => integer(v) && v<7;
const dateKey = (v:unknown):v is string => typeof v==="string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) &&
  new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v && new Date(v+"T00:00:00Z").getUTCDay()===0;
const forwarded = (m:Message) => !!(m.forward_origin||m.forward_from||m.forward_from_chat||m.forward_date||m.is_automatic_forward);
const personal = (m:Message|undefined,id:number) => m?.chat?.type==="private" && m.chat.id===id;
const genuineBot = (m:Message|undefined,id:number):m is Message => !!m && personal(m,id) && !forwarded(m) &&
  m.from?.is_bot===true && typeof m.from.username==="string" && m.from.username.toLowerCase()===TAMAYZAK_BOT_USERNAME.toLowerCase();
const clean = (s:string) => s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();
const numberText = (n:number) => new Intl.NumberFormat("ar-IQ",{useGrouping:false}).format(n);
const dateLabel = (week:string,day:number) => {
  const d=new Date(week+"T00:00:00Z"); d.setUTCDate(d.getUTCDate()+day);
  return d.toISOString().slice(0,10);
};
const range = (week:string) => `الأسبوع من الأحد ${dateLabel(week,0)} إلى السبت ${dateLabel(week,6)} · بتوقيت بغداد`;
const button=(text:string,callback_data:string):Button=>({text,callback_data});
const homeButton=button("↩️ جدولي هذا الأسبوع","wp:home");
const actionKey=(kind:Command["kind"],p:Plan,day?:number,task?:number)=>
  ["wp",kind,p.week_start,p.revision,...(day!==undefined?[day]:[]),...(task!==undefined?[task]:[])].join(":");

export const isWeeklyPlannerCallback=(data:unknown):data is `wp:${string}` => typeof data==="string" && data.startsWith("wp:");
function parseCommand(raw:unknown):Command|null {
  if(!isWeeklyPlannerCallback(raw)||raw.length>64)return null;
  if(raw==="wp:home")return {kind:"home"};
  const parts=raw.split(":");
  const [,kind,week,r,d,t]=parts;
  if(!dateKey(week)||!/^\d{1,16}$/.test(r??""))return null;
  const rev=Number(r);
  if(!integer(rev))return null;
  if(["build","view","save"].includes(kind)&&parts.length===4)return {kind:kind as Command["kind"],week,rev};
  if(!/^[0-6]$/.test(d??""))return null;
  const day=Number(d);
  if(["day","show","a"].includes(kind)&&parts.length===5)return {kind:kind as Command["kind"],week,rev,day};
  if(["e","x","t"].includes(kind)&&parts.length===6&&/^\d{1,16}$/.test(t??"")&&positive(Number(t)))
    return {kind:kind as Command["kind"],week,rev,day,task:Number(t)};
  return null;
}
function prompt(c:Command):string {
  // Reply content is bound to the exact week/day/revision/task in this bot message.
  const ref=["wp",c.kind,c.week,c.rev,c.day,...(c.task!==undefined?[c.task]:[])].join(":");
  const day=c.day!;
  return `📝 ${c.kind==="a"?"إضافة مهمة":"تعديل مهمة"} | جدول تميّزك\n${DAYS[day]} ${dateLabel(c.week!,day)} (بغداد)\n\nردّ على هاي الرسالة واكتب مهمة واحدة (١٥٠ حرف كحد أقصى).\nلا ترسل رمز الدخول أو معلومات خاصة. للرجوع اضغط الخيارات.\nمرجع الجدول: ${ref}`;
}
function request(raw:unknown,menu:Deps["menu"]):Request|null {
  if(!raw||typeof raw!=="object")return null;
  const u=raw as {message?:Message;callback_query?:{id?:unknown;data?:unknown;from?:Message["from"];message?:Message}};
  const cb=u.callback_query;
  const m=cb?.message??u.message;
  const actor=cb?.from??m?.from;
  const id=actor?.id;
  if(!positive(id)||actor?.is_bot!==false||!personal(m,id))return null;
  if(cb) {
    if(typeof cb.id!=="string"||!genuineBot(m,id)||!isWeeklyPlannerCallback(cb.data))return null;
    return {id,callback:cb.id,command:parseCommand(cb.data)};
  }
  if(!m||forwarded(m))return null;
  const text=typeof m.text==="string"?m.text.trim():"";
  if([PLANNER_MENU,"سوي جدولك","جدولي","/weekplan","/weekplan@"+TAMAYZAK_BOT_USERNAME,"/start planner"].includes(text.toLowerCase()))
    return {id,command:{kind:"home"}};
  // Commands, account linking codes and actual keyboard buttons keep their
  // original handlers even if the student presses them while replying.
  if(text.startsWith("/")||/^[a-f0-9]{48}$/i.test(text)||menu.keyboard.flat().some(b=>b.text===text))return null;
  const previous=m.reply_to_message;
  if(!genuineBot(previous,id)||typeof previous.text!=="string")return null;
  const key=previous.text.match(/\nمرجع الجدول: (wp:[^\n]+)$/u)?.[1];
  const c=parseCommand(key);
  if(!c||!["a","e"].includes(c.kind)||previous.text!==prompt(c))return null;
  return {id,command:c,text:m.text};
}

function asPlan(data:unknown):Plan {
  const p=data as Partial<Plan>|null;
  const taskList=(v:unknown):v is Task[] => Array.isArray(v) && v.length<=7*MAX_TASKS &&
    v.every(t=>t&&positive(t.id)&&weekday(t.day)&&typeof t.text==="string"&&clean(t.text)===t.text&&t.text.length>=1&&t.text.length<=MAX_TEXT*2&&typeof t.done==="boolean") &&
    new Set(v.map(t=>t.id)).size===v.length && DAYS.every((_,d)=>v.filter(t=>t.day===d).length<=MAX_TASKS);
  if(!p||!dateKey(p.week_start)||!integer(p.revision)||!taskList(p.draft)||!taskList(p.saved)||typeof p.has_saved!=="boolean"||
    typeof p.status!=="string")throw Error("planner_invalid_state");
  return p as Plan;
}
const statusLine=(status:string) => status==="limit"?"وصلت للحد: ١٢ مهمة لهذا اليوم.":status==="not_found"?"المهمة مو موجودة.":status==="stale"?"الزر قديم؛ عدّل من القائمة الجديدة.":"تعذّر حفظ التغيير. جرّب مرة ثانية.";
const taskList=(p:Plan,day:number,saved=false)=>(saved?p.saved:p.draft).filter(t=>t.day===day);
const listText=(tasks:Task[]) => tasks.length?tasks.map((t,i)=>`${numberText(i+1)}. ${t.done?"✅":"▫️"} ${t.text}`).join("\n"):"ماكو مهام مضافة لهذا اليوم.";
const short=(s:string)=>Array.from(s).slice(0,28).join("")+(Array.from(s).length>28?"…":"");

export async function handleWeeklyPlanner(raw:unknown,d:Deps):Promise<boolean> {
  const r=request(raw,d.menu);
  if(!r)return false;
  const send=(text:string,rows?:Button[][])=>d.tg("sendMessage",{chat_id:r.id,text,disable_web_page_preview:true,reply_markup:rows?{inline_keyboard:rows}:d.menu});
  if(r.callback)await d.tg("answerCallbackQuery",{callback_query_id:r.callback});
  const c=r.command;
  if(!c){await send("هذا الزر مو صالح. افتح جدولك من جديد.",[[homeButton]]);return true;}
  const step=async (args:Omit<PlannerRpc,"_telegram_id">)=>{
    const {data,error}=await d.step({_telegram_id:r.id,...args});
    if(error)throw Error("planner_unavailable");
    return data;
  };
  const load=async()=>asPlan(await step({_action:"open"}));
  const build=async (p:Plan,notice="")=>{
    const days=DAYS.map((name,day)=>[button(`${name} · ${numberText(taskList(p,day).length)} مهام`,actionKey("day",p,day))]);
    const unsaved=JSON.stringify(p.draft)!==JSON.stringify(p.saved)||!p.has_saved;
    await send(`🗓 سوي جدولك\n${range(p.week_start)}\n\nاختار اليوم وأضف مهام الدراسة أو عدّلها. من تخلص اضغط «إنهاء وحفظ».\n${unsaved?"📝 المسودة بعد ما انحفظت كجدول نهائي.":"✅ جدولك محفوظ."}${notice?"\n"+notice:""}`,
      [...days,[button("✅ إنهاء وحفظ",actionKey("save",p))],[button("📋 جدولي المحفوظ",actionKey("view",p))]]);
  };
  const view=async (p:Plan,notice="")=>{
    if(!p.has_saved){await send(`ما عندك جدول محفوظ لهالأسبوع.\n${range(p.week_start)}\nارجع للمسودة واضغط إنهاء وحفظ.`,[[button("📝 تهيئة الجدول",actionKey("build",p))],[homeButton]]);return;}
    const total=p.saved.length, done=p.saved.filter(t=>t.done).length;
    const days=DAYS.map((name,day)=>{
      const tasks=taskList(p,day,true);
      return [button(`${name} · ${numberText(tasks.filter(t=>t.done).length)}/${numberText(tasks.length)}`,actionKey("show",p,day))];
    });
    await send(`📋 جدولك المحفوظ\n${range(p.week_start)}\n✅ أنجزت ${numberText(done)} من ${numberText(total)} مهام\nاختار اليوم حتى تشوف التفاصيل وتعلّم على اللي خلصته.${notice?"\n"+notice:""}`,[...days,[button("✏️ عدّل الجدول",actionKey("build",p))]]);
  };
  const dayView=async(p:Plan,day:number,saved=false,notice="")=>{
    const tasks=taskList(p,day,saved);
    const rows:Button[][]=saved?tasks.map((t,i)=>[button(`${t.done?"↩️":"✅"} ${numberText(i+1)}. ${short(t.text)}`,actionKey("t",p,day,t.id))]):
      tasks.map((t,i)=>[button(`✏️ تعديل ${numberText(i+1)}`,actionKey("e",p,day,t.id)),button(`🗑 حذف ${numberText(i+1)}`,actionKey("x",p,day,t.id))]);
    if(!saved&&tasks.length<MAX_TASKS)rows.push([button("➕ أضف مهمة",actionKey("a",p,day))]);
    rows.push([button(saved?"↩️ كل أيام الجدول":"↩️ باقي الأيام",actionKey(saved?"view":"build",p))]);
    if(!saved)rows.push([button("✅ إنهاء وحفظ",actionKey("save",p))]);
    await send(`${saved?"📋 الجدول المحفوظ":"📝 مسودة الجدول"} | ${DAYS[day]} ${dateLabel(p.week_start,day)}\n${range(p.week_start)}\n\n${listText(tasks)}${notice?"\n\n"+notice:""}`,rows);
  };
  try {
    const p=await load();
    if(c.kind==="home"||c.kind==="build"&&c.week===p.week_start){await build(p);return true;}
    if(c.week!==p.week_start){await build(p,"بدأ أسبوع جديد؛ هاي خطة الأسبوع الحالي.");return true;}
    if(c.kind==="view"){await view(p);return true;}
    if(c.kind==="day"||c.kind==="show"){await dayView(p,c.day!,c.kind==="show");return true;}

    // Prompt callbacks and every mutating action must match the exact revision.
    if(c.rev!==p.revision){await build(p,statusLine("stale"));return true;}
    if((c.kind==="a"||c.kind==="e")&&!("text" in r)) {
      if(c.kind==="a"&&taskList(p,c.day!).length>=MAX_TASKS){await dayView(p,c.day!,false,statusLine("limit"));return true;}
      if(c.kind==="e"&&!taskList(p,c.day!).some(t=>t.id===c.task)){await dayView(p,c.day!,false,statusLine("not_found"));return true;}
      await d.tg("sendMessage",{chat_id:r.id,text:prompt(c),disable_web_page_preview:true,reply_markup:{force_reply:true,input_field_placeholder:"اكتب مهمتك هنا"}});
      return true;
    }
    const actionMap={a:"add",e:"edit",x:"delete",save:"save",t:"toggle"} as const;
    const action=actionMap[c.kind as keyof typeof actionMap];
    if(!action){await build(p,"هذا الزر مو صالح.");return true;}
    let task:string|undefined;
    if(action==="add"||action==="edit"){
      task=typeof r.text==="string"?clean(r.text):"";
      if(!task||Array.from(task).length>MAX_TEXT){await dayView(p,c.day!,false,"اكتب مهمة واحدة من ١ إلى ١٥٠ حرف، وحاول مرة ثانية.");return true;}
    }
    const result=await step({_action:action,_week:c.week,_revision:c.rev,_day:c.day,_task_id:c.task,_text:task});
    if((result as {status?:unknown}|null)?.status==="stale"){await build(await load(),statusLine("stale"));return true;}
    const updated=asPlan(result);
    if(action==="save"){
      if(updated.status==="ok")await view(updated,"✅ تم حفظ جدولك لهذا الأسبوع.");
      else await build(updated,statusLine(updated.status));
    } else await dayView(updated,c.day!,action==="toggle",updated.status==="ok"?
      action==="toggle"?"انحفظ تحديث الإنجاز.":"تم تحديث المسودة. اضغط إنهاء وحفظ من تكمّل.":statusLine(updated.status));
  } catch {
    await send("تعذّر التأكد من آخر عملية حالياً. افتح جدولك من جديد حتى تشوف الحالة المحفوظة.",[[homeButton]]);
  }
  return true;
}
