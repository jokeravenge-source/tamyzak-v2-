import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import type { BookDiagram } from "@/data/interactivePhysicsBook";

type ModelProps = { figure: BookDiagram; language: AppLanguage };
const blue = "stroke-sky-500";
const purple = "stroke-violet-500";
const gold = "stroke-amber-500";
const green = "stroke-emerald-500";
const ink = "stroke-muted-foreground";
const font = "fill-current text-foreground";
const pi = Math.PI;
const tr = (l: AppLanguage, ar: string, en: string) => l === "ar" ? ar : en;
const fmt = (n: number, dec = 2) => Number(n.toFixed(dec)).toString();

// A single clock drives just the displayed model; times are slowed down for teaching.
const MotionContext=createContext({time:0});
const PlayingContext=createContext(false);
const useMotion=()=>useContext(MotionContext);
const cycle=(time:number,seconds:number)=>((time/seconds)%1+1)%1;
const phaseAt=(time:number,seconds:number)=>2*pi*cycle(time,seconds);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const clamp01=(x:number)=>Math.min(1,Math.max(0,x));
const smoothstep=(x:number)=>{const t=clamp01(x);return t*t*(3-2*t);};
// Pulses enter and leave smoothly; do not teleport across a loop boundary.
const edgeFade=(t:number)=>smoothstep(t/.10)*smoothstep((1-t)/.10);
const fieldFill=(color:string)=>color===blue?"fill-sky-500":color===gold?"fill-amber-500":color===purple?"fill-violet-500":"fill-emerald-500";
const coord=(value:number)=>Math.round(value*10)/10;
function useSequence(initial:number,order:number[],seconds:number){
 const {time}=useMotion();
 const [anchor,setAnchor]=useState({index:Math.max(0,order.indexOf(initial)),time:0});
 const advance=Math.floor(Math.max(0,time-anchor.time)/seconds);
 const stage=order[(anchor.index+advance)%order.length];
 const next=order[(anchor.index+advance+1)%order.length];
 const progress=cycle(Math.max(0,time-anchor.time),seconds);
 const transition=smoothstep((progress-.76)/.24);
 const activation=(n:number)=>(n===stage?1-transition:0)+(n===next?transition:0);
 const select=(n:number)=>setAnchor({index:Math.max(0,order.indexOf(n)),time});
 return {stage,next,select,progress,transition,activation};
}
function FlowDot({x,y,color="fill-sky-500",alpha=1}:{x:number;y:number;color?:string;alpha?:number}){
 return <g opacity={alpha} aria-hidden="true"><circle cx={x} cy={y} r="10" className={color} opacity=".18"/><circle cx={x} cy={y} r="5" className={color} stroke="white" strokeWidth="1.4"/></g>;
}
function DotOnLine({x1,y1,x2,y2,t,color,alpha}:{x1:number;y1:number;x2:number;y2:number;t:number;color?:string;alpha?:number}){
 return <FlowDot x={mix(x1,x2,t)} y={mix(y1,y2,t)} color={color} alpha={(alpha??1)*edgeFade(t)}/>;
}
function DotOnQuadratic({a,b,c,t,color,alpha}:{a:[number,number];b:[number,number];c:[number,number];t:number;color?:string;alpha?:number}){
 return <FlowDot x={(1-t)**2*a[0]+2*(1-t)*t*b[0]+t*t*c[0]} y={(1-t)**2*a[1]+2*(1-t)*t*b[1]+t*t*c[1]} color={color} alpha={alpha??edgeFade(t)}/>;
}
function Frame({ children, title, height = 290 }: { children: ReactNode; title: string; height?: number }) {
  return <svg role="img" aria-label={title} viewBox={"0 0 520 " + height} className="block h-auto w-full overflow-hidden rounded-2xl border border-border bg-background text-foreground" xmlns="http://www.w3.org/2000/svg">
    <defs><pattern id="diagram-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeOpacity=".055"/></pattern></defs>
    <rect width="520" height={height} fill="url(#diagram-grid)"/>{children}
  </svg>;
}
function Label({ x, y, children, size = 15, anchor = "middle", color = font }: { x: number; y: number; children: ReactNode; size?: number; anchor?: "middle" | "start" | "end"; color?: string }) {
  return <text x={x} y={y} textAnchor={anchor} direction="ltr" fontSize={size} fontWeight="600" className={color}>{children}</text>;
}
type Point = [number,number];
function ArrowHead({from,to,color=blue,width=3,length=9,name}:{from:Point;to:Point;color?:string;width?:number;length?:number;name?:string}){
 const dx=to[0]-from[0],dy=to[1]-from[1],distance=Math.hypot(dx,dy);
 if(distance<.5||length<.5)return null;
 const a=Math.atan2(dy,dx),d=Math.min(length,distance*.7);
 const p1=[to[0]-d*Math.cos(a-pi/6),to[1]-d*Math.sin(a-pi/6)],p2=[to[0]-d*Math.cos(a+pi/6),to[1]-d*Math.sin(a+pi/6)];
 return <path data-arrow-head={name??""} d={"M"+p1.join(",")+" L"+to.join(",")+" L"+p2.join(",")} fill="none" className={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"/>;
}
function Arrow({x1,y1,x2,y2,color=blue,width=3,dashed=false,name}:{x1:number;y1:number;x2:number;y2:number;color?:string;width?:number;dashed?:boolean;name?:string}){
 const distance=Math.hypot(x2-x1,y2-y1);
 if(distance<1)return null;
 return <g data-arrow={name??""} fill="none" className={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"><line x1={x1} y1={y1} x2={x2} y2={y2} strokeDasharray={dashed?"6 5":undefined}/><ArrowHead from={[x1,y1]} to={[x2,y2]} color={color} width={width} length={Math.min(9,distance*.55)} name={name}/></g>;
}
const quadratic=(a:Point,b:Point,c:Point,t:number):Point=>[(1-t)**2*a[0]+2*(1-t)*t*b[0]+t*t*c[0],(1-t)**2*a[1]+2*(1-t)*t*b[1]+t*t*c[1]];
const cubic=(a:Point,b:Point,c:Point,d:Point,t:number):Point=>[(1-t)**3*a[0]+3*(1-t)**2*t*b[0]+3*(1-t)*t*t*c[0]+t**3*d[0],(1-t)**3*a[1]+3*(1-t)**2*t*b[1]+3*(1-t)*t*t*c[1]+t**3*d[1]];
// A curve arrowhead is anchored to the actual curve and oriented along its tangent.
function PathHead({at,t=.5,reverse=false,color=blue,width=2,name}:{at:(t:number)=>Point;t?:number;reverse?:boolean;color?:string;width?:number;name?:string}){
 const end=at(t),a=at(clamp01(t+(reverse ? .015 : -.015))),dx=end[0]-a[0],dy=end[1]-a[1],d=Math.hypot(dx,dy);
 if(d<.001)return null;
 return <ArrowHead from={[end[0]-18*dx/d,end[1]-18*dy/d]} to={end} color={color} width={width} name={name}/>;
}
// For a field along +x, the right-hand circulation goes from +y toward +z.
// +z points toward the viewer and is projected down-left in these drawings.
function FieldLoop({x,y,r,rate,color,name}:{x:number;y:number;r:number;rate:number;color:string;name:string}){
 const at=(t:number):Point=>[x-r*.36*Math.sin(2*pi*t),y-r*Math.cos(2*pi*t)+r*.13*Math.sin(2*pi*t)];
 const d=Array.from({length:73},(_,i)=>{const [px,py]=at(i/72);return (i?"L":"M")+coord(px)+" "+coord(py);}).join(" ")+" Z";
 return <g opacity={Math.abs(rate)}><Curve d={d} color={color} width={2}/><PathHead at={at} t={.19} reverse={rate<0} color={color} name={name}/><PathHead at={at} t={.69} reverse={rate<0} color={color} name={name}/></g>;
}
function Curve({ d, color=blue, width=3, dash, opacity }: {d:string;color?:string;width?:number;dash?:string;opacity?:number|string}) {return <path d={d} className={color} fill="none" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} opacity={opacity}/>;}
function wavePath(x:number,y:number,w:number,fn:(t:number)=>number) {
  // Keep the original sampling resolution but avoid expensive string formatting on every frame.
  let path="";for(let i=0;i<=240;i++){const t=i/240;path+=(i?"L":"M")+coord(x+w*t)+" "+coord(y-fn(t))+" ";}return path;
}
function Box({ x,y,w,h,label,active=false,activation,color=blue }: {x:number;y:number;w:number;h:number;label:string;active?:boolean;activation?:number;color?:string}) {
  const weight=activation??(active?1:0);
  return <g><rect x={x} y={y} width={w} height={h} rx="10" className="fill-card stroke-border" strokeWidth="1.5"/><rect x={x} y={y} width={w} height={h} rx="10" className={"fill-primary/15 "+color} strokeWidth="2.8" opacity={weight}/><Label x={x+w/2} y={y+h/2+5} size={13}>{label}</Label></g>;
}
function Controls({children}: {children:ReactNode}) {return <div className="mt-3 space-y-3">{children}</div>;}
function Range({label,value,min,max,step=1,onChange,unit=""}: {label:string;value:number;min:number;max:number;step?:number;onChange:(v:number)=>void;unit?:string}) {
  return <label className="block rounded-xl border border-border bg-card px-3 py-2"><span className="flex items-center justify-between gap-2 text-sm font-bold"><span>{label}</span><bdi className="font-mono tabular-nums text-primary">{fmt(value)}{unit}</bdi></span><input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))} className="h-11 w-full cursor-pointer accent-primary" /></label>;
}
function Choices({values,selected,onSelect,label}: {values:string[];selected:number;onSelect:(n:number)=>void;label:string}) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2">{values.map((s,i)=><button type="button" key={i} aria-pressed={selected===i} onClick={()=>onSelect(i)} className={"min-h-11 flex-1 rounded-xl border px-3 py-2 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary "+(selected===i?"border-primary bg-primary text-primary-foreground":"border-border bg-card hover:bg-accent")}>{s}</button>)}</div>;
}
function Note({children}: {children:ReactNode}) {const playing=useContext(PlayingContext);return <p role="status" aria-live={playing?"off":"polite"} className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm leading-relaxed">{children}</p>;}
function Panel({x,y,w,h,children}:{x:number;y:number;w:number;h:number;children:ReactNode}){
 return <g><rect x={x} y={y} width={w} height={h} rx="13" className="fill-card stroke-border" strokeWidth="1.3"/>{children}</g>;
}
function Readouts({items}:{items:{label:string;value:ReactNode;tone?:"blue"|"purple"|"gold"|"green"}[]}){
 const tones={blue:"border-sky-500/25 bg-sky-500/5 text-sky-600 dark:text-sky-400",purple:"border-violet-500/25 bg-violet-500/5 text-violet-600 dark:text-violet-400",gold:"border-amber-500/25 bg-amber-500/5 text-amber-600 dark:text-amber-400",green:"border-emerald-500/25 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400"};
 return <div data-diagram-readouts className="grid grid-cols-2 gap-2 text-center">{items.map((item,i)=><div key={i} className={"min-w-0 rounded-xl border p-2 "+tones[item.tone??"blue"]}><div className="text-xs font-semibold leading-tight">{item.label}</div><div className="mt-1 break-words text-sm font-bold tabular-nums text-foreground">{item.value}</div></div>)}</div>;
}
function useLivePhase(initial=0,period=8){
 const {time}=useMotion(),[anchor,setAnchor]=useState({value:initial,time:0});
 const raw=anchor.value+(time-anchor.time)*360/period;
 const degrees=((raw%360)+360)%360;
 const slider=degrees<1e-8&&raw>0?360:Math.min(360,Math.round(degrees/15)*15);
 return {theta:degrees*pi/180,degrees,slider,seek:(value:number)=>setAnchor({value,time})};
}
function PhasePlot({x,y,w,h,theta,second="cos",firstColor=blue,secondColor=gold}:{x:number;y:number;w:number;h:number;theta:number;second?:"cos"|"negative-cos"|"sin";firstColor?:string;secondColor?:string}){
 const ay=y+h/2,amp=h*.37,at=theta/(2*pi),v=Math.sin(theta),fn=(t:number)=>second==="sin"?Math.sin(t):second==="negative-cos"?-Math.cos(t):Math.cos(t);
 return <g data-phase-plot>
  <line x1={x} y1={ay} x2={x+w} y2={ay} className="stroke-border"/>
  {[0,.25,.5,.75,1].map(v=><line key={v} x1={x+w*v} y1={y} x2={x+w*v} y2={y+h} className="stroke-border" strokeDasharray="3 4"/>)}
  <Curve d={wavePath(x,ay,w,t=>amp*Math.sin(2*pi*t))} color={firstColor} width={2.5}/>
  <Curve d={wavePath(x,ay,w,t=>amp*fn(2*pi*t))} color={secondColor} width={2.5}/>
  <line x1={x+w*at} y1={y} x2={x+w*at} y2={y+h} className={ink} strokeWidth="1.3"/>
  <circle cx={x+w*at} cy={ay-v*amp} r="4" fill="currentColor" className={fieldFill(firstColor)} stroke="white"/>
  <circle cx={x+w*at} cy={ay-fn(theta)*amp} r="4" fill="currentColor" className={fieldFill(secondColor)} stroke="white"/>
 </g>;
}
function TravelPulse({points,t,color="fill-sky-500"}:{points:Point[];t:number;color?:string}){
 const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
 let d=clamp01(t)*lengths.reduce((a,b)=>a+b,0),pos=points[0];
 for(let i=0;i<lengths.length;i++){const len=lengths[i];if(d<=len||i===lengths.length-1){const q=len?clamp01(d/len):0;pos=[mix(points[i][0],points[i+1][0],q),mix(points[i][1],points[i+1][1],q)];break;}d-=len;}
 return <FlowDot x={pos[0]} y={pos[1]} color={color} alpha={edgeFade(t)}/>;
}
function Ground({y=230}: {y?:number}) {return <g><path d={"M28 "+y+" Q260 "+(y+85)+" 492 "+y+" L492 290 L28 290Z"} className="fill-emerald-500/15"/><Curve d={"M28 "+y+" Q260 "+(y+85)+" 492 "+y} color={green} width={4}/></g>;}
function Antenna({ x,y, flip=false, scale=1 }: {x:number;y:number;flip?:boolean;scale?:number}) {
  return <g transform={"translate("+x+" "+y+") scale("+scale+")"} className={ink} fill="none" strokeWidth="3" strokeLinecap="round">
    <path d={flip?"M0 0V-50 M0 -50L-16 -33M0 -50L16 -33":"M0 0V-50 M0 -50L-16 -67M0 -50L16 -67"}/>
    <path d="M-20 0H20 M-10 0L0 -30L10 0"/>
  </g>;
}
function SatelliteIcon({x,y}: {x:number;y:number}) {return <g transform={"translate("+x+" "+y+") rotate(-14)"}><rect x="-17" y="-15" width="34" height="31" rx="5" className="fill-card stroke-muted-foreground" strokeWidth="2"/><rect x="-63" y="-9" width="40" height="20" rx="3" className="fill-sky-500/40 stroke-sky-500" strokeWidth="2"/><rect x="23" y="-9" width="40" height="20" rx="3" className="fill-sky-500/40 stroke-sky-500" strokeWidth="2"/><path d="M-23 0H-17 M17 0H23 M0 17V27" className={ink} strokeWidth="2"/><path d="M-12 25Q0 40 12 25" className="fill-violet-500/25 stroke-violet-500" strokeWidth="2"/></g>;}
function Spectrum({language:l,figure}:ModelProps) {
 const [band,setBand]=useState(0),{time}=useMotion();
 const bands=["Radio","Microwave","Infrared","Visible","UV","X-ray","Gamma"],names=["راديوية","دقيقة","تحت الحمراء","مرئية","فوق بنفسجية","سينية","غاما"];
 const cols=["#3886c6","#4f79c9","#805bc2","#16a085","#a162b6","#c06b38","#ce505c"];
 const cycles=1.4+band*1.15,theta=2*pi*cycles*time*.12;
 const lambda=448/cycles;
 return <><Frame title={figure.en} height={346}>
  <Label x={260} y={25} size={18}>{tr(l,"الطيف الكهرومغناطيسي","Electromagnetic spectrum")}</Label>
  {bands.map((b,i)=><g key={b}><rect x={16+i*70} y="43" width="66" height="52" rx="8" fill={cols[i]} opacity={i===band?1:.58} stroke={i===band?"currentColor":"none"} strokeWidth="2"/><text x={49+i*70} y="73" fontSize="11" textAnchor="middle" fontWeight="700" fill="#fff">{b}</text></g>)}
  <Panel x={16} y={108} w={488} h={80}>
   <Label x={260} y={127} size={13}>{tr(l,"زيادة التردد f","Frequency increases")}</Label><Arrow x1={32} y1={139} x2={488} y2={139} color={gold} name="increasing-frequency"/>
   <Arrow x1={488} y1={157} x2={32} y2={157} color={blue} name="increasing-wavelength"/><Label x={260} y={177} size={13}>{tr(l,"زيادة الطول الموجي λ","Wavelength increases")}</Label>
  </Panel>
  <Panel x={16} y={201} w={488} h={130}>
   <Label x={260} y={221} size={15} color="fill-sky-500">{l==="ar"?names[band]:bands[band]}</Label>
   <line x1="36" y1="267" x2="484" y2="267" className="stroke-border"/>
   <Curve d={wavePath(36,267,448,t=>27*Math.sin(2*pi*cycles*t-theta))} color={blue}/>
   <line x1="36" y1="310" x2={36+lambda} y2="310" className={ink} strokeWidth="1.5"/><path d={"M36 305V315 M"+(36+lambda)+" 305V315"} className={ink} strokeWidth="1.5"/><Label x={36+lambda/2} y={305} size={12}>λ</Label>
  </Panel>
 </Frame><Controls><Choices label={tr(l,"نوع الموجة","Spectrum band")} values={l==="ar"?names:bands} selected={band} onSelect={setBand}/><Readouts items={[{label:tr(l,"التردد النسبي","Relative frequency"),value:band===0?tr(l,"منخفض","Low"):band===6?tr(l,"مرتفع","High"):tr(l,"يزداد","Increasing"),tone:"gold"},{label:tr(l,"الطول الموجي","Wavelength"),value:band===0?tr(l,"أطول","Longest"):band===6?tr(l,"أقصر","Shortest"):tr(l,"يتناقص","Decreasing")}]}/><Note>{tr(l,"كلما زاد التردد قلّ الطول الموجي في الفراغ: c = fλ. الأشكال للمقارنة النوعية وليست بمقياس عددي.","In vacuum, c = fλ: increasing frequency reduces wavelength. The comparison is qualitative, not to scale.")}</Note></Controls></>;
}
function Induction({figure,language:l}:ModelProps) {
 const [source,setSource]=useState(0),phase=useLivePhase(45,8),field=Math.sin(phase.theta),rate=Math.cos(phase.theta);
 const circulation=source===0?rate:-rate,sourceColor=source===0?blue:purple,inducedColor=source===0?purple:blue;
 const sourceName=source===0?"E":"B",inducedName=source===0?"B":"E";
 return <><Frame title={figure.en} height={350}>
  <Label x={260} y={25} size={17}>{tr(l,source===0?"مجال كهربائي متغير يولّد مجالاً مغناطيسياً":"مجال مغناطيسي متغير يولّد مجالاً كهربائياً",source===0?"Changing E induces B":"Changing B induces E")}</Label>
  <Panel x={16} y={40} w={238} h={183}><Label x={135} y={63} size={15}>{tr(l,"المجال المتغير","Changing field")} {sourceName}</Label>
   <line x1="35" y1="135" x2="235" y2="135" className="stroke-border" strokeDasharray="5 5"/>
   <Arrow x1={135-95*field} y1={135} x2={135+95*field} y2={135} color={sourceColor} width={4} name="changing-field"/>
   <Label x={135} y={166} size={15} color={source===0?"fill-sky-500":"fill-violet-500"}>{sourceName} / {sourceName}ₘ = {fmt(field)}</Label>
   <Label x={135} y={206} size={12}>{tr(l,"الاتجاه على محور x","Direction along x")}</Label>
  </Panel>
  <Panel x={266} y={40} w={238} h={183}><Label x={385} y={63} size={15}>{tr(l,"المجال المستحث","Induced field")} {inducedName}</Label>
   <line x1="285" y1="135" x2="485" y2="135" className="stroke-border" strokeDasharray="5 5"/>
   {Math.abs(circulation)>1e-6&&<><FieldLoop x={385} y={135} r={45} rate={circulation} color={inducedColor} name="induced-circulation"/><FieldLoop x={385} y={135} r={60} rate={circulation} color={inducedColor} name="induced-circulation"/></>}
   <Label x={385} y={206} size={12}>{tr(l,"الدوران حول المحور","Circulation around axis")}</Label>
  </Panel>
  <Panel x={16} y={236} w={488} h={100}>
   <Label x={92} y={253} size={13} color={source===0?"fill-sky-500":"fill-violet-500"}>{sourceName} / {sourceName}ₘ</Label><Label x={412} y={253} size={13} color={source===0?"fill-violet-500":"fill-sky-500"}>{inducedName} / {inducedName}ₘ</Label>
   <PhasePlot x={38} y={262} w={444} h={65} theta={phase.theta} second={source===0?"cos":"negative-cos"} firstColor={sourceColor} secondColor={inducedColor}/>
  </Panel>
 </Frame><Controls><Choices values={["E → B","B → E"]} selected={source} onSelect={setSource} label="Field direction"/><Range label={tr(l,"طور التغير","Phase of change")} value={phase.slider} min={0} max={360} step={15} unit="°" onChange={phase.seek}/><Note>{tr(l,"يدور المجال المغناطيسي وفق قاعدة اليد اليمنى مع معدل تغير E؛ أما المجال الكهربائي المستحث فيتبع قانون فاراداي ويعارض تغير الفيض المغناطيسي.","Magnetic circulation follows the rate of change of E; Faraday’s law gives the opposite sign for induced electric circulation from changing magnetic flux.")}</Note></Controls></>;
}
function Capacitor({figure,language:l}:ModelProps) {
  // One slowly advancing phase drives E, plate charge, conduction I, I_d and B.
  // V and E are in phase; I = C dV/dt leads by 90 degrees.
  const {time}=useMotion();
  const degreesPerSecond=45;
  const [offset,setOffset]=useState(45);
  const rawAngle=offset+time*degreesPerSecond;
  const angle=((rawAngle%360)+360)%360;
  const theta=angle*pi/180;
  const zero=(n:number)=>Math.abs(n)<1e-6?0:n;
  const v=zero(Math.sin(theta)),rate=zero(Math.cos(theta));
  const fieldStrength=Math.abs(v),currentStrength=Math.abs(rate);
  const positive=v>0,currentRight=rate>0;
  const leftCharge=v===0?"·":positive?"+":"−",rightCharge=v===0?"·":positive?"−":"+";
  const chargeColor=(sign:string)=>sign==="+"?"fill-rose-500":sign==="−"?"fill-sky-500":"fill-muted-foreground";
  const stage=v===0?tr(l,"المجال صفر • التيار أعظمي","E = 0 • current maximum"):rate===0?tr(l,"المجال أعظمي • التيار صفر","|E| maximum • I = 0"):v*rate>0?tr(l,"شحن المتسعة","Charging capacitor"):tr(l,"تفريغ المتسعة","Discharging capacitor");
  const graphX=284,graphW=202,graphY=355;
  const graphMarker=graphX+graphW*angle/360;
  const phasePosition=angle<1e-8&&rawAngle>0?360:Math.min(360,Math.round(angle/15)*15);
  const currentArrow=(a:number,b:number,y:number,name:string,dashed=false)=><Arrow x1={currentRight?a:b} y1={y} x2={currentRight?b:a} y2={y} width={3} color={gold} dashed={dashed} name={name}/>;
  return <><Frame title={figure.en} height={432}>
    <Label x={260} y={24} size={18}>{tr(l,"تيار الإزاحة في المتسعة","Displacement current in a capacitor")}</Label>
    <rect x="16" y="38" width="488" height="226" rx="15" className="fill-card stroke-border" strokeWidth="1.5"/>
    {/* A closed AC circuit with the sole insulating gap between the two plates. */}
    <Curve d="M180 136 H61 V224 H238 M340 136 H459 V224 H282" color={ink} width={3.5}/>
    <circle cx="260" cy="224" r="22" className="fill-background stroke-muted-foreground" strokeWidth="2.5"/>
    <Curve d={wavePath(246,224,28,t=>6*Math.sin(2*pi*t))} color={ink} width={2}/>
    <Label x={260} y={257} size={15}>{tr(l,"مصدر متناوب","AC source")}</Label>
    <rect x="180" y="76" width="12" height="120" rx="4" className="fill-muted-foreground"/>
    <rect x="328" y="76" width="12" height="120" rx="4" className="fill-muted-foreground"/>
    <rect x="180" y="76" width="12" height="120" rx="4" className={chargeColor(leftCharge)} opacity={fieldStrength*.9}/>
    <rect x="328" y="76" width="12" height="120" rx="4" className={chargeColor(rightCharge)} opacity={fieldStrength*.9}/>
    <rect x="204" y="76" width="112" height="120" rx="8" className="fill-sky-500/5 stroke-sky-500/25" strokeDasharray="4 4"/>
    <Label x={260} y={60} size={15}>{tr(l,"فراغ عازل","Vacuum gap")}</Label>
    <Label x={118} y={111} size={15} color="fill-amber-500">{tr(l,"تيار توصيل","Wire current")}</Label>
    <Label x={402} y={111} size={15} color="fill-amber-500">{tr(l,"تيار توصيل","Wire current")}</Label>
    <g data-capacitor-charge="left" opacity={v===0?.45:.25+.75*fieldStrength}>
      {[91,116,141,166,191].map(y=><Label key={y} x={198} y={y} size={14} color={chargeColor(leftCharge)}>{leftCharge}</Label>)}
    </g>
    <g data-capacitor-charge="right" opacity={v===0?.45:.25+.75*fieldStrength}>
      {[91,116,141,166,191].map(y=><Label key={y} x={322} y={y} size={14} color={chargeColor(rightCharge)}>{rightCharge}</Label>)}
    </g>
    {/* Blue E arrows show field direction, not motion of charge. Gold is always current. */}
    {v!==0&&<g data-capacitor-field="electric" opacity={fieldStrength}>
      {[92,180].map(y=><Arrow key={y} x1={positive?213:307} y1={y} x2={positive?307:213} y2={y} color={blue} width={3} name="capacitor-electric-field"/>)}
    </g>}
    <Label x={260} y={115} size={14} color="fill-sky-500">{v===0?"E = 0":"E"}</Label>
    {rate!==0&&<g data-capacitor-current="conduction" opacity={currentStrength}>
      {currentArrow(75,165,136,"capacitor-wire-current")}
      {currentArrow(355,445,136,"capacitor-wire-current")}
    </g>}
    {rate!==0&&<g data-capacitor-current="displacement" opacity={currentStrength}>
      {currentArrow(213,307,136,"displacement-current",true)}
    </g>}
    <Label x={118} y={159} size={15} color="fill-amber-500">{rate===0?"I = 0":"I"}</Label>
    <Label x={402} y={159} size={15} color="fill-amber-500">{rate===0?"I = 0":"I"}</Label>
    <Label x={260} y={159} size={14} color="fill-amber-500">{rate===0?"I_d = 0":"I_d"}</Label>

    {/* Magnetic circulation gets its own inset instead of obscuring the plates. */}
    <rect x="16" y="274" width="242" height="144" rx="14" className="fill-card stroke-border"/>
    <Label x={137} y={296} size={15} color="fill-violet-500">{tr(l,"المجال المغناطيسي B","Magnetic field B")}</Label>
    <line x1="39" y1="352" x2="235" y2="352" className="stroke-border" strokeDasharray="4 5" strokeWidth="1.5"/>
    {rate!==0&&<>
      <g opacity={currentStrength}>{currentArrow(40,100,352,"magnetic-axis-current")}{currentArrow(174,234,352,"magnetic-axis-current")}</g>
      <FieldLoop x={137} y={352} r={40} rate={rate} color={purple} name="displacement-magnetic-circulation"/>
    </>}
    <Label x={137} y={409} size={12} color="fill-violet-500">{rate===0?tr(l,"B = 0","B = 0"):tr(l,"دوران B حول اتجاه التيار","B circles the current axis")}</Label>

    {/* A normalized phase plot makes the 90-degree lead immediately visible. */}
    <rect x="268" y="274" width="236" height="144" rx="14" className="fill-card stroke-border"/>
    <Label x={313} y={296} size={13} color="fill-sky-500">E ∝ V</Label>
    <Label x={446} y={296} size={13} color="fill-amber-500">I = I_d</Label>
    <line x1={graphX} y1={graphY} x2={graphX+graphW} y2={graphY} className="stroke-muted-foreground" strokeWidth="1" opacity=".6"/>
    {[0,90,180,270,360].map(deg=><g key={deg}><line x1={graphX+graphW*deg/360} y1="312" x2={graphX+graphW*deg/360} y2="395" className="stroke-border" strokeDasharray="2 4"/><Label x={graphX+graphW*deg/360} y={409} size={12}>{deg}°</Label></g>)}
    <Curve d={wavePath(graphX,graphY,graphW,t=>31*Math.sin(2*pi*t))} color={blue} width={2.5}/>
    <Curve d={wavePath(graphX,graphY,graphW,t=>31*Math.cos(2*pi*t))} color={gold} width={2.5}/>
    <line x1={graphMarker} y1="309" x2={graphMarker} y2="395" className="stroke-muted-foreground" strokeWidth="1.5"/>
    <circle data-capacitor-phase-marker="E" cx={graphMarker} cy={graphY-31*v} r="4" className="fill-sky-500" stroke="white" strokeWidth="1"/>
    <circle data-capacitor-phase-marker="I" cx={graphMarker} cy={graphY-31*rate} r="4" className="fill-amber-500" stroke="white" strokeWidth="1"/>
  </Frame><Controls>
    <div className="grid grid-cols-2 gap-2 text-center" aria-label={tr(l,"حالة المتسعة","Capacitor state")}>
      <div className="rounded-xl border border-sky-500/25 bg-sky-500/5 p-2"><div className="text-xs font-semibold text-sky-600 dark:text-sky-400">E / Eₘ</div><bdi data-capacitor-value="E" className="font-mono font-bold tabular-nums">{fmt(v)}</bdi></div>
      <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-2"><div className="text-xs font-semibold text-amber-600 dark:text-amber-400">I / Iₘ = I_d / Iₘ</div><bdi data-capacitor-value="I" className="font-mono font-bold tabular-nums">{fmt(rate)}</bdi></div>
    </div>
    <Range label={tr(l,"طور الفولتية المتناوبة","AC voltage phase")} min={0} max={360} step={15} unit="°" value={phasePosition} onChange={deg=>setOffset(deg-time*degreesPerSecond)}/>
    <Note><strong>{stage}</strong> · <bdi>I<sub>c</sub> = I<sub>d</sub> = ε₀ dΦ<sub>E</sub>/dt</bdi><br/>{tr(l,"E يعتمد على الفولتية الآنية، بينما تيار الإزاحة والمجال المغناطيسي يعتمدان على معدل تغيرها. تيار التوصيل في الأسلاك وتيار الإزاحة في الفراغ متساويان في الدائرة المثالية، ولا تتنقل الشحنات بين اللوحين.","E follows the instantaneous voltage; displacement current and magnetic circulation follow its rate of change. In an ideal capacitor the conduction current in the wires equals the displacement current in the gap; no charges travel between the plates.")}</Note>
  </Controls></>;
}
function Diffraction({figure,language:l}:ModelProps) {
 const [length,setLength]=useState(55),{time}=useMotion(),travel=cycle(time,5.2);
 const a:Point=[454,163],b:Point=[350,65],c:Point=[258,73],d:Point=[194,102],e:Point=[63,180];
 const out=(t:number)=>cubic(a,b,c,d,t),incoming=(t:number)=>quadratic(d,[146,115],e,t);
 const route=(t:number)=>t<.55?out(t/.55):incoming((t-.55)/.45);
 return <><Frame title={figure.en} height={322}>
  <Label x={260} y={25} size={17}>{tr(l,"حيود الموجات حول العائق","Wave diffraction around an obstacle")}</Label>
  <Panel x={16} y={40} w={488} h={238}>
   <path d="M20 233L95 233Q158 217 207 136Q251 64 291 132Q345 227 409 233H500V273H20Z" className="fill-emerald-500/15 stroke-emerald-500" strokeWidth="2"/>
   <Antenna x={454} y={233}/><Antenna x={63} y={233} scale={.8}/>
   <Curve d={"M"+a.join(" ")+" C"+b.join(" ")+" "+c.join(" ")+" "+d.join(" ")+" Q146 115 "+e.join(" ")} color={blue} width={3.5}/>
   <PathHead at={out} t={.45} color={blue} name="diffraction-outgoing"/><PathHead at={incoming} t={.92} color={blue} name="diffraction-to-receiver"/>
   {[0,1,2,3].map(i=>{const t=cycle(travel+i*.25,1),p=route(t),q=route(Math.min(1,t+.012)),r=route(Math.max(0,t-.012)),angle=Math.atan2(q[1]-r[1],q[0]-r[0])*180/pi;return <g key={i} transform={"translate("+p[0]+" "+p[1]+") rotate("+angle+")"} opacity={edgeFade(t)*(.35+.65*length/100)}><Curve d={`M0 -${10+length*.18} Q${5+length*.10} 0 0 ${10+length*.18}`} color={blue} width={2.5}/></g>})}
   <Label x={63} y={255} size={13}>{tr(l,"المستقبل","Receiver")}</Label><Label x={454} y={255} size={13}>{tr(l,"المرسل","Transmitter")}</Label><Label x={260} y={252} size={14}>{tr(l,"العائق","Obstacle")}</Label>
  </Panel>
  <Label x={260} y={302} size={14}>{tr(l,"أثر الحيود النسبي","Relative diffraction")} · {length}%</Label>
  <rect x="65" y="309" width="390" height="6" rx="3" className="fill-muted"/><rect x="65" y="309" width={390*length/100} height="6" rx="3" className="fill-sky-500"/>
 </Frame><Controls><Range label={tr(l,"الطول الموجي النسبي","Relative wavelength")} min={10} max={100} value={length} onChange={setLength} unit="%" /><Note>{tr(l,"تنتقل الجبهات من المرسل إلى المستقبل على المسار المنحني؛ يزداد وضوح الحيود عندما يزداد الطول الموجي بالنسبة للعائق. المؤشر نوعي.","Wavefronts travel from transmitter to receiver around the obstacle. Longer wavelength relative to obstacle size makes diffraction more pronounced; this indicator is qualitative.")}</Note></Controls></>;
}
function EMWave({figure,language:l}:ModelProps) {
 const [cycles,setCycles]=useState(2),phase=useLivePhase(0,6),theta=phase.theta;
 const f=(t:number)=>Math.sin(2*pi*cycles*t-theta);
 return <><Frame title={figure.en} height={421}>
  <Label x={260} y={25} size={17}>{tr(l,"المجالان المتعامدان في الموجة","Perpendicular E and B fields")}</Label>
  <Panel x={16} y={40} w={488} h={211}>
   <Arrow x1={83} y1={143} x2={484} y2={143} color={ink} name="wave-propagation"/>
   <Arrow x1={83} y1={143} x2={83} y2={66} color={ink} width={1.5}/><Label x={83} y={58} color="fill-sky-500" size={13}>+E (y)</Label>
   <Arrow x1={83} y1={143} x2={39} y2={187} color={ink} width={1.5}/><Label x={49} y={205} size={12} color="fill-violet-500">+B (z)</Label>
   <Curve d={wavePath(83,143,390,t=>57*f(t))} color={blue} width={3}/>
   <Curve d={Array.from({length:121},(_,i)=>{const t=i/120,a=f(t);return (i?"L":"M")+coord(83+390*t-24*a)+" "+coord(143+24*a);}).join(" ")} color={purple} width={3}/>
   {[.12,.28,.44,.60,.76,.92].map(t=>{const a=f(t),x=83+390*t;return <g key={t}><Arrow x1={x} y1={143} x2={x} y2={143-57*a} color={blue} width={1.8} name="wave-electric-field"/><Arrow x1={x} y1={143} x2={x-24*a} y2={143+24*a} color={purple} width={1.8} name="wave-magnetic-field"/></g>})}
   <Label x={260} y={235} size={13}>{tr(l,"اتجاه الانتشار E × B (+x)","E × B → propagation (+x)")}</Label>
  </Panel>
  <Panel x={16} y={264} w={488} h={67}><Label x={40} y={281} color="fill-sky-500" size={14}>E</Label><line x1="65" y1="299" x2="487" y2="299" className="stroke-border"/><Curve d={wavePath(65,299,422,t=>20*f(t))} color={blue}/><circle cx="65" cy={299-20*f(0)} r="4" className="fill-sky-500"/></Panel>
  <Panel x={16} y={340} w={488} h={67}><Label x={40} y={357} color="fill-violet-500" size={14}>B</Label><line x1="65" y1="375" x2="487" y2="375" className="stroke-border"/><Curve d={wavePath(65,375,422,t=>20*f(t))} color={purple}/><circle cx="65" cy={375-20*f(0)} r="4" className="fill-violet-500"/></Panel>
 </Frame><Controls><Range label={tr(l,"الطور","Phase")} min={0} max={360} step={15} unit="°" value={phase.slider} onChange={phase.seek}/><Range label={tr(l,"عدد الدورات المعروضة","Displayed cycles")} min={1} max={4} step={.5} value={cycles} onChange={setCycles}/><Readouts items={[{label:tr(l,"فرق الطور E و B","E–B phase difference"),value:"0°"},{label:tr(l,"زاوية المجالين","Field angle"),value:"90°",tone:"purple"}]}/><Note>{tr(l,"المجالان متعامدان ويتذبذبان في الطور نفسه. الرسمان السفليان يبينان تطابق الطور، بينما الرسم العلوي يبيّن التعامد واتجاه الانتشار.","The fields are perpendicular and oscillate in phase. The separate traces show their matching phase; the projection shows perpendicular fields and propagation.")}</Note></Controls></>;
}
function Hertz({figure,language:l}:ModelProps) {
 const [alignment,setAlignment]=useState(0),[pulse,setPulse]=useState(true),{time}=useMotion(),[sentAt,setSentAt]=useState(0);
 const progress=cycle(Math.max(0,time-sentAt),5.5),gain=Math.abs(Math.cos(alignment*pi/180)),received=pulse&&alignment<=15&&progress>.76;
 const phase=!pulse?0:progress<.2?0:progress<.76?1:2;
 return <><Frame title={figure.en} height={340}>
  <Label x={260} y={25} size={18}>{tr(l,"تجربة هرتز","Hertz’s experiment")}</Label>
  <Panel x={16} y={40} w={488} h={224}>
   <Box x={26} y={116} w={100} h={70} label={tr(l,"ملف حث","Induction coil")} activation={pulse?1:0}/>
   <Curve d="M126 136H170V91 M126 165H170V207" color={ink}/>
   <circle cx="170" cy="108" r="10" className="fill-sky-500"/><circle cx="170" cy="190" r="10" className="fill-sky-500"/>
   {pulse&&progress<.2&&<g opacity={edgeFade(progress/.2)}><Curve d="M170 119L159 142L181 147L170 179" color={gold} width={4}/></g>}
   {[0,1,2].map(i=>{const t=(progress-.12-i*.07)/.62;const x=194+clamp01(t)*176;return pulse&&t>0&&t<1?<g key={i} opacity={edgeFade(t)}><Curve d={"M"+x+" 111 Q"+(x+22)+" 148 "+x+" 185"} color={blue} width={2.6}/></g>:null;})}
   <g transform={"rotate("+alignment+" 431 148)"}><path d="M419 104 A45 45 0 1 0 443 104" className={ink} fill="none" strokeWidth="5"/>{received&&<g opacity={edgeFade((progress-.76)/.24)}><Curve d="M419 104L426 96L434 108L443 104" color={gold} width={4}/></g>}</g>
   <Arrow x1={195} y1={222} x2={373} y2={222} color={blue} width={2} name="hertz-propagation"/>
   <Label x={170} y={250} size={13}>{tr(l,"المرسل","Transmitter")}</Label><Label x={431} y={250} size={13}>{tr(l,"حلقة الاستقبال","Receiver ring")}</Label>
  </Panel>
  {["Spark","Wave","Receiver"].map((label,i)=><g key={label}><Box x={16+i*164} y={279} w={158} h={43} label={l==="ar"?["الشرارة","الموجة","الاستقبال"][i]:label} activation={pulse&&phase===i?1:0} color={i===1?blue:gold}/></g>)}
 </Frame><Controls><Range label={tr(l,"زاوية محاذاة فتحة الحلقة","Ring gap alignment")} min={0} max={90} step={5} unit="°" value={alignment} onChange={setAlignment}/><button type="button" onClick={()=>{setSentAt(time);setPulse(p=>!p)}} aria-pressed={pulse} className="min-h-11 w-full rounded-xl bg-primary px-4 font-bold text-primary-foreground">{pulse?tr(l,"إيقاف الإشارة","Reset pulse"):tr(l,"إرسال نبضة افتراضية","Send simulated pulse")}</button><Readouts items={[{label:tr(l,"الإشارة النسبية","Relative alignment"),value:Math.round(gain*100)+"%"},{label:tr(l,"الاستقبال","Detection"),value:received?tr(l,"شرارة","Spark"):pulse?tr(l,"قيد الانتقال","In progress"):tr(l,"متوقف","Stopped"),tone:"gold"}]}/><Note>{tr(l,"تظهر الشرارة في المرسل أولاً، ثم تنتشر النبضة وتصل الحلقة. يُشاهد الشرر عند محاذاة مناسبة؛ المحاكاة مفاهيمية.","First the transmitting spark emits a pulse, then the pulse reaches the loop. A visible spark requires suitable alignment; this is a conceptual simulation.")}</Note></Controls></>;
}
const dipoleSteps=[
 ["Charges move apart","تتحرك الشحنات مبتعدة","Voltage increases; field lines extend outward."],
 ["Maximum emf","أقصى قوة دافعة","Charges reach the ends; their instantaneous velocity is zero."],
 ["Charges converge","تتقارب الشحنات","Voltage decreases and field lines converge."],
 ["Polarity reversal","انعكاس القطبية","The bars reverse polarity and the previous field separates."],
 ["Wavefront emission","انبعاث جبهة الموجة","Closed field loops propagate outward from the dipole."]
];
function Dipole({figure,language:l}:ModelProps) {
 const seq=useSequence(Math.max(0,Math.min(4,figure.id-7)),[0,1,2,3,4],2.6),{stage,next,select:setStage,progress,transition}=seq;
 const {time}=useMotion(),[showB,setShowB]=useState(true);
 const keyframes=[45,90,135,225,315],deg=mix(keyframes[stage],next===0?405:keyframes[next],transition),theta=deg*pi/180;
 const v=Math.sin(theta),current=Math.abs(Math.cos(theta))<1e-6?0:Math.cos(theta),reverse=v<0,field=Math.abs(v);
 const travel=cycle(time,4.4),radius=33+43*field;
 const polarity=(positive:boolean)=>positive?"fill-rose-500":"fill-sky-500";
 const upper=reverse?"−":"+",lower=reverse?"+":"−";
 return <><Frame title={figure.en} height={389}>
  <Label x={260} y={25} size={17}>{l==="ar"?dipoleSteps[stage][1]:dipoleSteps[stage][0]}</Label>
  <Panel x={16} y={42} w={275} h={250}>
   <Label x={151} y={62} size={14}>{tr(l,"ثنائي القطب المهتز","Oscillating dipole")}</Label>
   <Box x={26} y={133} w={89} h={64} label={tr(l,"مهتز","Oscillator")} active/>
   <Curve d="M115 151H134V97H163 M115 177H134V237H163" color={ink} width={2.5}/>
   <rect x="160" y="86" width="15" height="65" rx="4" className={polarity(!reverse)} opacity={.25+.75*field}/>
   <rect x="160" y="179" width="15" height="65" rx="4" className={polarity(reverse)} opacity={.25+.75*field}/>
   {[99,121,143].map(y=><Label key={y} x={167.5} y={y} size={13} color="fill-white">{field>.04?upper:"·"}</Label>)}
   {[192,214,236].map(y=><Label key={y} x={167.5} y={y} size={13} color="fill-white">{field>.04?lower:"·"}</Label>)}
   {field>.001&&[0,1,2].map(i=>{const a:Point=[175,111-i*7],b:Point=[185+radius+i*14,91-i*6],c:Point=[185+radius+i*14,239+i*6],d:Point=[175,219+i*7],at=(t:number)=>cubic(a,b,c,d,t);return <g key={i} opacity={field}><Curve d={"M"+a.join(" ")+" C"+b.join(" ")+" "+c.join(" ")+" "+d.join(" ")} color={blue} width={2.3}/><PathHead at={at} t={.30} reverse={reverse} color={blue} name="dipole-electric-field"/><PathHead at={at} t={.70} reverse={reverse} color={blue} name="dipole-electric-field"/></g>;})}
   {current!==0&&<g opacity={Math.abs(current)}><Arrow x1={150} y1={current>0?147:91} x2={150} y2={current>0?91:147} color={gold} name="upper-charge-motion" width={2}/><Arrow x1={150} y1={current>0?183:239} x2={150} y2={current>0?239:183} color={gold} name="lower-charge-motion" width={2}/></g>}
   <Label x={151} y={278} size={12} color="fill-amber-500">{tr(l,"اتجاه الحركة التقليدي","Conventional charge motion")}</Label>
  </Panel>
  <Panel x={301} y={42} w={203} h={250}>
   <Label x={402} y={62} size={14}>{tr(l,"الموجة المنبعثة","Emitted wave")}</Label>
   <line x1="313" y1="165" x2="489" y2="165" className="stroke-border" strokeDasharray="4 4"/>
   <Arrow x1={314} y1={260} x2={487} y2={260} color={gold} name="dipole-wave-propagation" width={2}/>
   {[0,1,2].map(i=>{const t=cycle(travel+i/3,1),cx=327+147*t,rx=10+5*t,ry=34+20*t,at=(q:number):Point=>[cx+rx*Math.cos(2*pi*q),165+ry*Math.sin(2*pi*q)];return <g key={i} opacity={edgeFade(t)}><ellipse cx={cx} cy="165" rx={rx} ry={ry} className={blue} fill="none" strokeWidth="2.5"/><PathHead at={at} t={.05} reverse={i%2===1} color={blue} name="emitted-field-loop"/><PathHead at={at} t={.55} reverse={i%2===1} color={blue} name="emitted-field-loop"/>{showB&&<ellipse cx={cx} cy="165" rx={rx+5} ry="9" className={purple} fill="none" strokeWidth="2"/>}</g>;})}
   <Label x={402} y={278} size={12}>{tr(l,"انتشار للخارج","Outward propagation")}</Label>
  </Panel>
  <Panel x={16} y={304} w={488} h={70}>
   <Label x={34} y={325} anchor="start" size={13} color="fill-sky-500">E · {fmt(v)}</Label>
   <Label x={34} y={351} anchor="start" size={13} color="fill-amber-500">I · {fmt(current)}</Label>
   {showB&&<><circle cx="320" cy="339" r="15" className={purple} fill="none" strokeWidth="2" opacity={current===0?.3:1}/><Label x={320} y={344} size={16} color="fill-violet-500">{current===0?"0":current>0?"×":"•"}</Label><Label x={411} y={344} size={12} color="fill-violet-500">{tr(l,"المجال B القريب","Near-field B")}</Label></>}
  </Panel>
 </Frame><Controls><Choices values={["7","8","9","10","11"]} selected={stage} onSelect={setStage} label={tr(l,"خطوات توليد الموجة","Wave generation stages")}/><label className="flex min-h-11 items-center gap-3 rounded-xl border p-3 text-sm font-semibold"><input type="checkbox" checked={showB} onChange={e=>setShowB(e.target.checked)} className="size-5 accent-primary"/>{tr(l,"إظهار رموز المجال المغناطيسي","Show magnetic field symbols")}</label><Note><strong>{l==="ar"?dipoleSteps[stage][1]:dipoleSteps[stage][0]}</strong> · {l==="ar"?["تزداد الفولتية وتمتد خطوط المجال.","تبلغ الفولتية أقصاها، والتيار اللحظي صفر.","تقل الفولتية وتتقارب خطوط المجال.","تنعكس قطبية ثنائي القطب وتتحرك الجبهة السابقة للخارج.","تستمر جبهات الموجة المنبعثة بالانتشار."][stage]:dipoleSteps[stage][2]} {tr(l,"الرسم تمثيل تعليمي للحقول، وليس مساراً لجسيمات في الفراغ.","The field loops are schematic, not trajectories of particles.")}</Note></Controls></>;
}
function Resonance({figure,language:l}:ModelProps) {
 const [ind,setInd]=useState(6.4),[cap,setCap]=useState(1.9),f=1/(2*pi*Math.sqrt(ind*1e-6*cap*1e-12))/1e6;
 const phase=useLivePhase(90,Math.max(3.5,8- Math.min(f,160)/40)),charge=Math.sin(phase.theta),current=Math.abs(Math.cos(phase.theta))<1e-6?0:Math.cos(phase.theta);
 const e=charge*charge,b=current*current;
 return <><Frame title={figure.en} height={372}>
  <Label x={260} y={25} size={18}>{tr(l,"دائرة الاهتزاز LC","LC oscillation circuit")}</Label>
  <Panel x={16} y={40} w={488} h={226}>
   <Curve d="M124 80H395V119 M395 183V235H124V195 M124 111V80" color={ink} width={3}/>
   <Curve d="M124 111 q-28 10 0 20 q-28 10 0 20 q-28 10 0 20 q-28 10 0 24" color={purple} width={4}/>
   <line x1="365" y1="119" x2="425" y2="119" className={blue} strokeWidth="6"/><line x1="365" y1="183" x2="425" y2="183" className={blue} strokeWidth="6"/>
   <Arrow x1={350} y1={195} x2={440} y2={105} color={ink} width={1.5} name="variable-capacitance"/>
   <Label x={86} y={158} color="fill-violet-500">L</Label><Label x={459} y={155} color="fill-sky-500">C</Label>
   <Label x={395} y={109} size={18}>{Math.abs(charge)<.05?"·":charge>0?"+":"−"}</Label><Label x={395} y={204} size={18}>{Math.abs(charge)<.05?"·":charge>0?"−":"+"}</Label>
   {current!==0&&<g opacity={Math.abs(current)}><Arrow x1={current>0?158:338} y1={80} x2={current>0?338:158} y2={80} color={gold} name="lc-current-top"/><Arrow x1={current>0?338:158} y1={235} x2={current>0?158:338} y2={235} color={gold} name="lc-current-bottom"/></g>}
   <Label x={260} y={151} size={14} color="fill-sky-500">Q / Qₘ = {fmt(charge)}</Label><Label x={260} y={174} size={14} color="fill-amber-500">I / Iₘ = {fmt(current)}</Label>
  </Panel>
  <Panel x={16} y={279} w={488} h={78}>
   <Label x={140} y={302} size={13} color="fill-sky-500">{tr(l,"طاقة المتسعة","Capacitor energy")}</Label><rect x="36" y="313" width="208" height="13" rx="5" className="fill-muted"/><rect x="36" y="313" width={208*e} height="13" rx="5" className="fill-sky-500"/><Label x={140} y={344} size={12}>{Math.round(e*100)}%</Label>
   <Label x={380} y={302} size={13} color="fill-violet-500">{tr(l,"طاقة الملف","Inductor energy")}</Label><rect x="276" y="313" width="208" height="13" rx="5" className="fill-muted"/><rect x="276" y="313" width={208*b} height="13" rx="5" className="fill-violet-500"/><Label x={380} y={344} size={12}>{Math.round(b*100)}%</Label>
  </Panel>
 </Frame><Controls><Range label={tr(l,"الحث الذاتي L","Inductance L")} value={ind} min={.5} max={20} step={.1} unit=" μH" onChange={setInd}/><Range label={tr(l,"السعة C","Capacitance C")} value={cap} min={.5} max={20} step={.1} unit=" pF" onChange={setCap}/><Readouts items={[{label:tr(l,"تردد الرنين","Resonant frequency"),value:fmt(f,3)+" MHz"},{label:tr(l,"الطول الموجي","Wavelength"),value:fmt(300/f,3)+" m",tone:"purple"}]}/><Note><bdi>fᵣ = 1 / (2π√LC)</bdi> · {tr(l,"تنتقل الطاقة بين المجال الكهربائي للمتسعة والمجال المغناطيسي للملف دون فقد في الدائرة المثالية.","In an ideal LC circuit energy transfers between the capacitor’s electric field and the inductor’s magnetic field without loss.")}</Note></Controls></>;
}
function AntennaLength({figure,language:l}:ModelProps) {
 const [ground,setGround]=useState(figure.id===14?1:0),[freq,setFreq]=useState(200),[low,setLow]=useState(false);
 const hz=low?freq*1e3:freq*1e6,wavelength=3e8/hz,len=wavelength/(ground?4:2);
 const phase=useLivePhase(45,7),v=Math.cos(phase.theta),i=Math.sin(phase.theta),voltage=(t:number)=>v*Math.cos(pi*t/(ground?2:1)),current=(t:number)=>i*Math.sin(pi*t/(ground?2:1));
 const display=(n:number)=>n>=1000?fmt(n/1000,3)+" km":n>=1?fmt(n,3)+" m":fmt(n*100,2)+" cm";
 return <><Frame title={figure.en} height={380}>
  <Label x={260} y={25} size={17}>{tr(l,ground?"هوائي ربع الموجة المؤرّض":"هوائي نصف الموجة",ground?"Grounded quarter-wave antenna":"Half-wave dipole antenna")}</Label>
  <Panel x={16} y={40} w={488} h={156}>
  {ground?<><line x1="230" y1="54" x2="230" y2="119" className={ink} strokeWidth="7" strokeLinecap="round"/><Curve d="M35 120H485" color={green} width={2.8}/><rect x="35" y="120" width="450" height="59" className="fill-emerald-500/10"/><line x1="230" y1="120" x2="230" y2="180" className={ink} strokeWidth="4" strokeDasharray="5 5"/><Arrow x1={187} y1={86} x2={187} y2={54} color={ink} width={1.5} name="quarter-length-top"/><Arrow x1={187} y1={86} x2={187} y2={120} color={ink} width={1.5} name="quarter-length-bottom"/><Label x={158} y={90} size={14}>λ/4</Label><Label x={355} y={89} size={13}>{tr(l,"هوائي حقيقي","Real antenna")}</Label><Label x={355} y={151} size={13}>{tr(l,"الصورة الأرضية","Ground image")}</Label></>:<>
   <line x1="55" y1="115" x2="250" y2="115" className={ink} strokeWidth="8" strokeLinecap="round"/><line x1="270" y1="115" x2="465" y2="115" className={ink} strokeWidth="8" strokeLinecap="round"/>
   <Curve d="M250 115V150 M270 115V150" color={ink}/><Arrow x1={345} y1={158} x2={273} y2={147} color={ink} width={1.5} name="feed-point-label"/><Label x={394} y={162} size={13}>{tr(l,"التغذية","Feed point")}</Label>
   <Arrow x1={260} y1={79} x2={55} y2={79} color={ink} width={1.5}/><Arrow x1={260} y1={79} x2={465} y2={79} color={ink} width={1.5}/><Label x={260} y={70} size={14}>λ/2</Label>
  </>}
  </Panel>
  <Panel x={16} y={208} w={488} h={76}>
   <Label x={39} y={228} size={14} color="fill-sky-500">V</Label><line x1="72" y1="247" x2="485" y2="247" className="stroke-border"/><Curve d={wavePath(72,247,413,t=>26*voltage(t))} color={blue}/><Label x={260} y={279} size={11}>{tr(l,"أكبر فولتية عند الطرف","Voltage largest at the end(s)")}</Label>
  </Panel>
  <Panel x={16} y={293} w={488} h={76}>
   <Label x={39} y={313} size={14} color="fill-amber-500">I</Label><line x1="72" y1="332" x2="485" y2="332" className="stroke-border"/><Curve d={wavePath(72,332,413,t=>26*current(t))} color={gold}/><Label x={260} y={364} size={11}>{tr(l,"أكبر تيار عند نقطة التغذية","Current largest at the feed point")}</Label>
  </Panel>
 </Frame><Controls><Choices values={["λ/2","λ/4"]} selected={ground} onSelect={setGround} label={tr(l,"نوع الهوائي","Antenna type")}/><Choices values={["MHz","kHz"]} selected={low?1:0} onSelect={n=>{setLow(n===1);setFreq(n===1?20:200)}} label={tr(l,"وحدة التردد","Frequency unit")}/><Range label={tr(l,"تردد الإشارة","Signal frequency")} value={freq} min={low?20:30} max={low?200:300} step={low?10:5} unit={low?" kHz":" MHz"} onChange={setFreq}/><Readouts items={[{label:"λ = c/f",value:display(wavelength)},{label:"L = λ/"+(ground?4:2),value:display(len),tone:"gold"}]}/><Note>{tr(l,"تفصل المنحنيات الفولتية عن التيار: عقدة التيار عند الطرف، وبطن التيار عند نقطة التغذية. الأبعاد تخطيطية وليست بمقياس الرسم.","Separate voltage and current profiles show the current node at the end and current antinode at the feed point. Dimensions are schematic.")}</Note></Controls></>;
}
function Circuit({figure,language:l}:ModelProps) {
 const tx=figure.id===15,seq=useSequence(0,[0,1,2],2.6),{stage,select:setStage,progress,activation}=seq,[tune,setTune]=useState(90);
 const {time}=useMotion(),theta=phaseAt(time,3.2),strength=Math.max(0,1-Math.abs(100-tune)/35);
 const labels=tx?["Oscillator / LC","Mutual induction","Antenna / wave"]:["Antenna / wave","Mutual induction","Resonance / output"];
 const short=tx?[tr(l,"مهتز LC","LC oscillator"),tr(l,"حث متبادل","Induction"),tr(l,"هوائي","Antenna")]:[tr(l,"هوائي","Antenna"),tr(l,"حث متبادل","Induction"),tr(l,"دائرة رنين","Tuned LC")];
 return <><Frame title={figure.en} height={337}>
  <Label x={260} y={25} size={18}>{tr(l,tx?"دائرة الإرسال":"دائرة الاستقبال",tx?"Transmission circuit":"Receiving circuit")}</Label>
  <Panel x={16} y={40} w={488} h={171}>
   {short.map((label,i)=><g key={i}><Box x={23+i*164} y={110} w={146} h={69} label={label} activation={activation(i)} color={i===1?purple:i===2?gold:blue}/><circle cx={96+i*164} cy="86" r="13" className={i===stage?"fill-primary":"fill-muted"}/><Label x={96+i*164} y={91} size={13} color={i===stage?"fill-primary-foreground":font}>{i+1}</Label></g>)}
   <Arrow x1={170} y1={143} x2={186} y2={143} color={blue} width={2} name="circuit-first-stage"/><Arrow x1={334} y1={143} x2={350} y2={143} color={purple} width={2} name="circuit-second-stage"/>
   {stage<2&&<DotOnLine x1={stage===0?170:334} y1={143} x2={stage===0?186:350} y2={143} t={progress} color={stage===0?"fill-sky-500":"fill-violet-500"}/>}
   <Label x={260} y={199} size={13}>{l==="ar"?(tx?["توليد الإشارة","نقلها بالحث","انبعاث الموجة"]:["التقاط الموجة","نقلها بالحث","اختيار التردد"])[stage]:labels[stage]}</Label>
  </Panel>
  <Panel x={16} y={224} w={238} h={100}><Label x={135} y={246} size={14} color="fill-sky-500">{tr(l,"الإشارة الداخلة","Input signal")}</Label><line x1="29" y1="280" x2="241" y2="280" className="stroke-border"/><Curve d={wavePath(29,280,212,t=>19*Math.sin(2*pi*4*t-theta))} color={blue}/></Panel>
  <Panel x={266} y={224} w={238} h={100}><Label x={385} y={246} size={14} color="fill-amber-500">{tr(l,"الإشارة الخارجة","Output signal")}</Label><line x1="279" y1="280" x2="491" y2="280" className="stroke-border"/><Curve d={wavePath(279,280,212,t=>19*(tx?1:strength)*Math.sin(2*pi*4*t-theta))} color={gold}/></Panel>
 </Frame><Controls><Choices values={l==="ar"?(tx?["دائرة الرنين","الحث المتبادل","الإرسال"]:["التقاط الموجة","الحث المتبادل","الموالفة"]):labels} label={tr(l,"مراحل الدائرة","Circuit stages")} selected={stage} onSelect={setStage}/>{!tx&&<><Range label={tr(l,"تردد الموالفة (الإشارة 100 MHz)","Tuned frequency (signal 100 MHz)")} min={65} max={135} step={1} unit=" MHz" value={tune} onChange={setTune}/><Readouts items={[{label:tr(l,"فرق التردد","Frequency mismatch"),value:Math.abs(100-tune)+" MHz"},{label:tr(l,"استجابة نسبية","Relative response"),value:Math.round(strength*100)+"%",tone:"green"}]}/></>}<Note>{tx?tr(l,["تولّد دائرة الرنين إشارة كهربائية.","يستحث تيار متناوب بالتردد نفسه في ملف الهوائي.","يشع الهوائي موجات كهرومغناطيسية."][stage],["The LC circuit generates the electrical signal.","Mutual induction produces AC in the antenna coil at the same frequency.","The antenna radiates the electromagnetic wave."][stage]):tr(l,"تبلغ الاستجابة أقصاها عند تطابق تردد دائرة الرنين مع تردد الإشارة. الاستجابة هنا نوعية.","At resonance the tuned frequency equals the incoming signal frequency. Response is illustrative.")}</Note></Controls></>;
}
function Detection({figure,language:l}:ModelProps) {
 const magnetic=figure.id===18,[angle,setAngle]=useState(0),gain=Math.abs(Math.cos(angle*pi/180)),{time}=useMotion(),theta=phaseAt(time,4.5);
 const c=magnetic?purple:blue,fieldLabel=magnetic?"B":"E";
 return <><Frame title={figure.en} height={356}>
  <Label x={260} y={25} size={17}>{tr(l,magnetic?"الكشف بالمجال المغناطيسي":"الكشف بالمجال الكهربائي",magnetic?"Magnetic-field detection":"Electric-field detection")}</Label>
  <Panel x={16} y={40} w={238} h={180}><Label x={135} y={63} size={14}>{tr(l,"الموجة الواردة","Incoming wave")} {fieldLabel}</Label>
   <line x1="34" y1="130" x2="236" y2="130" className="stroke-border"/><Curve d={wavePath(34,130,202,t=>33*Math.sin(2*pi*2.5*t-theta))} color={c}/>
   <Arrow x1={34} y1={187} x2={236} y2={187} color={ink} name="detector-incoming-wave"/>
   <Label x={135} y={208} size={12}>{tr(l,"اتجاه الانتشار","Propagation")}</Label>
  </Panel>
  <Panel x={266} y={40} w={238} h={180}><Label x={385} y={63} size={14}>{tr(l,"اتجاه الكاشف","Detector alignment")} · {angle}°</Label>
   {magnetic?<><ellipse cx="385" cy="131" rx={Math.max(3,47*gain)} ry="51" className={purple} fill="none" strokeWidth="4"/><g opacity={Math.abs(Math.cos(theta))*gain}><Label x={385} y={137} color="fill-violet-500" size={23}>{Math.cos(theta)>=0?"⊙":"⊗"}</Label></g></>:<><line x1="385" y1="76" x2="385" y2="187" className="stroke-sky-500/30" strokeDasharray="5 5" strokeWidth="2"/><g transform={"rotate("+angle+" 385 131)"}><line x1="385" y1="79" x2="385" y2="125" className={blue} strokeWidth="7" strokeLinecap="round"/><line x1="385" y1="137" x2="385" y2="183" className={blue} strokeWidth="7" strokeLinecap="round"/></g></>}
   <Label x={385} y={207} size={13}>{tr(l,"استجابة","Response")} {Math.round(gain*100)}%</Label>
  </Panel>
  <Panel x={16} y={233} w={488} h={109}>
   <Arrow x1={36} y1={259} x2={145} y2={259} color={purple} name="detector-output" width={2}/><Box x={148} y={242} w={224} h={33} label={tr(l,"دائرة الرنين / التضخيم","LC / RF amplifier")} activation={gain}/>
   <line x1="35" y1="309" x2="485" y2="309" className="stroke-border"/><Curve d={wavePath(35,309,450,t=>21*gain*Math.sin(2*pi*3*t-theta))} color={gold}/>
   <Label x={464} y={289} size={12} color="fill-amber-500">{tr(l,"خرج","Output")}</Label>
  </Panel>
 </Frame><Controls><Range label={tr(l,magnetic?"زاوية العمود على الحلقة مع الفيض B":"زاوية الهوائي مع المجال E",magnetic?"Angle between loop normal and B":"Angle between antenna and E")} min={0} max={90} step={5} unit="°" value={angle} onChange={setAngle}/><Readouts items={[{label:tr(l,"عامل الاستجابة","Alignment factor"),value:"|cos θ| = "+fmt(gain),tone:"purple"},{label:tr(l,"السعة النسبية","Relative amplitude"),value:Math.round(gain*100)+"%",tone:"gold"}]}/><Note>{tr(l,magnetic?"تزداد الاستجابة عندما يكون مستوى الحلقة عمودياً على اتجاه الفيض المغناطيسي (عمود الحلقة موازٍ للفيض).":"تزداد الاستجابة عندما يكون الهوائي موازياً للمجال الكهربائي.",magnetic?"Reception is strongest when the loop plane is perpendicular to magnetic flux (its normal is parallel to B).":"Reception is strongest when the antenna is aligned with the electric field.")}</Note></Controls></>;
}
function Digital({figure,language:l}:ModelProps) {
 const [bits,setBits]=useState([1,0,1,1,0,1]),{stage,select:setStage,activation}=useSequence(0,[0,1,2,3],2.8),{time}=useMotion(),scan=cycle(time,6);
 const y=220,w=450/6,bitIndex=Math.min(5,Math.floor(scan*6)),cursor=35+450*scan;
 const trace=bits.map((b,i)=>{const x=35+i*w;return (i?"L":"M")+x+" "+(y-b*59)+" H"+(x+w)}).join(" ");
 return <><Frame title={figure.en} height={330}>
  <Label x={260} y={25} size={18}>{tr(l,"التضمين الرقمي","Digital modulation")}</Label>
  <Panel x={16} y={40} w={488} h={75}>
   {(l==="ar"?["تماثلي","ترميز","قناة","فك الترميز"]:["Analog","Encoder","Channel","Decoder"]).map((item,i)=><g key={item}><Box x={22+i*122} y={52} w={112} h={48} label={item} activation={activation(i)}/>{i<3&&<Arrow x1={134+i*122} y1={76} x2={144+i*122} y2={76} color={blue} width={1.5} name="digital-signal-flow"/>}</g>)}
  </Panel>
  <Panel x={16} y={128} w={488} h={185}>
   <Label x={260} y={146} size={13}>{tr(l,"الإشارة الرقمية حسب الزمن","Digital signal over time")}</Label>
   <rect x={35+bitIndex*w} y="153" width={w} height="96" rx="5" className="fill-primary/10"/>
   <line x1="35" y1="220" x2="485" y2="220" className="stroke-border"/>
   <Curve d={trace} color={blue} width={4}/>
   <line data-digital-scan x1={cursor} y1={151} x2={cursor} y2="252" className={gold} strokeWidth="2" opacity={edgeFade(scan)}/>
   {bits.map((b,i)=><g key={i}><line x1={35+i*w} y1="153" x2={35+i*w} y2="250" className="stroke-border" strokeDasharray="4 4"/><Label x={35+i*w+w/2} y={273} size={18} color={i===bitIndex?"fill-amber-500":font}>{b}</Label></g>)}
   <Label x={260} y={300} size={13}>{tr(l,"البت الحالي","Current bit")} · {bitIndex+1}: {bits[bitIndex]}</Label>
  </Panel>
 </Frame><Controls><div className="grid grid-cols-6 gap-2" dir="ltr">{bits.map((bit,i)=><button type="button" key={i} aria-label={"Bit "+(i+1)+": "+bit+"; toggle"} aria-pressed={bit===1} onClick={()=>setBits(b=>b.map((v,j)=>j===i?1-v:v))} className={"min-h-11 rounded-xl border text-lg font-black "+(bit?"bg-primary text-primary-foreground border-primary":"bg-card border-border")}>{bit}</button>)}</div><Choices values={l==="ar"?["تماثلي","ترميز","نقل","فك الترميز"]:["Analog","Encode","Transmit","Decode"]} selected={stage} onSelect={setStage} label="Digital stages"/><Note>{tr(l,"غيّر البتات ثم تابع مؤشر الزمن فوق الإشارة. يمثّل كل مجال زمني بتاً واحداً، وتحدث الانتقالات عند حدود البتات.","Toggle the bits and follow the time cursor. Each time interval represents one bit; transitions occur at bit boundaries.")}</Note></Controls></>;
}
function Modulation({figure,language:l}:ModelProps) {
 const mode=figure.id===20?"AM":figure.id===21?"FM":"PM",[index,setIndex]=useState(60),[carrier,setCarrier]=useState(10),{time}=useMotion();
 const shift=time*.09,m=index/100,info=(t:number)=>Math.sin(2*pi*2*(t-shift)),base=(t:number)=>Math.sin(2*pi*carrier*(t-shift));
 const out=(t:number)=>mode==="AM"?(1+m*info(t))*base(t):mode==="FM"?Math.sin(2*pi*carrier*(t-shift)-(m*3/2)*Math.cos(4*pi*(t-shift))):Math.sin(2*pi*carrier*(t-shift)+m*3*info(t));
 const rows=[{y:95,n:tr(l,"إشارة المعلومات","Information wave"),color:purple,fn:info,amp:23},{y:198,n:tr(l,"الموجة الحاملة","Carrier wave"),color:blue,fn:base,amp:15},{y:303,n:mode+" "+tr(l,"الخرج","output"),color:gold,fn:out,amp:15}];
 const sample=.5;
 return <><Frame title={figure.en} height={363}>
  <Label x={260} y={23} size={17}>{mode} · {tr(l,mode==="AM"?"التضمين السعوي":mode==="FM"?"التضمين الترددي":"التضمين الطوري",mode==="AM"?"Amplitude":mode==="FM"?"Frequency":"Phase")}</Label>
  {rows.map(({y,n,color,fn,amp})=><Panel key={n} x={16} y={y-55} w={488} h={94}><Label x={30} y={y-34} anchor="start" size={14}>{n}</Label><line x1="31" y1={y} x2="489" y2={y} className="stroke-border"/><Curve d={wavePath(31,y,458,t=>amp*fn(t))} color={color} width={2.5}/><circle cx={260} cy={y-amp*fn(sample)} r="3.5" className={fieldFill(color)} stroke="white" strokeWidth="1.5"/></Panel>)}
  {mode==="AM"&&<><Curve d={wavePath(31,303,458,t=>15*(1+m*info(t)))} color={purple} width={1.4} dash="4 4"/><Curve d={wavePath(31,303,458,t=>-15*(1+m*info(t)))} color={purple} width={1.4} dash="4 4"/></>}
  <line x1="260" y1="69" x2="260" y2="335" className="stroke-muted-foreground" strokeDasharray="3 5" opacity=".45"/>
 </Frame><Controls><Range label={tr(l,"عمق التضمين النسبي","Relative modulation depth")} value={index} min={0} max={100} step={5} unit="%" onChange={setIndex}/><Range label={tr(l,"دورات الموجة الحاملة","Carrier cycles")} value={carrier} min={6} max={20} step={1} onChange={setCarrier}/><Readouts items={[{label:tr(l,"المقدار المتغير","Changes"),value:tr(l,mode==="AM"?"السعة":mode==="FM"?"التردد":"الطور",mode==="AM"?"Amplitude":mode==="FM"?"Frequency":"Phase"),tone:"gold"},{label:tr(l,"المقدار الثابت","Remains constant"),value:tr(l,mode==="AM"?"تردد الحاملة":"السعة",mode==="AM"?"Carrier frequency":"Amplitude"),tone:"blue"}]}/><Note>{mode==="AM"?tr(l,"في AM تتغير سعة الموجة الحاملة تبعاً للإشارة المحمولة، بينما يبقى تردد الحاملة ثابتاً.","AM changes carrier amplitude with the information signal while the carrier frequency remains constant."):mode==="FM"?tr(l,"في FM يتغير التردد اللحظي للموجة الحاملة تبعاً للإشارة المحمولة، مع ثبات السعة.","FM changes instantaneous carrier frequency with the information signal, with constant amplitude."):tr(l,"في PM يتغير طور الموجة الحاملة تبعاً للإشارة المحمولة، مع ثبات السعة.","PM shifts the carrier phase as a function of the information signal, with constant amplitude.")}</Note></Controls></>;
}
function Propagation({figure,language:l}:ModelProps) {
 const sky=figure.id===24,[mode,setMode]=useState(0);
 const night=sky&&mode===1,ground=!sky&&mode===0;
 const reach=ground?296:night?461:340;const {time}=useMotion(),travel=cycle(time,3.1);
 const earthY=(x:number)=>{const t=(x-28)/464;return 202+170*t*(1-t);};
 const layerY=(x:number)=>{const t=(x-28)/464;return (night?55:79)-82*t*(1-t);};
 const txBase=earthY(57),rxBase=earthY(reach),reflectX=(57+reach)/2;
 const tx:Point=[57,txBase-53],rx:Point=[reach,rxBase-47],reflect:Point=[reflectX,layerY(reflectX)];
 const ga:Point=[57,txBase-5],gc:Point=[reach,rxBase-5],gb:Point=[(57+reach)/2,(ga[1]+gc[1])/2+85*((reach-57)/464)**2];
 const groundAt=(t:number)=>quadratic(ga,gb,gc,t);
 return <><Frame title={figure.en} height={330}>
   <Label x={260} y={24} size={17}>{tr(l,"انتشار الموجات الراديوية","Radio wave propagation")}</Label>
   <Panel x={12} y={36} w={496} h={252}><Ground y={202}/>
   <Antenna x={57} y={txBase} scale={.8}/><Antenna x={reach} y={rxBase} scale={.7}/>
   <Curve d={`M28 ${night?55:79} Q260 ${(night?55:79)-41} 492 ${night?55:79}`} color={purple} width={4}/><Label x={444} y={night?75:52} size={12} color="fill-violet-500">F-layer</Label>
   {!night&&<><Curve d="M28 120Q260 79 492 120" color={gold} width={3} dash="6 5" opacity=".65"/><Label x={416} y={143} size={12} color="fill-amber-500">{tr(l,"D — امتصاص","D — absorption")}</Label></>}
   {ground?<><Curve d={"M"+ga.join(" ")+" Q"+gb.join(" ")+" "+gc.join(" ")} color={blue} width={4}/><PathHead at={groundAt} t={.5} color={blue} name="ground-wave"/><PathHead at={groundAt} t={.97} color={blue} name="ground-wave"/></>:<>
     <Arrow x1={tx[0]} y1={tx[1]} x2={reflect[0]} y2={reflect[1]} color={blue} width={3} name="sky-wave-incident"/>
     <Arrow x1={reflect[0]} y1={reflect[1]} x2={rx[0]} y2={rx[1]} color={blue} width={3} name="sky-wave-return"/>
   </>}
   {ground?<DotOnQuadratic a={ga} b={gb} c={gc} t={travel}/>:<TravelPulse points={[tx,reflect,rx]} t={travel}/>}
   </Panel><Label x={260} y={311} size={14}>{ground?tr(l,"موجة أرضية تتبع سطح الأرض","Ground wave follows Earth"):night?tr(l,"ليلاً: مدى أطول","Night: longer range"):tr(l,"نهاراً: امتصاص ومدى أقصر","Day: absorption and shorter range")}</Label>
 </Frame><Controls><Choices label={sky?tr(l,"وقت اليوم","Time of day"):tr(l,"طريقة الانتشار","Propagation mode")} values={sky?(l==="ar"?["نهار","ليل"]:["Day","Night"]):(l==="ar"?["أرضية","سماوية"]:["Ground wave","Sky wave"])} selected={mode} onSelect={setMode}/><Readouts items={[{label:tr(l,"المسار","Path"),value:ground?tr(l,"سطح الأرض","Earth surface"):tr(l,"الأيونوسفير","Ionosphere"),tone:"blue"},{label:tr(l,"المدى النسبي","Relative range"),value:night?tr(l,"أطول","Longer"):tr(l,"أقصر","Shorter"),tone:"purple"}]}/><Note>{ground?tr(l,"تنتشر الموجات الأرضية قرب سطح الأرض وتتبع انحناءه.","Ground waves travel close to Earth’s surface and follow its curvature."):night?tr(l,"تختفي طبقة D ليلاً وتبقى F؛ يزداد مدى الاستقبال وفق الشرح في الكتاب.","The D-layer disappears at night while F remains; reception range increases in the textbook model."):tr(l,"تعتمد الموجات السماوية على طبقات الأيونوسفير، ويكون المدى أقصر نهاراً وفق نموذج الكتاب.","Sky waves depend on ionospheric layers; the textbook model shows a shorter daytime range.")}</Note></Controls></>;
}
function SatCom({figure,language:l}:ModelProps) {
 const {stage,select:setStage,progress,activation}=useSequence(0,[0,1,2],2.5);
 return <><Frame title={figure.en} height={330}>
  <Label x={260} y={25} size={17}>{tr(l,"الاتصال بالأقمار الصناعية","Satellite communication")}</Label><Panel x={12} y={38} w={496} h={245}><Ground y={218}/><SatelliteIcon x={260} y={59}/><Antenna x={65} y={231} scale={.9}/><Antenna x={455} y={231} scale={.9}/>
  <Curve d="M20 122Q260 90 500 122" color={purple} width={2} dash="6 6"/><Label x={260} y={129} size={12}>{tr(l,"الأيونوسفير","Ionosphere")}</Label>
  <g opacity={.55+.45*activation(0)}><Arrow x1={68} y1={168} x2={239} y2={81} color={blue} width={5} name="satellite-uplink"/><Label x={132} y={102} size={13}>Uplink</Label></g>
  <g opacity={.55+.45*activation(2)}><Arrow x1={281} y1={81} x2={450} y2={168} color={gold} width={5} name="satellite-downlink"/><Label x={392} y={102} size={13}>Downlink</Label></g>
  {stage===0&&<DotOnLine x1={68} y1={168} x2={239} y2={81} t={progress}/>}{stage===2&&<DotOnLine x1={281} y1={81} x2={450} y2={168} t={progress} color="fill-amber-500"/>}{stage===1&&<rect x={185-progress*7} y={15-progress*5} width={150+progress*14} height={88+progress*10} rx="18" opacity={edgeFade(progress)*(1-progress*.7)} className="stroke-emerald-500" strokeWidth="3" fill="none"/>}
  <Label x={65} y={258} size={13}>Station A</Label><Label x={455} y={258} size={13}>Station B</Label></Panel><Label x={260} y={307} size={14}>{tr(l,["↑ إرسال","تقوية الإشارة","↓ إعادة إرسال"][stage],["↑ Uplink","Signal repeater","↓ Downlink"][stage])}</Label>
 </Frame><Controls><Choices label="Satellite communication stages" values={l==="ar"?["إرسال","تقوية","إعادة إرسال"]:["Uplink","Repeat","Downlink"]} selected={stage} onSelect={setStage}/><Note>{tr(l,["تخترق الموجات الفضائية الأيونوسفير في اتجاه القمر.","القمر الصناعي يعمل محطة إعادة وتقوية للإشارة.","يعيد القمر بث الإشارة نحو محطة أرضية بعيدة."][stage],["Space waves pass through the ionosphere towards the satellite.","The satellite acts as a repeater and boosts the received signal.","The satellite rebroadcasts the signal to a distant Earth station."][stage])}</Note></Controls></>;
}
function Radar({figure,language:l}:ModelProps) {
 const [time,setTime]=useState(40);const {stage:step,select:setStep,progress,activation}=useSequence(0,[0,1],2.6);
 const d=3e8*time*1e-6/2/1000;
 const target=212+time*2.4;
 return <><Frame title={figure.en} height={345}>
  <Label x={260} y={25} size={17}>{tr(l,"الرادار: قياس المسافة بالنبضة","Radar: ranging by pulse")}</Label><Panel x={13} y={40} w={494} h={234}>
  <g transform="translate(72 145)"><path d="M-33 -35Q-50 34 33 39Q2 5 -33 -35Z" className="fill-sky-500/20 stroke-sky-500" strokeWidth="3"/><line x1="-2" y1="14" x2="-2" y2="73" className={ink} strokeWidth="5"/><path d="M-30 73H25" className={ink} strokeWidth="5"/></g>
  <rect x={target-16} y="119" width="32" height="40" rx="6" className="fill-card stroke-muted-foreground" strokeWidth="2"/>
  <Label x={target} y={110} size={14}>Target</Label>
  <g opacity={.55+.45*activation(0)}><Arrow x1={107} y1={126} x2={target-16} y2={126} color={blue} width={4} name="radar-transmitted-pulse"/><Label x={(107+target)/2} y={106} size={13}>Sent pulse</Label></g>
  <g opacity={.55+.45*activation(1)}><Arrow x1={target-16} y1={153} x2={107} y2={153} color={gold} width={4} name="radar-echo"/><Label x={(107+target)/2} y={176} size={13}>Echo</Label></g>
  {step===0?<DotOnLine x1={107} y1={126} x2={target-16} y2={126} t={progress}/>:<DotOnLine x1={target-16} y1={153} x2={107} y2={153} t={progress} color="fill-amber-500"/>}
  <Curve d={"M107 221H"+target} color={ink} dash="5 5"/><Label x={(107+target)/2} y={247}>{fmt(d)} km</Label></Panel><Panel x={13} y={287} w={494} h={44}><rect x="28" y="315" width="464" height="5" rx="2.5" className="fill-muted"/><rect x="28" y="315" width={464*(step+progress)/2} height="5" rx="2.5" className={step===0?"fill-sky-500":"fill-amber-500"}/><Label x={260} y={307} size={13}>{tr(l,"التقدم خلال رحلة الذهاب والإياب","Round-trip progress")}</Label></Panel>
 </Frame><Controls><Range label={tr(l,"زمن الذهاب والإياب","Round-trip pulse time")} min={10} max={100} step={5} value={time} unit=" μs" onChange={setTime}/><Choices label="Pulse direction" values={l==="ar"?["إرسال","انعكاس"]:["Transmit","Echo"]} selected={step} onSelect={setStep}/><Readouts items={[{label:tr(l,"الزمن الكلي","Round-trip time"),value:time+" μs",tone:"gold"},{label:tr(l,"بعد الهدف","Target distance"),value:fmt(d)+" km",tone:"blue"}]}/><Note><bdi>d = c Δt / 2 = {fmt(d)} km</bdi> · {tr(l,"يقاس الزمن الكلي للنبضة من المرسل إلى الهدف ثم العودة.","The measured pulse time is the round trip to the target and back.")}</Note></Controls></>;
}
const radarParts=[
 ["Oscillator","مولد الذبذبات","Generates a constant-frequency low-power signal.","يولد إشارة بتردد ثابت وقدرة قليلة."],
 ["Modulator","المضمّن","Modulates the signal.","يعمل على تضمين الإشارة."],
 ["Transmitter","المرسل","Sends a high-power pulse.","يرسل نبضة ذات قدرة عالية."],
 ["T/R switch","مفتاح الإرسال والاستلام","Switches between transmitting and receiving.","يبدّل بين دائرتي الإرسال والاستقبال."],
 ["Antenna","الهوائي","Radiates the wave and receives reflected waves.","يرسل الموجات ويستقبل المنعكسة منها."],
 ["Timer","المؤقت","Controls the timing of the components.","يتحكم بتوقيت عمل المكونات."],
 ["Receiver","المستقبل","Receives and amplifies echoes.","يستقبل الإشارة المنعكسة ويضخمها."],
 ["Signal processor","معالج الإشارة","Processes reflected signals and rejects unwanted returns.","يعالج الإشارات المرتدة ويميز الإشارات غير المرغوبة."],
 ["Monitor","الشاشة","Displays reflected target signals.","يعرض الإشارات المرتدة من الأهداف."]
];
function RadarSystem({figure,language:l}:ModelProps) {
 const {stage:part,select:setPart,progress,activation}=useSequence(0,[5,0,1,2,3,4,6,7,8],2.3);
 const positions=[[16,105],[145,105],[274,105],[403,105],[403,21],[145,174],[403,248],[210,248],[16,248]];
  return <><Frame title={figure.en} height={350}>
  {[0,1,2].map(i=><Arrow key={i} x1={positions[i][0]+111} y1={132} x2={positions[i+1][0]} y2={132} color={blue} width={2} name="radar-transmission-chain"/>)}
  <Arrow x1={459} y1={105} x2={459} y2={71} color={blue} name="radar-switch-to-antenna"/><Arrow x1={479} y1={71} x2={479} y2={105} color={gold} name="radar-antenna-to-switch"/>
  <Arrow x1={459} y1={155} x2={459} y2={248} color={gold} name="radar-switch-to-receiver"/>
  <Arrow x1={403} y1={274} x2={321} y2={274} color={gold} name="radar-receiver-to-processor"/><Arrow x1={210} y1={274} x2={127} y2={274} color={gold} name="radar-processor-to-monitor"/>
  <Arrow x1={200} y1={174} x2={200} y2={155} color={purple} width={2} dashed name="radar-timer-to-modulator"/><Arrow x1={228} y1={224} x2={265} y2={248} color={purple} width={2} dashed name="radar-timer-to-processor"/>
  {radarParts.map((p,i)=><Box key={p[0]} x={positions[i][0]} y={positions[i][1]} w={111} h={50} label={p[0]} activation={activation(i)} color={i===5?purple:i>=6?gold:blue}/>)}
  {part<3&&<DotOnLine x1={positions[part][0]+111} y1={132} x2={positions[part+1][0]} y2={132} t={progress}/>}
  {part===3&&<DotOnLine x1={459} y1={105} x2={459} y2={71} t={progress}/>}
  {part===4&&<DotOnLine x1={479} y1={71} x2={479} y2={105} t={progress} color="fill-amber-500"/>}
  {part===5&&<><DotOnLine x1={200} y1={174} x2={200} y2={155} t={progress} color="fill-violet-500"/><DotOnLine x1={228} y1={224} x2={265} y2={248} t={progress} color="fill-violet-500"/></>}
  {part===6&&(progress<.5?<DotOnLine x1={459} y1={155} x2={459} y2={248} t={progress*2} color="fill-amber-500"/>:<DotOnLine x1={403} y1={274} x2={321} y2={274} t={(progress-.5)*2} color="fill-amber-500"/>)}
  {part===7&&<DotOnLine x1={210} y1={274} x2={127} y2={274} t={progress} color="fill-amber-500"/>}
  {part===8&&<rect x="21" y="253" width="101" height="40" rx="8" fill="none" className="stroke-emerald-500" strokeWidth={1+progress*3} opacity={edgeFade(progress)}/>}
  <Label x={260} y={28} size={17}>{tr(l,"منظومة الرادار","Radar system")}</Label><Label x={92} y={70} size={12} color="fill-sky-500">{tr(l,"مسار الإرسال","TX path")}</Label><Label x={263} y={70} size={12} color="fill-amber-500">{tr(l,"مسار الاستقبال","RX path")}</Label><Label x={260} y={331} size={13}>TX → antenna → echo → RX → display</Label>
 </Frame><Controls><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{radarParts.map((p,i)=><button key={p[0]} type="button" aria-pressed={part===i} onClick={()=>setPart(i)} className={"min-h-11 rounded-xl border px-2 py-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary "+(part===i?"border-primary bg-primary text-primary-foreground":"bg-card border-border")}>{i+1}. {l==="ar"?p[1]:p[0]}</button>)}</div><Readouts items={[{label:tr(l,"المرحلة الحالية","Current stage"),value:l==="ar"?radarParts[part][1]:radarParts[part][0],tone:"blue"},{label:tr(l,"الوظيفة","Signal path"),value:part===5?tr(l,"التوقيت","Timing"):part>=6?tr(l,"الاستقبال","RX"):tr(l,"الإرسال","TX"),tone:part===5?"purple":part>=6?"gold":"blue"}]}/><Note><strong>{l==="ar"?radarParts[part][1]:radarParts[part][0]}</strong> · {l==="ar"?radarParts[part][3]:radarParts[part][2]}</Note></Controls></>;
}
function Sensing({figure,language:l}:ModelProps) {
 const [mode,setMode]=useState(figure.id===29?1:0),[target,setTarget]=useState(0);
 const targets=["Vegetation","Water","Buildings"],xs=[109,260,440],ys=[180,225,155],x=xs[target],y=ys[target];
  const incidentStart:Point=mode===0?[245,86]:[438,67],incidentEnd:Point=[x,y],returnStart:Point=[x,y],returnEnd:Point=[275,86];
 const {time}=useMotion(),travel=cycle(time,3);
 return <><Frame title={figure.en} height={330}>
  <Label x={260} y={23} size={16}>{tr(l,mode===0?"التحسس النائي الفعال":"التحسس النائي غير الفعال",mode===0?"Active remote sensing":"Passive remote sensing")}</Label><Panel x={12} y={34} w={496} h={249}><SatelliteIcon x={260} y={52}/>
  {mode===1&&<><circle cx="458" cy="45" r="21" className="fill-amber-500/30 stroke-amber-500" strokeWidth="3"/><Label x={458} y={79} size={13}>Sun</Label></>}
  <rect x="15" y="225" width="490" height="45" rx="10" className="fill-emerald-500/15"/>
  <path d="M35 225L67 176 100 225Z M76 225L110 160 143 225Z" className="fill-emerald-500/35 stroke-emerald-500" strokeWidth="2"/>
  <path d="M200 225Q225 209 260 225Q295 240 320 225V260H200Z" className="fill-sky-500/35 stroke-sky-500" strokeWidth="2"/>
  <rect x="377" y="181" width="34" height="44" className="fill-card stroke-muted-foreground" strokeWidth="2"/><rect x="419" y="155" width="46" height="70" className="fill-card stroke-muted-foreground" strokeWidth="2"/>
  <circle cx={x} cy={y} r="18" className="stroke-primary" strokeWidth="2" fill="none" strokeDasharray="4 3"/>
   <Arrow x1={incidentStart[0]} y1={incidentStart[1]} x2={incidentEnd[0]} y2={incidentEnd[1]} color={mode===0?blue:gold} width={mode===0?4:3} dashed={mode===1} name="sensing-incident"/>
   <Arrow x1={returnStart[0]} y1={returnStart[1]} x2={returnEnd[0]} y2={returnEnd[1]} color={purple} width={4} name="sensing-return"/>
   <TravelPulse points={[incidentStart,incidentEnd,returnEnd]} t={travel} color="fill-violet-500"/>
  </Panel>
  <Label x={129} y={304} size={13} color={mode===0?"fill-sky-500":"fill-amber-500"}>{tr(l,"الإشعاع الساقط","Incident energy")}</Label>
  <Label x={392} y={304} size={13} color="fill-violet-500">{tr(l,"الإشعاع المرتد","Returned energy")}</Label>
 </Frame><Controls><Choices label={tr(l,"مصدر الطاقة","Energy source")} values={l==="ar"?["فعال","غير فعال"]:["Active","Passive"]} selected={mode} onSelect={setMode}/><Choices label={tr(l,"الهدف الأرضي","Target")} values={l==="ar"?["نباتات","مياه","مبانٍ"]:targets} selected={target} onSelect={setTarget}/><Readouts items={[{label:tr(l,"المصدر","Source"),value:mode===0?tr(l,"الجهاز","Sensor"):tr(l,"الشمس","Sun"),tone:mode===0?"blue":"gold"},{label:tr(l,"الهدف","Target"),value:l==="ar"?["نباتات","مياه","مبانٍ"][target]:targets[target],tone:"purple"}]}/><Note>{tr(l,mode===0?"في التحسس الفعال يرسل الجهاز إشعاعاً نحو الهدف ثم يستقبل الإشعاع المرتد.":"في التحسس غير الفعال يستقبل الجهاز إشعاعاً طبيعياً منعكساً أو منبعثاً من الهدف دون مصدر إرسال خاص به.",mode===0?"Active remote sensing illuminates a target with its own energy and receives the reflected signal.":"Passive sensors receive naturally reflected or emitted radiation without transmitting their own signal.")}</Note></Controls></>;
}

function DiagramModel(props: ModelProps) {
 const {figure}=props;
 switch(figure.kind){
  case "spectrum":return <Spectrum {...props}/>;
  case "induction":return <Induction {...props}/>;
  case "capacitor":return <Capacitor {...props}/>;
  case "diffraction":return <Diffraction {...props}/>;
  case "wave":return <EMWave {...props}/>;
  case "hertz":return <Hertz {...props}/>;
  case "dipole":return <Dipole {...props}/>;
  case "resonance":return <Resonance {...props}/>;
  case "antenna":return <AntennaLength {...props}/>;
  case "circuit":return <Circuit {...props}/>;
  case "detection":return <Detection {...props}/>;
  case "digital":return <Digital {...props}/>;
  case "modulation":return <Modulation {...props}/>;
  case "propagation":return <Propagation {...props}/>;
  case "satellite":return <SatCom {...props}/>;
  case "radar":return <Radar {...props}/>;
  case "radarSystem":return <RadarSystem {...props}/>;
  case "sensing":return <Sensing {...props}/>;
 }
}

// Use the browser's display-synchronised clock. Time advances by the actual
// elapsed frame duration, not by an assumed refresh rate or a fixed interval.
function MotionClock({playing,speed,children}:{playing:boolean;speed:number;children:ReactNode}){
 const [time,setTime]=useState(0);
 useEffect(()=>{
  if(!playing)return;
  let frame:number|undefined;
  let previous:number|null=null;
  let running=true;
  const tick=(timestamp:number)=>{
   if(!running)return;
   if(document.visibilityState==="hidden"){previous=null;frame=undefined;return;}
   if(previous!==null){
    // Do not catch up by jumping through several stages after a stalled/hidden frame.
    const elapsed=Math.min(50,Math.max(0,timestamp-previous))/1000;
    if(elapsed>0)setTime(t=>t+elapsed*speed);
   }
   previous=timestamp;
   frame=window.requestAnimationFrame(tick);
  };
  const visibility=()=>{
   if(frame!==undefined)window.cancelAnimationFrame(frame);
   frame=undefined;previous=null;
   if(running&&document.visibilityState!=="hidden")frame=window.requestAnimationFrame(tick);
  };
  document.addEventListener("visibilitychange",visibility);
  visibility();
  return ()=>{running=false;if(frame!==undefined)window.cancelAnimationFrame(frame);document.removeEventListener("visibilitychange",visibility);};
 },[playing,speed]);
 return <MotionContext.Provider value={{time}}>{children}</MotionContext.Provider>;
}

export default function PhysicsBookDiagram(props:ModelProps){
 const l=props.language;
 const [playing,setPlaying]=useState(()=>typeof window==="undefined"||!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
 const [speed,setSpeed]=useState(1);
 useEffect(()=>{
  const preference=window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const change=()=>{if(preference?.matches)setPlaying(false);};
  preference?.addEventListener?.("change",change);
  return ()=>preference?.removeEventListener?.("change",change);
 },[]);
 return <PlayingContext.Provider value={playing}>
  <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-2">
   <button type="button" onClick={()=>setPlaying(v=>!v)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background" aria-label={playing?tr(l,"إيقاف الحركة مؤقتاً","Pause animation"):tr(l,"تشغيل الحركة","Play animation")}>
    {playing?<Pause className="size-4" aria-hidden="true"/>:<Play className="size-4" aria-hidden="true"/>}{playing?tr(l,"إيقاف مؤقت","Pause"):tr(l,"تشغيل الحركة","Play animation")}
   </button>
   <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-2 text-xs font-semibold"><span>{tr(l,"السرعة","Speed")}</span><select aria-label={tr(l,"سرعة الحركة","Animation speed")} value={speed} onChange={e=>setSpeed(Number(e.target.value))} dir="ltr" className="h-10 rounded-md bg-card text-sm font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><option value="0.5">0.5×</option><option value="1">1×</option><option value="2">2×</option></select></label>
  </div>
  <div data-testid="physics-model" data-diagram-version="chapter4-clarity-v2"><MotionClock playing={playing} speed={speed}><DiagramModel {...props}/></MotionClock></div>
  <p className="mt-2 text-xs text-muted-foreground">{tr(l,"الحركة مبطّأة للتوضيح وليست بالزمن الفيزيائي الحقيقي.","Motion is slowed down for learning, not shown in real physical time.")}</p>
 </PlayingContext.Provider>;
}

