import { callTelegramGateway, verifyTamayzakBotConnection, type TelegramGatewayResult } from "./telegram-gateway.ts";

type Notice = {telegram_id: number|string; kind: "rest"|"done"; subject:string; study_minutes:number; break_minutes:number};
type Client = { rpc(name:"claim_telegram_study_notices"|"telegram_study_notices_due",args?:{_limit:number}): PromiseLike<{data:unknown;error:unknown}> };
type Deps = {
  verify: () => Promise<{ok:boolean}>;
  send: (method:string,body:unknown) => Promise<TelegramGatewayResult>;
};
export function studyNoticeText(notice:Notice):string|null{
  if(!Number.isInteger(notice.study_minutes)||notice.study_minutes<5||notice.study_minutes>180 ||
     !Number.isInteger(notice.break_minutes)||notice.break_minutes<0||notice.break_minutes>60) return null;
  if(notice.kind==="rest"&&notice.break_minutes>0) return `☕ خلص وقت الدراسة! انحفظت ${notice.study_minutes} دقيقة. بلشت الاستراحة، ${notice.break_minutes} دقيقة ما تنحسب دراسة.`;
  if(notice.kind==="done") return `✅ انتهى سشنك وانحفظت ${notice.study_minutes} دقيقة دراسة. ارسل /session حتى تبدأ سشن جديد.`;
  return null;
}
export async function deliverBotStudyNotices(admin:Client,deps:Deps={verify:verifyTamayzakBotConnection,send:callTelegramGateway}){
  const due=await admin.rpc("telegram_study_notices_due");
  if(due.error)return {sent:0,state:"queue_unavailable"};
  if(due.data!==true)return {sent:0,state:"idle"};
  // Verify the connection before consuming a claim; never send to a wrong bot.
  const bot=await deps.verify();
  if(!bot.ok)return {sent:0,state:"bot_unavailable"};
  const {data,error}=await admin.rpc("claim_telegram_study_notices",{_limit:20});
  if(error)return {sent:0,state:"queue_unavailable"};
  const rows=(Array.isArray(data)?data:[]) as Notice[];
  const results=await Promise.all(rows.map(async notice=>{
    const id=Number(notice.telegram_id);
    const text=studyNoticeText(notice);
    if(!Number.isSafeInteger(id)||id<=0||!text)return false;
    const response=await deps.send("sendMessage",{chat_id:id,text});
    // The durable claim prevents duplicate sends on an uncertain response.
    const messageId=(response.data?.result as {message_id?:unknown}|undefined)?.message_id;
    return response.ok && typeof messageId==="number" && Number.isSafeInteger(messageId)&&messageId>0;
  }));
  return {sent:results.filter(Boolean).length,state:rows.length?"processed":"idle"};
}
