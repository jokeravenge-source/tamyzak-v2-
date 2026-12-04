import { Component, lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Footprints, Orbit } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import type { AppLanguage } from "@/components/LanguageGate";
import { colonyStage, GALAXY_BIOMES, GALAXY_PLOTS, type GalaxyCoordinate, type GalaxyPlanet, type GalaxyPlot } from "./catalog";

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
    fallback: "العرض الثلاثي الأبعاد يحتاج متصفح يدعمه.", direction: "أزرار المشي",
  },
  en: {
    land: "Enter POV", orbit: "Return to orbit", surface: "First-person view · POV", explore: "Explore the planet surface",
    aim: "Drag to orbit · Pinch or scroll to zoom", walk: "Drag to look around · arrows to walk",
    fallback: "The 3D view requires a compatible browser.", direction: "Walking controls",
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

export function PlanetExplorer({ world, language, caption, summary, selectedPlot = null, onPlot, className }: {
  world: GalaxyPlanet;
  account: string;
  language: AppLanguage;
  caption: string;
  summary?: ReactNode;
  selectedPlot?: GalaxyPlot | null;
  onPlot?: (plot: GalaxyPlot) => void;
  className?: string;
}) {
  const t = labels[language];
  const biome = GALAXY_BIOMES[world.biome];
  const scene = useRef<HTMLDivElement>(null);
  const [location, setLocation] = useState<GalaxyCoordinate | null>(null);
  const walking = location !== null;
  const reduceMotion = useReducedMotion() ?? false;
  const [heading, setHeading] = useState(0);
  const [pitch, setPitch] = useState(-.09);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    if (walking) scene.current?.focus({ preventScroll: true });
  }, [walking]);

  const walk = (north: number, east: number) => setLocation(current => {
    if (!current) return current;
    const radians = Math.PI / 180;
    const bearing = heading + Math.atan2(east, north);
    const step = 4 * radians;
    const lat = current.latitude * radians, lon = current.longitude * radians;
    const nextLat = Math.asin(Math.sin(lat) * Math.cos(step) + Math.cos(lat) * Math.sin(step) * Math.cos(bearing));
    const nextLon = lon + Math.atan2(Math.sin(bearing) * Math.sin(step) * Math.cos(lat), Math.cos(step) - Math.sin(lat) * Math.sin(nextLat));
    return {
      latitude: Math.max(-65, Math.min(65, nextLat / radians)),
      longitude: ((nextLon / radians + 540) % 360) - 180,
    };
  });
  const moveWithKeys = (event: KeyboardEvent) => {
    const key = LETTERS[event.key.toLowerCase()] ?? event.key;
    const direction = DIRECTIONS.find(item => item.key === key);
    if (!walking || !direction || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    walk(direction.north, direction.east);
  };
  const toggleSurface = () => {
    drag.current = null;
    if (walking) { setLocation(null); return; }
    setHeading(0);
    setPitch(-.09);
    const landing = GALAXY_PLOTS.find(plot => plot.id === world.placements.beacon);
    setLocation(landing ? { latitude: landing.latitude - 9, longitude: landing.longitude } : { latitude: 12, longitude: 0 });
  };

  const fallback = <PlanetPlaceholder world={world} label={t.fallback} />;
  return <section className={`galaxy-stage relative isolate min-w-0 overflow-hidden rounded-[1.65rem] border ${className ?? ""}`}
    style={{ "--galaxy-atmosphere": biome.glow } as CSSProperties} aria-label={biome[language]}>
    <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-4 sm:p-5">
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-slate-200">{walking ? t.surface : caption}</p>
        <h2 className="mt-0.5 text-xl font-black leading-snug text-white sm:text-2xl">{biome[language]}</h2>
        <p className="mt-1 text-[11px] font-semibold text-slate-200">{colonyStage(Object.keys(world.placements).length)[language]}</p>
      </div>
      {summary}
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
      className="galaxy-viewport h-[23rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-sky-300 sm:h-[28rem] lg:h-[32rem]">
      <SceneBoundary fallback={fallback}>
        <Suspense fallback={<PlanetPlaceholder world={world} />}>
          <PlanetScene world={world} location={location} avatar={null} reduceMotion={reduceMotion} heading={heading} pitch={pitch}
            selectedPlot={selectedPlot} onPlot={walking ? undefined : onPlot} fallback={fallback} />
        </Suspense>
      </SceneBoundary>
    </div>

    <div className="galaxy-world-controls absolute inset-x-3 bottom-3 z-10 flex items-end justify-between gap-2 sm:inset-x-5 sm:bottom-4">
      <div className="flex flex-col items-start gap-1.5">
        <button type="button" onClick={toggleSurface} className="galaxy-stage-button inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-extrabold sm:px-4">
          {walking ? <Orbit aria-hidden="true" className="size-4" /> : <Footprints aria-hidden="true" className="size-4" />}
          {walking ? t.orbit : t.land}
        </button>
        <p className={`${walking ? "block max-w-[10rem] sm:max-w-none" : "hidden sm:block"} rounded-md bg-[#080f26]/90 px-2 py-1 text-[11px] font-semibold text-slate-100`}>{walking ? t.walk : t.aim}</p>
      </div>
      {walking && <div role="group" aria-label={t.direction} dir="ltr" className="grid grid-cols-3 gap-1.5">
        {DIRECTIONS.map(({ icon: Icon, key, north, east, position, ...text }) =>
          <button key={key} type="button" aria-label={text[language]} onClick={() => { walk(north, east); scene.current?.focus({ preventScroll: true }); }}
            className={`galaxy-walk-button grid size-11 place-items-center rounded-xl ${position}`}><Icon aria-hidden="true" className="size-5" /></button>)}
      </div>}
    </div>
  </section>;
}
