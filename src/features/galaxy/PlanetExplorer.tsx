import { Component, lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Footprints, Orbit, Maximize, X, Volume2, VolumeX, Info, Check, MapPin, ShoppingCart } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import type { AppLanguage } from "@/components/LanguageGate";
import { colonyStage, GALAXY_BIOMES, GALAXY_PLOTS, GALAXY_ITEMS, GALAXY_SURVIVAL, itemAtPlot, type GalaxyCoordinate, type GalaxyPlanet, type GalaxyPlot } from "./catalog";

import { ColonyDashboard } from "./ColonyDashboard";
import { GalaxyPlayerHud } from "./GalaxyPlayerHud";
import type { ColonyResources } from "./survival";
import type { DecorMap } from "./shop";

const PlanetScene = lazy(() => import("./PlanetScene"));
const DIRECTIONS = [
  { key: "ArrowUp", icon: ArrowUp, north: 1, east: 0, ar: "امشِ للأعلى", en: "Walk up", position: "col-start-2 row-start-1" },
  { key: "ArrowLeft", icon: ArrowLeft, north: 0, east: -1, ar: "امشِ لليسار", en: "Walk left", position: "col-start-1 row-start-2" },
  { key: "ArrowDown", icon: ArrowDown, north: -1, east: 0, ar: "امشِ للأسفل", en: "Walk down", position: "col-start-2 row-start-2" },
  { key: "ArrowRight", icon: ArrowRight, north: 0, east: 1, ar: "امشِ لليمين", en: "Walk right", position: "col-start-3 row-start-2" },
] as const;
const LETTERS: Record<string, string> = { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" };
const labels = {
  ar: {
    land: "ادخل منظور POV", orbit: "ارجع للمدار", surface: "منظور الشخص الأول · POV", explore: "استكشف سطح الكوكب",
    aim: "اسحب حتى تدوّر · قرّب بإصبعين أو بعجلة الفأرة", walk: "اسحب حتى تنظر حولك · الأسهم للمشي",
    fallback: "العرض الثلاثي الأبعاد يحتاج متصفح يدعمه.", direction: "أزرار المشي", full: "ملء الشاشة", close: "خروج من الكوكب", mute: "كتم الخطوات", unmute: "تشغيل صوت الخطوات",
  },
  en: {
    land: "Enter POV", orbit: "Return to orbit", surface: "First-person view · POV", explore: "Explore the planet surface",
    aim: "Drag to orbit · Pinch or scroll to zoom", walk: "Drag to look around · arrows to walk",
    fallback: "The 3D view requires a compatible browser.", direction: "Walking controls", full: "Full screen", close: "Exit planet", mute: "Mute footsteps", unmute: "Unmute footsteps",
  },
};

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function PlanetPlaceholder({ world, label }: { world: Pick<GalaxyPlanet, "biome">; label?: string }) {
  const biome = GALAXY_BIOMES[world.biome];
  return <div className="galaxy-preview-fallback grid h-full place-content-center place-items-center gap-4 px-6 text-center">
    <span className="galaxy-preview-orb" aria-hidden="true" style={{
      "--galaxy-planet-surface": biome.water, "--galaxy-atmosphere": biome.glow,
    } as CSSProperties} />
    {label && <p className="max-w-64 text-xs text-slate-200">{label}</p>}
  </div>;
}

export function PlanetExplorer({ world, account, language, caption, summary, selectedPlot = null, onPlot, className, resources, decor, selectedDecorSlot, onDecorSlot, shopPanel }: {
  world: GalaxyPlanet;
  account: string;
  language: AppLanguage;
  caption: string;
  summary?: ReactNode;
  selectedPlot?: GalaxyPlot | null;
  onPlot?: (plot: GalaxyPlot) => void;
  className?: string;
  resources?: ColonyResources;
  decor?: DecorMap;
  selectedDecorSlot?: number | null;
  onDecorSlot?: (slot:number)=>void;
  shopPanel?: ReactNode;
}) {
  const t = labels[language];
  const biome = GALAXY_BIOMES[world.biome];
  const scene = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const wasExpanded = useRef(false);
  const audio = useRef<AudioContext | null>(null);
  const hold = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastStep = useRef(-Infinity);
  const stopWalking = () => {
    if (hold.current !== null) clearInterval(hold.current);
    hold.current = null;
  };
  useEffect(() => {
    if (!expanded) {
      if (wasExpanded.current) launch.current?.focus({ preventScroll: true });
      wasExpanded.current = false;
      return;
    }
    wasExpanded.current = true;
    const modal = dialog.current;
    if (!modal) return;
    modal.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (modal.open) modal.close();
      document.body.style.overflow = overflow;
    };
  }, [expanded]);
  useEffect(() => {
    const stop = () => { if (hold.current !== null) clearInterval(hold.current); hold.current = null; };
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      stop();
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
      if (audio.current) void audio.current.close().catch(() => {});
      audio.current = null;
    };
  }, []);
  const footstep = () => {
    if (muted) return;
    try {
      const context = audio.current ?? (audio.current = new AudioContext());
      if (context.state === "suspended") void context.resume().catch(() => {});
      const now = context.currentTime;
      const duration = .14;
      const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const t = i / samples.length;
        samples[i] = (Math.random() * 2 - 1) * Math.exp(-t * 5);
      }
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 380 + Math.random() * 240;
      filter.Q.value = .65;
      const gain = context.createGain();
      gain.gain.setValueAtTime(.001, now);
      gain.gain.linearRampToValueAtTime(.17, now + .012);
      gain.gain.exponentialRampToValueAtTime(.001, now + duration);
      noise.connect(filter).connect(gain).connect(context.destination);
      noise.start(now);
      noise.stop(now + duration);
      const thump = context.createOscillator();
      thump.frequency.setValueAtTime(100, now);
      thump.frequency.exponentialRampToValueAtTime(48, now + .085);
      const low = context.createGain();
      low.gain.setValueAtTime(.075, now);
      low.gain.exponentialRampToValueAtTime(.001, now + .09);
      thump.connect(low).connect(context.destination);
      thump.start(now);
      thump.stop(now + .095);
    } catch { /* Sound is optional on browsers without Web Audio. */ }
  };
  const [location, setLocation] = useState<GalaxyCoordinate | null>(null);
  const walking = location !== null;
  const reduceMotion = useReducedMotion() ?? false;
  const [heading, setHeading] = useState(0);
  const [pitch, setPitch] = useState(-.09);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    if (walking) scene.current?.focus({ preventScroll: true });
  }, [walking]);

  const walk = (north: number, east: number) => {
    if (!walking || performance.now() - lastStep.current < 230) return;
    lastStep.current = performance.now();
    footstep();
    setLocation(current => {
    if (!current) return current;
    const radians = Math.PI / 180;
    const bearing = heading + Math.atan2(east, north);
    const step = 2.4 * radians;
    const lat = current.latitude * radians, lon = current.longitude * radians;
    const nextLat = Math.asin(Math.sin(lat) * Math.cos(step) + Math.cos(lat) * Math.sin(step) * Math.cos(bearing));
    const nextLon = lon + Math.atan2(Math.sin(bearing) * Math.sin(step) * Math.cos(lat), Math.cos(step) - Math.sin(lat) * Math.sin(nextLat));
    return {
      latitude: Math.max(-65, Math.min(65, nextLat / radians)),
      longitude: ((nextLon / radians + 540) % 360) - 180,
    };
    });
  };
  const moveWithKeys = (event: KeyboardEvent) => {
    const key = LETTERS[event.key.toLowerCase()] ?? event.key;
    const direction = DIRECTIONS.find(item => item.key === key);
    if (!walking || !direction || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    walk(direction.north, direction.east);
  };
  const toggleSurface = () => {
    drag.current = null;
    setShowGuide(false);
    setShowShop(false);
    stopWalking();
    if (walking) { setLocation(null); return; }
    setExpanded(true);
    setHeading(0);
    setPitch(-.09);
    const landing = GALAXY_PLOTS.find(plot => plot.id === world.placements.beacon);
    setLocation(landing ? { latitude: landing.latitude - 9, longitude: landing.longitude } : { latitude: 12, longitude: 0 });
  };

  const closeExplorer = () => { stopWalking(); drag.current = null; setShowGuide(false); setShowShop(false); setLocation(null); setExpanded(false); };
  const fallback = <PlanetPlaceholder world={world} label={t.fallback} />;
  const stage = <section dir={language === "ar" ? "rtl" : "ltr"} className={`galaxy-stage relative isolate min-w-0 overflow-hidden ${expanded ? "h-full w-full" : `rounded-[1.65rem] border ${className ?? ""}`}`}
    style={{ "--galaxy-atmosphere": biome.glow } as CSSProperties} aria-label={biome[language]}>
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-4 sm:p-5" style={expanded ? { paddingTop: "max(1rem, env(safe-area-inset-top))" } : undefined}>
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-slate-200">{walking ? t.surface : caption}</p>
        <h2 className="mt-0.5 text-xl font-black leading-snug text-white sm:text-2xl">{biome[language]}</h2>
        <p className="mt-1 text-[11px] font-semibold text-slate-200">{colonyStage(Object.keys(world.placements).length)[language]}</p>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {summary}
        {expanded && <button type="button" aria-label={language === "ar" ? "دليل المستعمرة" : "Colony guide"} aria-expanded={showGuide}
          onClick={() => { stopWalking(); setShowShop(false); setShowGuide(value => !value); }} className="galaxy-stage-button pointer-events-auto grid size-11 place-items-center rounded-xl"><Info aria-hidden="true" className="size-5"/></button>}
        {expanded && shopPanel && <button type="button" aria-label={language==="ar"?"متجر وتزيين":"Shop and decorate"} aria-expanded={showShop} onClick={()=>{stopWalking();setShowGuide(false);setShowShop(value=>!value);}} className="galaxy-stage-button pointer-events-auto grid size-11 place-items-center rounded-xl"><ShoppingCart aria-hidden="true" className="size-5"/></button>}
        {walking && <button type="button" aria-label={muted ? t.unmute : t.mute} aria-pressed={muted}
          onClick={() => { stopWalking(); setMuted(value => !value); }}
          className="galaxy-stage-button pointer-events-auto grid size-11 place-items-center rounded-xl">
          {muted ? <VolumeX aria-hidden="true" className="size-5"/> : <Volume2 aria-hidden="true" className="size-5"/>}
        </button>}
        <button ref={expanded ? undefined : launch} type="button" aria-label={expanded ? t.close : t.full}
          onClick={expanded ? closeExplorer : () => setExpanded(true)}
          className="galaxy-stage-button pointer-events-auto grid size-11 place-items-center rounded-xl">
          {expanded ? <X aria-hidden="true" className="size-5"/> : <Maximize aria-hidden="true" className="size-5"/>}
        </button>
      </div>
    </header>

    <div ref={scene} tabIndex={walking ? 0 : undefined} role={walking ? "group" : undefined}
      aria-label={walking ? t.explore : undefined} onKeyDown={moveWithKeys}
      onPointerDown={event => {
        if (!walking || !event.isPrimary || event.button !== 0) return;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const previous = drag.current;
        if (!walking || !previous || previous.id !== event.pointerId) return;
        const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        setHeading(value => (value - dx * .006) % (Math.PI * 2));
        setPitch(value => Math.max(-1.1, Math.min(1.1, value + dy * .005)));
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      onLostPointerCapture={() => { drag.current = null; }}
      className={`galaxy-viewport ${expanded ? "h-full w-full" : "h-[23rem] sm:h-[28rem] lg:h-[32rem]"} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-sky-300`}>
      <SceneBoundary fallback={fallback}>
        <Suspense fallback={<PlanetPlaceholder world={world} />}>
          <PlanetScene world={world} language={language} buildingLevels={resources?.buildingLevels} gearLevels={resources?.gearLevels} active={resources?.active} decor={decor} selectedDecorSlot={selectedDecorSlot} onDecorSlot={walking ? undefined : onDecorSlot ? slot=>{onDecorSlot(slot);if(expanded){setShowGuide(false);setShowShop(true);}} : undefined} location={location} avatar={null} reduceMotion={reduceMotion} heading={heading} pitch={pitch}
            selectedPlot={selectedPlot} onPlot={walking ? undefined : onPlot} fallback={fallback} />
        </Suspense>
      </SceneBoundary>
    </div>

    {expanded && !showShop && !showGuide && <GalaxyPlayerHud account={account} world={world} language={language} resources={resources} decor={decor} location={location} heading={heading}/>}
    {expanded && showShop && shopPanel && <aside className="absolute inset-x-3 top-28 z-20 max-h-[52dvh] overflow-y-auto overscroll-contain rounded-2xl bg-[#09162a] p-2 shadow-xl sm:inset-x-auto sm:end-5 sm:w-96">{shopPanel}</aside>}
    {expanded && showGuide && <aside className="absolute inset-x-3 top-28 z-20 max-h-[45dvh] overflow-y-auto rounded-2xl border border-sky-300/30 bg-[#09162a]/95 p-3 text-white shadow-xl sm:inset-x-auto sm:end-5 sm:w-80">
      <h3 className="mb-2 font-black">{language === "ar" ? "دليل البقاء والمواقع" : "Survival & site guide"}</h3>
      <div className="mb-3 flex flex-wrap gap-3 text-xs"><span className="flex items-center gap-1 text-emerald-300"><Check className="size-4"/>{language === "ar" ? "مبني / مفتوح" : "Built / unlocked"}</span><span className="flex items-center gap-1 text-sky-300"><MapPin className="size-4"/>{language === "ar" ? "متاح للبناء" : "Available site"}</span></div>
      {resources && <div className="mb-3"><ColonyDashboard state={resources} placements={world.placements} language={language} compact /></div>}
      {resources?.active.beacon && <button type="button" onClick={() => {
        const site = GALAXY_PLOTS.find(plot => plot.id === world.placements.beacon);
        if (!site) return;
        stopWalking(); setHeading(0); setPitch(-.09); setLocation({latitude: site.latitude - 9, longitude: site.longitude}); setShowGuide(false);
      }} className="mb-3 flex min-h-10 w-full items-center gap-2 rounded-xl border border-emerald-300/30 bg-emerald-400/10 px-3 text-xs font-bold"><MapPin className="size-4"/>{language === "ar" ? "العودة إلى منارة الهبوط" : "Return to landing beacon"}</button>}
      <div className="space-y-2">{GALAXY_PLOTS.map(plot => {
        const id = itemAtPlot(world.placements, plot.id);
        const travel = resources?.active.shuttle ? <button type="button" onClick={() => {
          stopWalking(); setHeading(0); setPitch(-.09); setLocation({latitude: plot.latitude - 9, longitude: plot.longitude}); setShowGuide(false);
        }} className="mt-2 rounded-lg border border-sky-300/40 bg-sky-400/10 px-2 py-1.5 text-xs font-bold">{language === "ar" ? "انتقل بالمكوك" : "Travel by shuttle"}</button> : null;
        if (!id) return <div key={plot.id} className="rounded-lg bg-white/5 p-2 text-xs text-sky-200">＋ {language === "ar" ? "موقع متاح" : "Available site"} {plot.id}<div>{travel}</div></div>;
        const item = GALAXY_ITEMS[id], info = GALAXY_SURVIVAL[id][language], Icon = item.icon;
        return <article key={plot.id} className="rounded-xl border border-emerald-400/30 bg-white/5 p-2.5"><h4 className="flex items-center gap-2 text-sm font-bold"><Icon className="size-5" style={{color: item.color}}/>{item[language]} · {plot.id}</h4><p className="mt-1 text-xs font-bold text-emerald-300">{info.role}</p><p className="mt-1 text-xs leading-relaxed text-slate-200">{info.importance}</p>{resources && <p className={`mt-1 text-xs ${resources.active[id] ? "text-emerald-300" : "text-amber-200"}`}>{resources.active[id] ? (language === "ar" ? "يعمل" : "Online") : (language === "ar" ? "يحتاج طاقة" : "Needs power")}</p>}{travel}</article>;
      })}</div>
    </aside>}
    <div className="galaxy-world-controls absolute inset-x-3 bottom-3 z-10 flex items-end justify-between gap-2 sm:inset-x-5 sm:bottom-4" style={expanded ? { bottom: "max(1rem, env(safe-area-inset-bottom))" } : undefined}>
      <div className="flex flex-col items-start gap-1.5">
        <button type="button" onClick={toggleSurface} className="galaxy-stage-button inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-extrabold sm:px-4">
          {walking ? <Orbit aria-hidden="true" className="size-4" /> : <Footprints aria-hidden="true" className="size-4" />}
          {walking ? t.orbit : t.land}
        </button>
        <p className={`${walking ? "block max-w-[10rem] sm:max-w-none" : "hidden sm:block"} rounded-md bg-[#080f26]/90 px-2 py-1 text-[11px] font-semibold text-slate-100`}>{walking ? t.walk : t.aim}</p>
      </div>
      {walking && <div role="group" aria-label={t.direction} dir="ltr" className="grid grid-cols-3 gap-1.5">
        {DIRECTIONS.map(({ icon: Icon, key, north, east, position, ...text }) =>
          <button key={key} type="button" aria-label={text[language]} onPointerDown={event => {
              if (event.button !== 0) return;
              event.preventDefault();
              stopWalking();
              event.currentTarget.setPointerCapture(event.pointerId);
              walk(north, east);
              hold.current = setInterval(() => walk(north, east), 270);
            }}
            onPointerUp={stopWalking} onPointerCancel={stopWalking} onLostPointerCapture={stopWalking}
            onClick={event => { if (event.detail === 0) walk(north, east); scene.current?.focus({ preventScroll: true }); }}
            className={`galaxy-walk-button touch-none select-none grid ${expanded ? "size-14" : "size-11"} place-items-center rounded-xl ${position}`}><Icon aria-hidden="true" className="size-5" /></button>)}
      </div>}
    </div>
  </section>;

  if (!expanded) return stage;
  return <>
    <div className={`galaxy-stage grid min-h-[23rem] place-items-center rounded-[1.65rem] border ${className ?? ""}`} aria-hidden="true">
      <PlanetPlaceholder world={world}/>
    </div>
    <dialog ref={dialog} aria-label={t.explore} onCancel={event => { event.preventDefault(); closeExplorer(); }}
      className="m-0 h-dvh w-screen max-h-none max-w-none overflow-hidden border-0 bg-[#080d20] p-0 text-white"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100dvh", maxWidth: "none", maxHeight: "none" }}>
      {stage}
    </dialog>
  </>;
}
