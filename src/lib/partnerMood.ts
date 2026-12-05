import { useEffect, useRef, useState } from "react";
import { baghdadDayKey } from "@/lib/dailyCache";
import { STUDY_SESSION_STORAGE_KEY } from "@/lib/studyTimerDisplay";
import type { StudyStatus } from "@/hooks/useStudyStatus";

const MINUTE=60_000;
const DAY=24*60*MINUTE;
export type PartnerMood="normal"|"longBreak"|"veryLongBreak"|"quietDay"|"missedYou"|"longAbsence";
export type PartnerUsage={day:string;seconds:number;lastSeen:number};
type UsageSnapshot={seconds:number;awayMs:number;now:number};
export function getPartnerMood(input:{status:StudyStatus;practicing:boolean;now:number;seconds:number;awayMs:number;breakMs:number;plannedBreakEnd?:number;planDone:boolean}):PartnerMood{
  if(input.practicing||input.status==="studying")return "normal";
  if(input.status==="rest"||input.status==="paused"){
    const extra=input.status==="rest"&&input.plannedBreakEnd&&input.plannedBreakEnd>0
      ? Math.max(0,input.now-input.plannedBreakEnd):Math.max(0,input.breakMs-15*MINUTE);
    if(extra>=15*MINUTE)return "veryLongBreak";
    if(extra>=5*MINUTE)return "longBreak";
    return "normal";
  }
  if(input.awayMs>=3*DAY)return "longAbsence";
  if(input.awayMs>=DAY)return "missedYou";
  const hour=new Date(input.now+3*60*MINUTE).getUTCHours();
  if(hour>=18&&hour<23&&input.seconds<15*60&&!input.planDone)return "quietDay";
  return "normal";
}
const read=(key:string):PartnerUsage|null=>{
  try{const p=JSON.parse(localStorage.getItem(key)??"null");return p&&typeof p.day==="string"&&Number.isFinite(p.seconds)&&p.seconds>=0&&Number.isFinite(p.lastSeen)&&p.lastSeen>0?p:null}catch{return null;}
};
// Account-scoped, device-local estimates; only visible, recently active time counts.
// No background tracking, penalties, or notifications outside the app.
export function usePartnerUsage(userId:string):UsageSnapshot{
  const [snapshot,setSnapshot]=useState<UsageSnapshot>({seconds:0,awayMs:0,now:Date.now()});
  useEffect(()=>{
    const key="tmz-partner-usage:v1:"+userId;
    const start=Date.now(),previous=read(key);
    let last=start,lastActivity=start,visible=!document.hidden;
    let awayMs=visible&&previous?Math.max(0,start-previous.lastSeen):0;
    let awayUntil=start+2*MINUTE;
    let seconds=previous?.day===baghdadDayKey(new Date(start))?previous.seconds:0;
    let day=baghdadDayKey(new Date(start));
    const tick=()=>{
      const now=Date.now(),nextDay=baghdadDayKey(new Date(now));
      const stored=read(key);
      if(nextDay!==day){day=nextDay;seconds=0;}
      if(stored?.day===day)seconds=Math.max(seconds,stored.seconds);
      if(visible&&now-lastActivity<=2*MINUTE)seconds+=Math.max(0,Math.min(30,(now-last)/1000));
      last=now;
      if(visible){try{localStorage.setItem(key,JSON.stringify({day,seconds,lastSeen:now}))}catch{}}
      setSnapshot({seconds,awayMs:now<awayUntil?awayMs:0,now});
    };
    const activity=()=>{lastActivity=Date.now()};
    const visibility=()=>{
      const now=Date.now();
      if(document.hidden){tick();visible=false;return;}
      const old=read(key);
      awayMs=old?Math.max(0,now-old.lastSeen):0;awayUntil=now+2*MINUTE;
      visible=true;last=now;lastActivity=now;tick();
    };
    tick();
    const interval=window.setInterval(tick,15_000);
    const events=["pointerdown","keydown","scroll","touchstart"] as const;
    for(const event of events)window.addEventListener(event,activity,{passive:true,capture:true});
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pagehide",tick);
    return()=>{window.clearInterval(interval);for(const event of events)window.removeEventListener(event,activity,true);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",tick);};
  },[userId]);
  return snapshot;
}
export function usePartnerMood(userId:string,status:StudyStatus,practicing:boolean,usage:UsageSnapshot,planDone:boolean){
  const started=useRef<{status:StudyStatus;at:number}>({status,at:Date.now()});
  useEffect(()=>{if(started.current.status!==status)started.current={status,at:Date.now()};},[status]);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{setNow(Date.now());const interval=window.setInterval(()=>setNow(Date.now()),15_000);return()=>window.clearInterval(interval);},[status]);
  let plannedBreakEnd:number|undefined;
  if(status==="rest"){try{const s=JSON.parse(localStorage.getItem(STUDY_SESSION_STORAGE_KEY)??"null");if(s?.userId===userId&&s.phase==="rest"&&Number.isFinite(s.restEndsAt)&&s.restEndsAt>0)plannedBreakEnd=s.restEndsAt;}catch{}}
  return getPartnerMood({status,practicing,now,seconds:usage.seconds,awayMs:usage.awayMs,breakMs:started.current.status===status?Math.max(0,now-started.current.at):0,plannedBreakEnd,planDone});
}
