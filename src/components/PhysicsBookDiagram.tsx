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
  return <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight="600" className={color}>{children}</text>;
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
function Curve({ d, color=blue, width=3, dash }: {d:string;color?:string;width?:number;dash?:string}) {return <path d={d} className={color} fill="none" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}/>;}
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
function Ground({y=230}: {y?:number}) {return <g><path d={"M28 "+y+" Q260 "+(y+85)+" 492 "+y+" L492 290 L28 290Z"} className="fill-emerald-500/15"/><Curve d={"M28 "+y+" Q260 "+(y+85)+" 492 "+y} color={green} width={4}/></g>;}
function Antenna({ x,y, flip=false, scale=1 }: {x:number;y:number;flip?:boolean;scale?:number}) {
  return <g transform={"translate("+x+" "+y+") scale("+scale+")"} className={ink} fill="none" strokeWidth="3" strokeLinecap="round">
    <path d={flip?"M0 0V-50 M0 -50L-16 -33M0 -50L16 -33":"M0 0V-50 M0 -50L-16 -67M0 -50L16 -67"}/>
    <path d="M-20 0H20 M-10 0L0 -30L10 0"/>
  </g>;
}
function SatelliteIcon({x,y}: {x:number;y:number}) {return <g transform={"translate("+x+" "+y+") rotate(-14)"}><rect x="-17" y="-15" width="34" height="31" rx="5" className="fill-card stroke-muted-foreground" strokeWidth="2"/><rect x="-63" y="-9" width="40" height="20" rx="3" className="fill-sky-500/40 stroke-sky-500" strokeWidth="2"/><rect x="23" y="-9" width="40" height="20" rx="3" className="fill-sky-500/40 stroke-sky-500" strokeWidth="2"/><path d="M-23 0H-17 M17 0H23 M0 17V27" className={ink} strokeWidth="2"/><path d="M-12 25Q0 40 12 25" className="fill-violet-500/25 stroke-violet-500" strokeWidth="2"/></g>;}
function Spectrum({language:l,figure}:ModelProps) {
  const [band,setBand]=useState(0);
  const bands=["Radio","Microwave","Infrared","Visible","UV","X-ray","Gamma"];
  const names=["راديوية","دقيقة","تحت الحمراء","مرئية","فوق بنفسجية","سينية","غاما"];
  const cols=["#3886c6","#4f79c9","#805bc2","#16a085","#a162b6","#c06b38","#ce505c"];
  const cycles=1.3+band*1.4;
  const {time}=useMotion();const theta=2*pi*cycles*time*.22;
  return <><Frame title={figure.en}>
    <Label x={260} y={24}>Electromagnetic spectrum</Label>
    {bands.map((b,i)=><g key={b}><rect x={16+i*70} y="42" width="66" height="65" rx="8" fill={cols[i]} opacity={i===band?1:.55} stroke={i===band?"currentColor":"none"} strokeWidth="2"/><text x={49+i*70} y="78" fontSize="11" textAnchor="middle" fontWeight="700" fill="#fff">{b}</text></g>)}
    <Arrow x1={34} y1={122} x2={486} y2={122} color={ink} name="increasing-frequency"/><Label x={260} y={141} size={12}>Frequency increases</Label><Arrow x1={486} y1={157} x2={34} y2={157} color={ink} name="increasing-wavelength"/><Label x={260} y={176} size={12}>Wavelength increases</Label>
    <line x1="26" y1="218" x2="494" y2="218" className="stroke-border" strokeWidth="1.5"/>
    <Curve d={wavePath(26,218,468,t=>37*Math.sin(2*pi*cycles*t-theta))} color={blue}/>
    <Label x={260} y={278} size={13}>{bands[band]} · {band===0?"Longer wavelength":band===6?"Shorter wavelength":"Relative wavelength"}</Label>
  </Frame><Controls><Choices label={tr(l,"نوع الموجة","Spectrum band")} values={l==="ar"?names:bands} selected={band} onSelect={setBand}/><Note>{tr(l,"كلما زاد التردد قلّ الطول الموجي في الفراغ. الأشكال للمقارنة النوعية وليست على مقياس عددي.","As frequency increases, wavelength decreases in vacuum. These waveforms are qualitative, not to scale.")}</Note></Controls></>;
}
function Induction({figure,language:l}:ModelProps) {
 const [source,setSource]=useState(0),[phase,setPhase]=useState(45);
 const {time}=useMotion();const a=phase*pi/180+phaseAt(time,3.6),field=Math.sin(a),rate=Math.cos(a);
 // Ampère–Maxwell: curl B follows dE/dt; Faraday: curl E opposes dB/dt.
 const circulation=source===0?rate:-rate;
 return <><Frame title={figure.en}>
   <Label x={260} y={25}>{source===0?"Changing electric field → magnetic field":"Changing magnetic field → electric field"}</Label>
   <rect x="32" y="48" width="456" height="210" rx="18" className="fill-card stroke-border"/>
   {[42,68,94].map(r=><FieldLoop key={r} x={260} y={150} r={r} rate={circulation} color={source===0?purple:blue} name="induced-circulation"/>)}
   <line x1="100" y1="150" x2="420" y2="150" className="stroke-border" strokeDasharray="4 4"/>
   <Arrow x1={260-103*field} y1={150} x2={260+103*field} y2={150} color={source===0?blue:purple} width={4} name="changing-field"/>
   <Label x={117} y={133} size={14} color={source===0?"fill-sky-500":"fill-violet-500"}>{source===0?"E":"B"}</Label>
   <Label x={333} y={77} size={14} color={source===0?"fill-violet-500":"fill-sky-500"}>{source===0?"Circular B":"Circular E"}</Label>
   <Label x={260} y={275} size={13}>+x right · loop viewed in perspective</Label>
 </Frame><Controls><Choices values={["E → B","B → E"]} selected={source} onSelect={setSource} label="Field direction"/><Range label={tr(l,"طور التغير","Phase of change")} value={phase} min={0} max={360} step={15} unit="°" onChange={setPhase}/><Note>{tr(l,"يدور المجال المغناطيسي وفق قاعدة اليد اليمنى مع معدل تغير E؛ أما المجال الكهربائي المستحث فيعارض تغير الفيض المغناطيسي وفق قانون فاراداي.","The magnetic circulation follows the right-hand rule for changing electric flux; induced electric circulation opposes the change in magnetic flux (Faraday’s law).")}</Note></Controls></>;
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
 const [length,setLength]=useState(55);
 const spread=20+length*.7;const {time}=useMotion(),motion=cycle(time,1.7);
 const a:Point=[454,161],b:Point=[350,66],c:Point=[258,82],d:Point=[194,106],e:Point=[63,180];
 const out=(t:number)=>cubic(a,b,c,d,t);
 const incoming=(t:number)=>quadratic(d,[146,118],e,t);
 return <><Frame title={figure.en}>
   <Label x={260} y={27}>Wavefronts bending around an obstacle</Label>
   <path d="M20 233L95 233Q158 217 207 136Q251 64 291 132Q345 227 409 233H500V273H20Z" className="fill-emerald-500/20 stroke-emerald-500" strokeWidth="2"/>
   <Antenna x={454} y={233}/><Antenna x={63} y={233} scale={.8}/>
   <Label x={454} y={255} size={12}>Transmitter</Label><Label x={63} y={255} size={12}>Receiver</Label>
   <Curve d={"M"+a.join(" ")+" C"+b.join(" ")+" "+c.join(" ")+" "+d.join(" ")+" Q146 118 "+e.join(" ")} color={blue} width={3.5}/>
   <PathHead at={out} t={.45} color={blue} name="diffraction-outgoing"/><PathHead at={incoming} t={.92} color={blue} name="diffraction-to-receiver"/>
   {[0,1,2].map(i=>{const t=cycle((i+motion)/3,1),[x,y]=out(t);return <g key={i} opacity={edgeFade(t)}><Curve d={"M"+(x-10)+" "+(y-21)+" Q"+(x-24)+" "+y+" "+(x-10)+" "+(y+21)} color={blue} width={2}/></g>})}
   {[.34,.65].map((t,i)=>{const [x,y]=incoming(t),dy=spread*(i+1)/3;return <g key={t}><Curve d={"M"+(x+6)+" "+(y-dy)+" Q"+(x-12)+" "+y+" "+(x+6)+" "+(y+dy)} color={purple} dash="5 4" width={1.5}/></g>})}
   <Label x={260} y={264} size={13}>Obstacle</Label>
 </Frame><Controls><Range label={tr(l,"الطول الموجي النسبي","Relative wavelength")} min={10} max={100} value={length} onChange={setLength} unit="%"/><Note>{tr(l,"يزداد أثر الحيود عندما يكون الطول الموجي كبيراً بالنسبة للعائق، فينتشر جزء من الموجة حوله من المرسل إلى المستقبل.","Diffraction is more pronounced when the wavelength is large relative to the obstacle; part of the wave spreads around it from transmitter to receiver.")}</Note></Controls></>;
}
function EMWave({figure,language:l}:ModelProps) {
  const [phase,setPhase]=useState(0),[cycles,setCycles]=useState(2);
  const {time}=useMotion();const theta=phase*pi/180+phaseAt(time,3.4);
  return <><Frame title={figure.en}>
    <Arrow x1={78} y1={150} x2={490} y2={150} color={ink} name="wave-propagation"/><Label x={435} y={50} size={13}>Propagation (+x)</Label>
    <Arrow x1={78} y1={150} x2={78} y2={40} color={ink} width={1.5}/><Label x={78} y={31} color="fill-sky-500">+E (y)</Label>
    <Arrow x1={78} y1={150} x2={38} y2={190} color={ink} width={1.5}/><Label x={50} y={210} size={12} color="fill-violet-500">+B (z)</Label>
    <Curve d={wavePath(78,150,390,t=>64*Math.sin(2*pi*cycles*t-theta))} color={blue}/>
    <Curve d={Array.from({length:241},(_,i)=>{const t=i/240,a=Math.sin(2*pi*cycles*t-theta);return (i?"L":"M")+fmt(78+390*t-26*a,1)+" "+fmt(150+26*a,1);}).join(" ")} color={purple}/>
    {[.12,.28,.44,.60,.76,.92].map(t=>{const s=Math.sin(2*pi*cycles*t-theta),x=78+390*t;return <g key={t}><Arrow x1={x} y1={150} x2={x} y2={150-64*s} color={blue} width={1.5} name="wave-electric-field"/><Arrow x1={x} y1={150} x2={x-26*s} y2={150+26*s} color={purple} width={1.5} name="wave-magnetic-field"/></g>})}
    <Label x={260} y={264} size={13}>E × B → propagation (+x)</Label>
  </Frame><Controls><Range label={tr(l,"الطور","Phase")} min={0} max={360} step={15} unit="°" value={phase} onChange={setPhase}/><Range label={tr(l,"عدد الدورات المعروضة","Displayed cycles")} min={1} max={4} step={.5} value={cycles} onChange={setCycles}/><Note>{tr(l,"يتذبذب المجالان في الطور نفسه. يحدد حاصل الضرب الاتجاهي E × B اتجاه الانتشار؛ يظهر اتجاه +z نحو المشاهد مائلاً إلى أسفل اليسار.","Both fields oscillate in phase. E × B points along propagation; +z (toward the viewer) is projected down-left.")}</Note></Controls></>;
}
function Hertz({figure,language:l}:ModelProps) {
 const [alignment,setAlignment]=useState(0),[pulse,setPulse]=useState(true);
 const {time}=useMotion(),[sentAt,setSentAt]=useState(0);
 const progress=cycle(Math.max(0,time-sentAt),3.2);
 const received=pulse&&alignment<=15&&progress>.72;
 return <><Frame title={figure.en}>
  <Box x={24} y={104} w={115} h={85} label="Induction coil" active={pulse}/>
  <Curve d="M139 132H185V92 M139 160H185V200" color={ink}/>
  <circle cx="185" cy="105" r="9" className="fill-sky-500"/><circle cx="185" cy="186" r="9" className="fill-violet-500"/>
  {pulse&&progress<.24&&<g opacity={edgeFade(progress/.24)}><Curve d="M185 115L175 139L194 143L185 176" color={gold} width={5}/></g>}
  {[0,1,2].map(i=>{const travel=cycle(progress+i*.16,1);const x=208+travel*155;return <g key={i} opacity={pulse?Math.sin(pi*travel):.15}><Curve d={"M"+x+" 100Q"+(x+37)+" 146 "+x+" 192"} color={blue}/></g>})}
  <g transform={"rotate("+alignment+" 427 146)"}><path d="M418 104 A44 44 0 1 0 436 104" className={ink} fill="none" strokeWidth={6}/>{received&&<g opacity={edgeFade((progress-.72)/.28)}><Curve d="M418 104L426 96L430 108L436 104" color={gold} width={4}/></g>}</g>
  <Arrow x1={214} y1={210} x2={371} y2={210} color={blue} width={2} name="hertz-propagation"/><Label x={185} y={241}>Transmitter</Label><Label x={427} y={241}>Ring receiver</Label>
  <Label x={260} y={264} color={received?"fill-emerald-600 dark:fill-emerald-400":font}>{received?"Spark detected":pulse?(progress<.72?"Pulse travelling": "Weak / no visible spark"):"Ready"}</Label>
 </Frame><Controls><Range label={tr(l,"زاوية محاذاة فتحة الحلقة","Ring gap alignment")} min={0} max={90} step={5} unit="°" value={alignment} onChange={setAlignment}/><button type="button" onClick={()=>{setSentAt(time);setPulse(p=>!p)}} aria-pressed={pulse} className="min-h-11 w-full rounded-xl bg-primary px-4 font-bold text-primary-foreground">{pulse?tr(l,"إيقاف الإشارة","Reset pulse"):tr(l,"إرسال نبضة افتراضية","Send simulated pulse")}</button><Note>{tr(l,"تظهر الشرارة في حلقة الاستقبال عند شروط التجربة، منها محاذاة الفتحة مع قطبي المرسل. محاكاة مفاهيمية فقط.","The receiver spark depends on the experimental conditions, including alignment of its gap with the transmitter poles. Conceptual simulation only.")}</Note></Controls></>;
}
const dipoleSteps=[
 ["Charges move apart","تتحرك الشحنات مبتعدة","Voltage increases; field lines extend outward."],
 ["Maximum emf","أقصى قوة دافعة","Charges reach the ends; their instantaneous velocity is zero."],
 ["Charges converge","تتقارب الشحنات","Voltage decreases and field lines converge."],
 ["Polarity reversal","انعكاس القطبية","The bars reverse polarity and the previous field separates."],
 ["Wavefront emission","انبعاث جبهة الموجة","Closed field loops propagate outward from the dipole."]
];
function Dipole({figure,language:l}:ModelProps) {
 const {stage,next,select:setStage,progress,activation}=useSequence(Math.max(0,Math.min(4,figure.id-7)),[0,1,2,3,4],1.65),[showB,setShowB]=useState(true);
 const widths=[56,95,63,78,126];const reverse=stage>=3, radiate=activation(3)+activation(4), spread=mix(widths[stage],widths[next],smoothstep(progress));
  const top=stage===0?mix(115,63,progress):stage===1?63:stage===2?mix(63,121,progress):stage===3?mix(121,63,progress):79;
  const bottom=290-top;
 return <><Frame title={figure.en}>
  <Label x={260} y={27} size={17}>{dipoleSteps[stage][0]}</Label>
  <Box x={14} y={110} w={107} h={65} label="Oscillator" active/>
  <Curve d="M121 128H158V67H251 M121 157H158V224H251" color={ink}/>
  <rect x="250" y="50" width="20" height="84" rx="5" className={reverse?"fill-violet-500":"fill-sky-500"}/>
  <rect x="250" y="153" width="20" height="84" rx="5" className={reverse?"fill-sky-500":"fill-violet-500"}/>
  {[0,1,2].map(i=><g key={i}><Label x={260} y={75+i*23} color="fill-white" size={18}>{reverse?"−":"+"}</Label><Label x={260} y={178+i*23} color="fill-white" size={18}>{reverse?"+":"−"}</Label></g>)}
     {[0,1,2].map(i=>{
     const a:Point=[270,top],b:Point=[275+spread+i*23,top-25],c:Point=[275+spread+i*23,bottom+25],d:Point=[270,bottom];
     const at=(t:number)=>cubic(a,b,c,d,t);
     const [mx,my]=at(.5);
     // The near magnetic field reverses with conventional current, not simply with charge polarity.
     // At maximum charge current is zero; previously emitted fields may remain farther out.
     const magneticDirection=stage===0?-1:stage===1?(i===0?0:-1):stage===2?(i===0?1:-1):stage===3?1:0;
     return <g key={i}>
       <Curve d={"M"+a.join(" ")+" C"+b.join(" ")+" "+c.join(" ")+" "+d.join(" ")} color={blue} width={2.4}/>
       <PathHead at={at} t={.30} reverse={reverse} color={blue} name="dipole-electric-field"/>
       <PathHead at={at} t={.71} reverse={reverse} color={blue} name="dipole-electric-field"/>
       {showB&&magneticDirection!==0&&<g><circle cx={mx} cy={my} r="7" className={purple} strokeWidth="2" fill="none"/><Label x={mx} y={my+5} color="fill-violet-500" size={13}>{magneticDirection>0?"•":"×"}</Label></g>}
     </g>;
   })}
   {radiate>0&&<g opacity={radiate*(.45+.55*edgeFade(progress))}>
     {(()=>{const cx=422+progress*22,rx=17+progress*12,ry=48+progress*14,at=(t:number):Point=>[cx+rx*Math.cos(2*pi*t),145+ry*Math.sin(2*pi*t)];return <><ellipse cx={cx} cy="145" rx={rx} ry={ry} className={blue} fill="none" strokeWidth="2.5" strokeDasharray="5 4"/><PathHead at={at} t={.05} color={blue} name="emitted-field-loop"/><PathHead at={at} t={.55} color={blue} name="emitted-field-loop"/>{showB&&<><ellipse cx={cx} cy="145" rx={rx+9} ry={9} className={purple} fill="none" strokeWidth="2"/><PathHead at={t=>[cx+(rx+9)*Math.cos(2*pi*t),145+9*Math.sin(2*pi*t)]} t={.28} color={purple} name="emitted-magnetic-loop"/><PathHead at={t=>[cx+(rx+9)*Math.cos(2*pi*t),145+9*Math.sin(2*pi*t)]} t={.78} color={purple} name="emitted-magnetic-loop"/></>}</>;})()}
     <Arrow x1={407} y1={245} x2={487} y2={245} color={gold} name="dipole-wave-propagation"/>
   </g>}
{stage!==1&&stage!==4&&<><DotOnLine x1={240} y1={stage===2?65:115} x2={240} y2={stage===2?115:65} t={progress} color="fill-amber-500"/><DotOnLine x1={240} y1={stage===2?228:172} x2={240} y2={stage===2?172:228} t={progress} color="fill-amber-500"/><Arrow x1={235} y1={stage===2?64:117} x2={235} y2={stage===2?117:64} color={gold} name="upper-charge-motion"/><Arrow x1={235} y1={stage===2?228:172} x2={235} y2={stage===2?172:228} color={gold} name="lower-charge-motion"/></>}
  <Label x={260} y={278} size={13}>{showB?"B: × into page · • out of page":"Electric dipole · stage "+(stage+1)+"/5"}</Label>
 </Frame><Controls><Choices values={["7","8","9","10","11"]} selected={stage} onSelect={setStage} label={tr(l,"خطوات توليد الموجة","Wave generation stages")}/><label className="flex min-h-11 items-center gap-3 rounded-xl border p-3 text-sm font-semibold"><input type="checkbox" checked={showB} onChange={e=>setShowB(e.target.checked)} className="size-5 accent-primary"/>{tr(l,"إظهار رموز المجال المغناطيسي","Show magnetic field symbols")}</label><Note><strong>{l==="ar"?dipoleSteps[stage][1]:dipoleSteps[stage][0]}</strong> · {l==="ar"?["تزداد الفولتية وتمتد خطوط المجال.","تبلغ الشحنات نهايتي القضيبين وتصبح سرعتها اللحظية صفراً.","تقل الفولتية وتتقارب خطوط المجال.","تنعكس القطبية وتنفصل خطوط المجال السابقة.","تنتشر الحلقات المغلقة مبتعدة عن ثنائي القطب."][stage]:dipoleSteps[stage][2]}</Note></Controls></>;
}
function Resonance({figure,language:l}:ModelProps) {
 const [ind,setInd]=useState(6.4),[cap,setCap]=useState(1.9);
 const f=1/(2*pi*Math.sqrt(ind*1e-6*cap*1e-12))/1e6;
 const {time}=useMotion(),theta=2*pi*time*(.22+Math.min(f,160)/270),charge=Math.cos(theta),current=-Math.sin(theta);
 return <><Frame title={figure.en}>
  <Label x={260} y={26}>LC oscillation circuit</Label>
  <Curve d="M123 68H397V105 M397 185V224H123V187 M123 101V68" color={ink}/>
  <Curve d="M123 101 q-28 10 0 20 q-28 10 0 20 q-28 10 0 20 q-28 10 0 26" color={blue} width={4}/>
  <line x1="365" y1="105" x2="429" y2="105" className={purple} strokeWidth="5"/>
  <line x1="365" y1="185" x2="429" y2="185" className={purple} strokeWidth="5"/>
  <Arrow x1={358} y1={196} x2={435} y2={94} color={ink} width={2} name="variable-capacitance"/>
  <Label x={79} y={148}>L</Label><Label x={449} y={148}>C</Label>
  <Label x={397} y={95} color="fill-violet-500" size={20}>{charge>.08?"+":charge<-.08?"−":"·"}</Label><Label x={397} y={207} color="fill-violet-500" size={20}>{charge>.08?"−":charge<-.08?"+":"·"}</Label>
  <g opacity={Math.abs(current)}><Arrow x1={current>0?159:340} y1={68} x2={current>0?340:159} y2={68} color={gold} name="lc-current-top"/><Arrow x1={current>0?340:159} y1={224} x2={current>0?159:340} y2={224} color={gold} name="lc-current-bottom"/></g>
  <Curve d={wavePath(166,143,188,t=>24*Math.sin(2*pi*(1.1+Math.min(f,110)/26)*t-theta))} color={blue} width={2.5}/>
  <Label x={260} y={265} size={18}>{fmt(f,3)} MHz</Label>
 </Frame><Controls><Range label={tr(l,"الحث الذاتي L","Inductance L")} value={ind} min={.5} max={20} step={.1} unit=" μH" onChange={setInd}/><Range label={tr(l,"السعة C","Capacitance C")} value={cap} min={.5} max={20} step={.1} unit=" pF" onChange={setCap}/><Note><bdi>fᵣ = 1 / (2π√LC) = {fmt(f,3)} MHz · λ = {fmt(300/f,3)} m</bdi><br/>{tr(l,"القيم الابتدائية من المثال الأول في صفحة 138.","Initial values are from Example 1 on page 138.")}</Note></Controls></>;
}
function AntennaLength({figure,language:l}:ModelProps) {
 const [ground,setGround]=useState(figure.id===14?1:0),[freq,setFreq]=useState(200),[low,setLow]=useState(false);
 const hz=low?freq*1e3:freq*1e6,wavelength=3e8/hz, len=wavelength/(ground?4:2);
 const {time}=useMotion(),theta=2*pi*time*(.27+freq/(low?400:600)),v=Math.cos(theta),i=Math.sin(theta);
 const display=(n:number)=>n>=1000?fmt(n/1000,3)+" km":n>=1?fmt(n,3)+" m":fmt(n*100,2)+" cm";
 return <><Frame title={figure.en}>
  <Label x={260} y={24}>{ground?"Grounded quarter-wave antenna":"Half-wave dipole antenna"}</Label>
  <line x1="32" y1="145" x2="488" y2="145" className="stroke-border" strokeWidth="1"/>
  {ground?<><line x1="260" y1="48" x2="260" y2="150" className={blue} strokeWidth="8" strokeLinecap="round"/><line x1="260" y1="150" x2="260" y2="251" className={blue} strokeWidth="4" strokeDasharray="6 5"/><rect x="30" y="148" width="460" height="105" className="fill-emerald-500/10"/><Curve d="M32 150H488" color={green} width={3}/><Curve d={Array.from({length:81},(_,n)=>{const t=n/80;return (n?"L":"M")+fmt(260+66*v*Math.cos(pi*t/2),1)+" "+fmt(48+102*t,1)}).join(" ")} color={gold}/><Curve d={Array.from({length:81},(_,n)=>{const t=n/80;return (n?"L":"M")+fmt(260+66*i*Math.sin(pi*t/2),1)+" "+fmt(48+102*t,1)}).join(" ")} color={purple}/><Arrow x1={205} y1={96} x2={205} y2={48} color={ink} width={1.5} name="quarter-length-top"/><Arrow x1={205} y1={96} x2={205} y2={150} color={ink} width={1.5} name="quarter-length-bottom"/><Label x={176} y={103}>λ/4</Label><Label x={331} y={52} size={12} color="fill-amber-600 dark:fill-amber-400">V max</Label><Label x={353} y={137} size={12} color="fill-violet-500">I max</Label><Label x={185} y={220} size={14}>Image</Label><Label x={413} y={145} size={13}>Ground</Label></>:<>
   <line x1="55" y1="145" x2="250" y2="145" className={blue} strokeWidth="8" strokeLinecap="round"/>
   <line x1="270" y1="145" x2="465" y2="145" className={blue} strokeWidth="8" strokeLinecap="round"/>
   <Curve d={wavePath(55,145,410,t=>57*v*Math.cos(pi*t))} color={gold}/>
   <Curve d={wavePath(55,145,410,t=>55*i*Math.sin(pi*t))} color={purple}/>
   <Label x={260} y={77} color="fill-violet-500">I max</Label><Label x={58} y={220} color="fill-amber-600 dark:fill-amber-400">V max</Label><Label x={462} y={220} color="fill-amber-600 dark:fill-amber-400">V max</Label>
   <Curve d="M250 145V193 M270 145V193" color={ink}/><Arrow x1={345} y1={205} x2={273} y2={190} color={ink} width={1.5} name="feed-point-label"/><Label x={391} y={211} size={13}>Feed point</Label>
   <Label x={260} y={265} size={16}>λ/2</Label>
  </>}
 </Frame><Controls><Choices values={["λ/2","λ/4"]} selected={ground} onSelect={setGround} label={tr(l,"نوع الهوائي","Antenna type")}/><Choices values={["MHz","kHz"]} selected={low?1:0} onSelect={n=>{setLow(n===1);setFreq(n===1?20:200)}} label={tr(l,"وحدة التردد","Frequency unit")}/><Range label={tr(l,"تردد الإشارة","Signal frequency")} value={freq} min={low?20:30} max={low?200:300} step={low?10:5} unit={low?" kHz":" MHz"} onChange={setFreq}/><Note><bdi>λ = c/f = {display(wavelength)} · L = λ/{ground?4:2} = {display(len)}</bdi><br/>{tr(l,ground?"الصورة الأرضية تكمل خصائص الهوائي نصف الموجي.":"التيار أعظم عند نقطة التغذية والفولتية أعظم عند الطرفين.",ground?"The ground image completes the half-wave antenna properties.":"Current is greatest at the feed point; voltage is greatest at the ends.")}</Note></Controls></>;
}
function Circuit({figure,language:l}:ModelProps) {
 const tx=figure.id===15;
 const {stage,select:setStage,progress,activation}=useSequence(0,[0,1,2],1.7),[tune,setTune]=useState(90);
 const {time}=useMotion(),theta=phaseAt(time,1.4);
 const match=Math.abs(100-tune),strength=Math.max(0,1-match/35);
 const labels=tx?["Oscillator / LC","Mutual induction","Antenna / wave"]:["Antenna / wave","Mutual induction","Resonance / output"];
 return <><Frame title={figure.en}>
  <Label x={260} y={25}>{tx?"Transmission circuit":"Receiving circuit"}</Label>
  <Box x={20} y={93} w={128} h={93} label={tx?"Oscillator (LC)":"Antenna"} activation={activation(0)}/>
  <Box x={196} y={93} w={128} h={93} label="Induction" activation={activation(1)} color={purple}/>
  <Box x={372} y={93} w={128} h={93} label={tx?"Antenna":"LC / Output"} activation={activation(2)} color={gold}/>
  <Arrow x1={149} y1={139} x2={194} y2={139} color={stage>=1?blue:ink} name="circuit-first-stage"/>
  <Arrow x1={325} y1={139} x2={370} y2={139} color={stage>=2?purple:ink} name="circuit-second-stage"/>
  <Curve d={wavePath(31,62,105,t=>12*Math.sin(2*pi*5*t-theta))} color={blue}/>
  <Curve d={wavePath(384,220,104,t=>(tx?14:14*strength)*Math.sin(2*pi*5*t-theta))} color={gold}/>
  {tx?<><Antenna x={436} y={91} scale={.65}/><g opacity={.25+.75*activation(2)}><Curve d="M453 39Q475 54 453 69" color={blue}/><Curve d="M465 27Q498 54 465 81" color={blue}/></g></>:<><Antenna x={85} y={93} scale={.55}/><Label x={436} y={251} size={13}>Tuned output</Label></>}
  {stage<2&&<DotOnLine x1={stage===0?149:325} y1={139} x2={stage===0?194:370} y2={139} t={progress} color="fill-sky-500"/>}
  <Label x={260} y={278} size={14}>{labels[stage]}</Label>
 </Frame><Controls><Choices values={l==="ar"?(tx?["دائرة الرنين","الحث المتبادل","الإرسال"]:["التقاط الموجة","الحث المتبادل","الموالفة"]):labels} label={tr(l,"مراحل الدائرة","Circuit stages")} selected={stage} onSelect={setStage}/>{!tx&&<Range label={tr(l,"تردد الموالفة (الإشارة 100 MHz)","Tuned frequency (signal 100 MHz)")} min={65} max={135} step={1} unit=" MHz" value={tune} onChange={setTune}/>}<Note>{tx?tr(l,["تولّد دائرة الرنين إشارة كهربائية.","يُستحث تيار متناوب بالتردد نفسه في ملف الهوائي.","يشع الهوائي موجات كهرومغناطيسية."][stage],["The LC circuit generates the electrical signal.","Mutual induction produces AC in the antenna coil at the same frequency.","The antenna radiates the electromagnetic wave."][stage]):tr(l,"تبلغ الاستجابة أقصاها عند تطابق تردد دائرة الرنين مع تردد الإشارة. شريط الاستجابة نوعي لا يمثل دارة حقيقية بعامل جودة محدد.","At resonance, the tuned circuit frequency equals the incoming signal frequency. Relative response is illustrative.")}</Note></Controls></>;
}
function Detection({figure,language:l}:ModelProps) {
 const magnetic=figure.id===18,[angle,setAngle]=useState(0);
 const gain=Math.abs(Math.cos(angle*pi/180));const {time}=useMotion(),theta=phaseAt(time,2.5);
 return <><Frame title={figure.en}>
  <Label x={260} y={25}>{magnetic?"Detection using magnetic field":"Detection using electric field"}</Label>
  {magnetic?<><Curve d={Array.from({length:121},(_,j)=>{const t=j/120,a=Math.sin(2*pi*2.5*t-theta);return (j?"L":"M")+coord(28+166*t-17*a)+" "+coord(135+17*a);}).join(" ")} color={purple}/><Label x={107} y={92} size={12} color="fill-violet-500">B (projection)</Label></>:<><Curve d={wavePath(22,135,172,t=>35*Math.sin(2*pi*2.5*t-theta))} color={blue}/><Label x={107} y={85} size={12} color="fill-sky-500">E</Label></>}
  <Arrow x1={30} y1={208} x2={190} y2={208} color={ink} name="detector-incoming-wave"/><Label x={104} y={233} size={13}>Incoming wave</Label>
  {magnetic?<><ellipse cx="250" cy="137" rx={Math.max(3,42*gain)} ry="67" className={purple} fill="none" strokeWidth="5"/><g opacity={Math.abs(Math.cos(theta))*gain}><Label x={250} y={142} color="fill-violet-500" size={16}>{Math.cos(theta)>=0?"⊙":"⊗"}</Label></g></>:<g transform={"rotate("+angle+" 250 137)"}><line x1="250" y1="66" x2="250" y2="130" className={blue} strokeWidth="9" strokeLinecap="round"/><line x1="250" y1="144" x2="250" y2="208" className={blue} strokeWidth="9" strokeLinecap="round"/></g>}
  <Arrow x1={magnetic?250+Math.max(3,42*gain):Math.max(258,250+71*Math.sin(angle*pi/180))} y1={137} x2={338} y2={137} color={purple} name="detector-output"/><DotOnLine x1={magnetic?250+Math.max(3,42*gain):Math.max(258,250+71*Math.sin(angle*pi/180))} y1={137} x2={338} y2={137} t={cycle(time,1.6)} color="fill-violet-500" alpha={gain}/>
  <Box x={338} y={112} w={158} h={50} label="LC / RF amplifier" active={gain>.6}/>
  <rect x="338" y="169" width="158" height="22" rx="8" className="fill-muted"/>
  <rect x="338" y="169" width={158*gain} height="22" rx="8" className="fill-emerald-500"/>
  <Label x={417} y={217} size={15}>{Math.round(gain*100)}% relative</Label>
 </Frame><Controls><Range label={tr(l,magnetic?"زاوية العمود على الحلقة مع الفيض B":"زاوية الهوائي مع المجال E",magnetic?"Angle between loop normal and B":"Angle between antenna and E")} min={0} max={90} step={5} unit="°" value={angle} onChange={setAngle}/><Note>{tr(l,magnetic?"تزداد الاستجابة عندما يكون مستوى الحلقة عمودياً على اتجاه الفيض المغناطيسي (عمود الحلقة موازٍ للفيض).":"تزداد الاستجابة عندما يكون الهوائي موازياً للمجال الكهربائي.",magnetic?"Reception is strongest when the loop plane is perpendicular to magnetic flux (its normal is parallel to B).":"Reception is strongest when the antenna is aligned with the electric field.")} <bdi>|cos θ| = {fmt(gain)}</bdi></Note></Controls></>;
}
function Digital({figure,language:l}:ModelProps) {
 const [bits,setBits]=useState([1,0,1,1,0,1]);const {stage,select:setStage,activation}=useSequence(0,[0,1,2,3],2.2);
 const {time}=useMotion(),scan=cycle(time,3.6);
 const y=174,w=450/6;
 // Travel along both the horizontal runs and the vertical edges of the digital trace.
 const segments:{a:[number,number];b:[number,number];length:number}[]=[];
 for(let i=0;i<bits.length;i++){
   const x=35+i*w,level=y-bits[i]*50;
   if(i>0&&bits[i-1]!==bits[i])segments.push({a:[x,y-bits[i-1]*50],b:[x,level],length:50});
   segments.push({a:[x,level],b:[x+w,level],length:w});
 }
 let remaining=scan*segments.reduce((sum,segment)=>sum+segment.length,0);
 let cursor=segments[0].a;
 for(const segment of segments){if(remaining<=segment.length){const t=remaining/segment.length;cursor=[mix(segment.a[0],segment.b[0],t),mix(segment.a[1],segment.b[1],t)];break;}remaining-=segment.length;cursor=segment.b;}
 const bitIndex=Math.min(5,Math.max(0,Math.floor((cursor[0]-35)/w)));
 const trace=bits.map((b,i)=>{const x=35+i*w;return (i?"L":"M")+x+" "+(y-b*50)+" H"+(x+w)}).join(" ");
 return <><Frame title={figure.en}>
  {["Analog","Encoder","Channel","Decoder"].map((s,i)=><g key={s}><Box x={12+i*127} y={38} w={115} h={48} label={s} activation={activation(i)}/>{i<3&&<Arrow x1={127+i*127} y1={62} x2={138+i*127} y2={62} color={blue} width={1.5} name="digital-signal-flow"/>}</g>)}
  <rect x={35+bitIndex*w} y="107" width={w} height="88" rx="5" className="fill-primary/10"/><Curve d={trace} color={blue} width={4}/><FlowDot x={cursor[0]} y={cursor[1]} alpha={edgeFade(scan)}/>{bits.map((b,i)=><g key={i}><line x1={35+i*w} y1="108" x2={35+i*w} y2="195" className="stroke-border" strokeDasharray="4 4"/><Label x={35+i*w+w/2} y={213}>{b}</Label></g>)}
  <Label x={260} y={263} size={14}>{["Information signal","Represent data as bits","Transmit encoded data","Recover information"][stage]}</Label>
 </Frame><Controls><div className="grid grid-cols-6 gap-2" dir="ltr">{bits.map((bit,i)=><button type="button" key={i} aria-label={"Bit "+(i+1)+": "+bit+"; toggle"} aria-pressed={bit===1} onClick={()=>setBits(b=>b.map((v,j)=>j===i?1-v:v))} className={"min-h-11 rounded-xl border text-lg font-black "+(bit?"bg-primary text-primary-foreground border-primary":"bg-card border-border")}>{bit}</button>)}</div><Choices values={l==="ar"?["تماثلي","ترميز","نقل","فك الترميز"]:["Analog","Encode","Transmit","Decode"]} selected={stage} onSelect={setStage} label="Digital stages"/><Note>{tr(l,"يحوّل التضمين الرقمي المعلومات إلى تمثيل رقمي للنقل ثم تُستعاد عند الاستقبال. غيّر البتات وشاهد الإشارة الرقمية.","Digital modulation encodes information for transmission and recovers it at the receiver. Toggle bits to explore the digital signal.")}</Note></Controls></>;
}
function Modulation({figure,language:l}:ModelProps) {
 const mode=figure.id===20?"AM":figure.id===21?"FM":"PM";
 const [index,setIndex]=useState(60),[carrier,setCarrier]=useState(10);
 const {time}=useMotion(),shift=time*.17;
 const m=index/100,info=(t:number)=>Math.sin(2*pi*2*(t-shift)),base=(t:number)=>Math.sin(2*pi*carrier*(t-shift));
 // FM phase is the integral of instantaneous frequency deviation; PM phase follows the message directly.
 const out=(t:number)=>mode==="AM"?(1+m*info(t))*base(t)/2:mode==="FM"?Math.sin(2*pi*carrier*(t-shift)-(m*3/2)*(Math.cos(4*pi*(t-shift))-1)):Math.sin(2*pi*carrier*(t-shift)+m*3*info(t));
 return <><Frame title={figure.en} height={330}>
  {[[70,"Information wave"],[164,"Carrier wave"],[264,mode+" output"]].map(([y,s])=><g key={s}><Label x={16} y={Number(y)-34} anchor="start" size={14}>{s}</Label><line x1="20" y1={Number(y)} x2="500" y2={Number(y)} className="stroke-border" strokeWidth="1"/></g>)}
  <Curve d={wavePath(20,70,480,t=>22*info(t))} color={purple}/>
  <Curve d={wavePath(20,164,480,t=>24*base(t))} color={blue}/>
  <Curve d={wavePath(20,264,480,t=>30*out(t))} color={gold}/>
  {mode==="AM"&&<><Curve d={wavePath(20,264,480,t=>15*(1+m*info(t)))} color={purple} width={1.5} dash="4 4"/><Curve d={wavePath(20,264,480,t=>-15*(1+m*info(t)))} color={purple} width={1.5} dash="4 4"/></>}
 </Frame><Controls><Range label={tr(l,"عمق التضمين النسبي","Relative modulation depth")} value={index} min={0} max={100} step={5} unit="%" onChange={setIndex}/><Range label={tr(l,"دورات الموجة الحاملة","Carrier cycles")} value={carrier} min={6} max={20} step={1} onChange={setCarrier}/><Note>{mode==="AM"?tr(l,"في AM تتغير سعة الموجة الحاملة تبعاً للإشارة المحمولة، بينما يبقى تردد الحاملة ثابتاً.","AM changes the carrier amplitude with the information signal while the carrier frequency remains constant."):mode==="FM"?tr(l,"في FM يتغير التردد اللحظي للموجة الحاملة تبعاً للإشارة المحمولة، مع ثبات السعة.","FM changes instantaneous carrier frequency with the information signal, with constant amplitude."):tr(l,"في PM يتغير طور الموجة الحاملة تبعاً للإشارة المحمولة، مع ثبات السعة.","PM shifts the carrier phase as a function of the information signal, with constant amplitude.")}</Note></Controls></>;
}
function Propagation({figure,language:l}:ModelProps) {
 const sky=figure.id===24,[mode,setMode]=useState(0);
 const night=sky&&mode===1,ground=!sky&&mode===0;
 const reach=ground?296:night?461:340;const {time}=useMotion(),travel=cycle(time,3.1);
 const earthY=(x:number)=>{const t=(x-28)/464;return 202+170*t*(1-t);};
 const layerY=(x:number)=>{const t=(x-28)/464;return (night?46:99)-82*t*(1-t);};
 const txBase=earthY(57),rxBase=earthY(reach),reflectX=(57+reach)/2;
 const tx:Point=[57,txBase-53],rx:Point=[reach,rxBase-47],reflect:Point=[reflectX,layerY(reflectX)];
 const ga:Point=[57,txBase-5],gc:Point=[reach,rxBase-5],gb:Point=[(57+reach)/2,(ga[1]+gc[1])/2+85*((reach-57)/464)**2];
 const groundAt=(t:number)=>quadratic(ga,gb,gc,t);
 return <><Frame title={figure.en}>
   <Ground y={202}/>
   <Antenna x={57} y={txBase} scale={.8}/><Antenna x={reach} y={rxBase} scale={.7}/>
   <Curve d="M28 46Q260 5 492 46" color={purple} width={4}/><Label x={260} y={23} size={13}>F-layer</Label>
   {!night&&<><Curve d="M28 99Q260 58 492 99" color={gold} width={3} dash="6 5"/><Label x={260} y={72} size={13}>D-layer</Label></>}
   {ground?<><Curve d={"M"+ga.join(" ")+" Q"+gb.join(" ")+" "+gc.join(" ")} color={blue} width={4}/><PathHead at={groundAt} t={.5} color={blue} name="ground-wave"/><PathHead at={groundAt} t={.97} color={blue} name="ground-wave"/></>:<>
     <Arrow x1={tx[0]} y1={tx[1]} x2={reflect[0]} y2={reflect[1]} color={blue} width={3} name="sky-wave-incident"/>
     <Arrow x1={reflect[0]} y1={reflect[1]} x2={rx[0]} y2={rx[1]} color={blue} width={3} name="sky-wave-return"/>
   </>}
   {ground?<DotOnQuadratic a={ga} b={gb} c={gc} t={travel}/>:travel<.5?<DotOnLine x1={tx[0]} y1={tx[1]} x2={reflect[0]} y2={reflect[1]} t={travel*2}/>:<DotOnLine x1={reflect[0]} y1={reflect[1]} x2={rx[0]} y2={rx[1]} t={(travel-.5)*2}/>}
   <Label x={260} y={280} size={13}>{ground?"Ground wave follows Earth":night?"Night: higher F-layer":"Day: lower layer / shorter range"}</Label>
 </Frame><Controls><Choices label={sky?tr(l,"وقت اليوم","Time of day"):tr(l,"طريقة الانتشار","Propagation mode")} values={sky?(l==="ar"?["نهار","ليل"]:["Day","Night"]):(l==="ar"?["أرضية","سماوية"]:["Ground wave","Sky wave"])} selected={mode} onSelect={setMode}/><Note>{ground?tr(l,"تنتشر الموجات الأرضية قرب سطح الأرض وتتبع انحناءه.","Ground waves travel close to Earth’s surface and follow its curvature."):night?tr(l,"تختفي طبقة D ليلاً وتبقى F؛ يزداد مدى الاستقبال وفق الشرح في الكتاب.","The D-layer disappears at night while F remains; reception range increases in the textbook model."):tr(l,"تعتمد الموجات السماوية على طبقات الأيونوسفير، ويكون المدى أقصر نهاراً وفق نموذج الكتاب.","Sky waves depend on ionospheric layers; the textbook model shows a shorter daytime range.")}</Note></Controls></>;
}
function SatCom({figure,language:l}:ModelProps) {
 const {stage,select:setStage,progress,activation}=useSequence(0,[0,1,2],1.6);
 return <><Frame title={figure.en}>
  <Ground y={218}/><SatelliteIcon x={260} y={59}/><Antenna x={65} y={231} scale={.9}/><Antenna x={455} y={231} scale={.9}/>
  <Curve d="M20 122Q260 90 500 122" color={purple} width={2} dash="6 6"/><Label x={260} y={112} size={12}>Ionosphere</Label>
  <g opacity={.55+.45*activation(0)}><Arrow x1={68} y1={168} x2={239} y2={81} color={blue} width={5} name="satellite-uplink"/><Label x={132} y={102} size={13}>Uplink</Label></g>
  <g opacity={.55+.45*activation(2)}><Arrow x1={281} y1={81} x2={450} y2={168} color={gold} width={5} name="satellite-downlink"/><Label x={392} y={102} size={13}>Downlink</Label></g>
  {stage===0&&<DotOnLine x1={68} y1={168} x2={239} y2={81} t={progress}/>}{stage===2&&<DotOnLine x1={281} y1={81} x2={450} y2={168} t={progress} color="fill-amber-500"/>}{stage===1&&<rect x={185-progress*7} y={15-progress*5} width={150+progress*14} height={88+progress*10} rx="18" opacity={edgeFade(progress)*(1-progress*.7)} className="stroke-emerald-500" strokeWidth="3" fill="none"/>}
  <Label x={65} y={258} size={13}>Station A</Label><Label x={455} y={258} size={13}>Station B</Label>
 </Frame><Controls><Choices label="Satellite communication stages" values={l==="ar"?["إرسال","تقوية","إعادة إرسال"]:["Uplink","Repeat","Downlink"]} selected={stage} onSelect={setStage}/><Note>{tr(l,["تخترق الموجات الفضائية الأيونوسفير في اتجاه القمر.","القمر الصناعي يعمل محطة إعادة وتقوية للإشارة.","يعيد القمر بث الإشارة نحو محطة أرضية بعيدة."][stage],["Space waves pass through the ionosphere towards the satellite.","The satellite acts as a repeater and boosts the received signal.","The satellite rebroadcasts the signal to a distant Earth station."][stage])}</Note></Controls></>;
}
function Radar({figure,language:l}:ModelProps) {
 const [time,setTime]=useState(40);const {stage:step,select:setStep,progress,activation}=useSequence(0,[0,1],1.7);
 const d=3e8*time*1e-6/2/1000;
 const target=212+time*2.4;
 return <><Frame title={figure.en}>
  <Label x={260} y={25}>Radio Detection and Ranging</Label>
  <g transform="translate(72 145)"><path d="M-33 -35Q-50 34 33 39Q2 5 -33 -35Z" className="fill-sky-500/20 stroke-sky-500" strokeWidth="3"/><line x1="-2" y1="14" x2="-2" y2="73" className={ink} strokeWidth="5"/><path d="M-30 73H25" className={ink} strokeWidth="5"/></g>
  <rect x={target-16} y="119" width="32" height="40" rx="6" className="fill-card stroke-muted-foreground" strokeWidth="2"/>
  <Label x={target} y={110} size={14}>Target</Label>
  <g opacity={.55+.45*activation(0)}><Arrow x1={107} y1={126} x2={target-16} y2={126} color={blue} width={4} name="radar-transmitted-pulse"/><Label x={(107+target)/2} y={106} size={13}>Sent pulse</Label></g>
  <g opacity={.55+.45*activation(1)}><Arrow x1={target-16} y1={153} x2={107} y2={153} color={gold} width={4} name="radar-echo"/><Label x={(107+target)/2} y={176} size={13}>Echo</Label></g>
  {step===0?<DotOnLine x1={107} y1={126} x2={target-16} y2={126} t={progress}/>:<DotOnLine x1={target-16} y1={153} x2={107} y2={153} t={progress} color="fill-amber-500"/>}
  <Curve d={"M107 221H"+target} color={ink} dash="5 5"/><Label x={(107+target)/2} y={247}>{fmt(d)} km</Label>
 </Frame><Controls><Range label={tr(l,"زمن الذهاب والإياب","Round-trip pulse time")} min={10} max={100} step={5} value={time} unit=" μs" onChange={setTime}/><Choices label="Pulse direction" values={l==="ar"?["إرسال","انعكاس"]:["Transmit","Echo"]} selected={step} onSelect={setStep}/><Note><bdi>d = c Δt / 2 = {fmt(d)} km</bdi> · {tr(l,"يقاس الزمن الكلي للنبضة من المرسل إلى الهدف ثم العودة.","The measured pulse time is the round trip to the target and back.")}</Note></Controls></>;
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
 const {stage:part,select:setPart,progress,activation}=useSequence(0,[5,0,1,2,3,4,6,7,8],1.4);
 const positions=[[16,105],[145,105],[274,105],[403,105],[403,21],[145,174],[403,248],[210,248],[16,248]];
  return <><Frame title={figure.en} height={350}>
  {[0,1,2].map(i=><Arrow key={i} x1={positions[i][0]+111} y1={132} x2={positions[i+1][0]} y2={132} color={blue} width={2} name="radar-transmission-chain"/>)}
  <Arrow x1={459} y1={105} x2={459} y2={71} color={blue} name="radar-switch-to-antenna"/><Arrow x1={479} y1={71} x2={479} y2={105} color={gold} name="radar-antenna-to-switch"/>
  <Arrow x1={459} y1={155} x2={459} y2={248} color={gold} name="radar-switch-to-receiver"/>
  <Arrow x1={403} y1={274} x2={321} y2={274} color={gold} name="radar-receiver-to-processor"/><Arrow x1={210} y1={274} x2={127} y2={274} color={gold} name="radar-processor-to-monitor"/>
  <Arrow x1={200} y1={174} x2={200} y2={155} color={purple} width={2} dashed name="radar-timer-to-modulator"/><Arrow x1={228} y1={224} x2={265} y2={248} color={purple} width={2} dashed name="radar-timer-to-processor"/>
  {radarParts.map((p,i)=><Box key={p[0]} x={positions[i][0]} y={positions[i][1]} w={111} h={50} label={p[0]} activation={activation(i)} color={i===5?purple:blue}/>)}
  {part<3&&<DotOnLine x1={positions[part][0]+111} y1={132} x2={positions[part+1][0]} y2={132} t={progress}/>}
  {part===3&&<DotOnLine x1={459} y1={105} x2={459} y2={71} t={progress}/>}
  {part===4&&<DotOnLine x1={479} y1={71} x2={479} y2={105} t={progress} color="fill-amber-500"/>}
  {part===5&&<><DotOnLine x1={200} y1={174} x2={200} y2={155} t={progress} color="fill-violet-500"/><DotOnLine x1={228} y1={224} x2={265} y2={248} t={progress} color="fill-violet-500"/></>}
  {part===6&&(progress<.5?<DotOnLine x1={459} y1={155} x2={459} y2={248} t={progress*2} color="fill-amber-500"/>:<DotOnLine x1={403} y1={274} x2={321} y2={274} t={(progress-.5)*2} color="fill-amber-500"/>)}
  {part===7&&<DotOnLine x1={210} y1={274} x2={127} y2={274} t={progress} color="fill-amber-500"/>}
  {part===8&&<rect x="21" y="253" width="101" height="40" rx="8" fill="none" className="stroke-emerald-500" strokeWidth={1+progress*3} opacity={edgeFade(progress)}/>}
  <Label x={260} y={331} size={13}>TX → antenna → echo → RX → display</Label>
 </Frame><Controls><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{radarParts.map((p,i)=><button key={p[0]} type="button" aria-pressed={part===i} onClick={()=>setPart(i)} className={"min-h-11 rounded-xl border px-2 py-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary "+(part===i?"border-primary bg-primary text-primary-foreground":"bg-card border-border")}>{i+1}. {l==="ar"?p[1]:p[0]}</button>)}</div><Note><strong>{l==="ar"?radarParts[part][1]:radarParts[part][0]}</strong> · {l==="ar"?radarParts[part][3]:radarParts[part][2]}</Note></Controls></>;
}
function Sensing({figure,language:l}:ModelProps) {
 const [mode,setMode]=useState(figure.id===29?1:0),[target,setTarget]=useState(0);
 const targets=["Vegetation","Water","Buildings"],xs=[109,260,440],ys=[180,225,155],x=xs[target],y=ys[target];
  const incidentStart:Point=mode===0?[245,86]:[438,67],incidentEnd:Point=[x-9,y],returnStart:Point=[x+9,y],returnEnd:Point=[275,86];
 const {time}=useMotion(),travel=cycle(time,3);
 return <><Frame title={figure.en}>
  <SatelliteIcon x={260} y={52}/>
  {mode===1&&<><circle cx="458" cy="45" r="21" className="fill-amber-500/30 stroke-amber-500" strokeWidth="3"/><Label x={458} y={79} size={13}>Sun</Label></>}
  <rect x="15" y="225" width="490" height="45" rx="10" className="fill-emerald-500/15"/>
  <path d="M35 225L67 176 100 225Z M76 225L110 160 143 225Z" className="fill-emerald-500/35 stroke-emerald-500" strokeWidth="2"/>
  <path d="M200 225Q225 209 260 225Q295 240 320 225V260H200Z" className="fill-sky-500/35 stroke-sky-500" strokeWidth="2"/>
  <rect x="377" y="181" width="34" height="44" className="fill-card stroke-muted-foreground" strokeWidth="2"/><rect x="419" y="155" width="46" height="70" className="fill-card stroke-muted-foreground" strokeWidth="2"/>
  <circle cx={x} cy={y} r="18" className="stroke-primary" strokeWidth="2" fill="none" strokeDasharray="4 3"/>
   <Arrow x1={incidentStart[0]} y1={incidentStart[1]} x2={incidentEnd[0]} y2={incidentEnd[1]} color={mode===0?blue:gold} width={mode===0?4:3} dashed={mode===1} name="sensing-incident"/>
   <Arrow x1={returnStart[0]} y1={returnStart[1]} x2={returnEnd[0]} y2={returnEnd[1]} color={purple} width={4} name="sensing-return"/>
   {travel<.5?<DotOnLine x1={incidentStart[0]} y1={incidentStart[1]} x2={incidentEnd[0]} y2={incidentEnd[1]} t={travel*2} color={mode===0?"fill-sky-500":"fill-amber-500"}/>:<DotOnLine x1={returnStart[0]} y1={returnStart[1]} x2={returnEnd[0]} y2={returnEnd[1]} t={(travel-.5)*2} color="fill-violet-500"/>}
  <Label x={260} y={18} size={12}>{mode===0?"Active: emitted + reflected":"Passive: reflected sunlight"}</Label>
  <Label x={260} y={285} size={13}>{targets[target]}</Label>
 </Frame><Controls><Choices label={tr(l,"مصدر الطاقة","Energy source")} values={l==="ar"?["فعال","غير فعال"]:["Active","Passive"]} selected={mode} onSelect={setMode}/><Choices label={tr(l,"الهدف الأرضي","Target")} values={l==="ar"?["نباتات","مياه","مبانٍ"]:targets} selected={target} onSelect={setTarget}/><Note>{tr(l,mode===0?"في التحسس الفعال يرسل الجهاز إشعاعاً نحو الهدف ثم يستقبل الإشعاع المرتد.":"في التحسس غير الفعال يستقبل الجهاز إشعاعاً طبيعياً منعكساً أو منبعثاً من الهدف دون مصدر إرسال خاص به.",mode===0?"Active remote sensing illuminates a target with its own energy and receives the reflected signal.":"Passive sensors receive naturally reflected or emitted radiation without transmitting their own signal.")}</Note></Controls></>;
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
  <div data-testid="physics-model"><MotionClock playing={playing} speed={speed}><DiagramModel {...props}/></MotionClock></div>
  <p className="mt-2 text-xs text-muted-foreground">{tr(l,"الحركة مبطّأة للتوضيح وليست بالزمن الفيزيائي الحقيقي.","Motion is slowed down for learning, not shown in real physical time.")}</p>
 </PlayingContext.Provider>;
}

