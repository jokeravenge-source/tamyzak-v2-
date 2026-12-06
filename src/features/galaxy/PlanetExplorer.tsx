import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Construction, Footprints, Orbit, Maximize, X, Volume2, VolumeX, Info, MapPin, ShoppingCart, Timer } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import type { AppLanguage } from "@/components/LanguageGate";
import { useProfileCharacter } from "@/hooks/useProfileCharacter";
import { GALAXY_BIOMES, GALAXY_PLOTS, GALAXY_ITEMS, GALAXY_SURVIVAL, itemAtPlot, type GalaxyItem, type GalaxyPlanet, type GalaxyPlot, type GalaxyPosition } from "./catalog";
import { ColonyDashboard } from "./ColonyDashboard";
import { GalaxyMiniMap, GalaxyPlayerHud, GalaxySurvivalHud } from "./GalaxyPlayerHud";
import type { ShopTab } from "./GalaxyShop";
import { landingAt, riverCenter, walkOnIsland } from "./islandLayout";
import { COLONY_METERS, colonyPriority, type ColonyResources } from "./survival";
import { DECOR, DECOR_SLOTS, type DecorItem, type DecorMap } from "./shop";

const PlanetScene = lazy(() => import("./PlanetScene"));
const DIRECTIONS = [
  { key: "ArrowUp", Icon: ArrowUp, north: 1, east: 0, ar: "امشِ للأمام", en: "Walk forward", position: "col-start-2 row-start-1" },
  { key: "ArrowLeft", Icon: ArrowLeft, north: 0, east: -1, ar: "امشِ لليسار", en: "Walk left", position: "col-start-1 row-start-2" },
  { key: "ArrowDown", Icon: ArrowDown, north: -1, east: 0, ar: "امشِ للخلف", en: "Walk back", position: "col-start-2 row-start-2" },
  { key: "ArrowRight", Icon: ArrowRight, north: 0, east: 1, ar: "امشِ لليمين", en: "Walk right", position: "col-start-3 row-start-2" },
] as const;
const LETTERS: Record<string, string> = { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" };

const labels = {
  ar: {
    land: "انزل للكوكب", orbit: "ارجع للمدار", explore: "استكشف سطح الكوكب", aim: "اسحب حتى تدوّر · قرّب بإصبعين",
    walk: "اسحب حتى تنظر حولك · تحرّك بالأسهم", direction: "أزرار المشي", study: "ابدأ جلسة",
    fallback: "العرض الثلاثي الأبعاد يحتاج متصفح يدعمه.", full: "ملء الشاشة", close: "خروج من ملء الشاشة",
    mute: "كتم صوت اللعبة", unmute: "تشغيل صوت اللعبة", build: "البناء", shop: "المتجر والزينة",
    guide: "دليل المستعمرة", beacon: "ارجع لمنارة الهبوط", shuttle: "انتقل بالمكوك",
    vacant: "موقع متاح", online: "يعمل", offline: "يحتاج طاقة",
  },
  en: {
    land: "Land on planet", orbit: "Back to orbit", explore: "Explore the planet surface", aim: "Drag to orbit · pinch or scroll to zoom",
    walk: "Drag to look around · move with the arrows", direction: "Walking controls", study: "Start a session",
    fallback: "The 3D view requires a compatible browser.", full: "Full screen", close: "Exit full screen",
    mute: "Mute game audio", unmute: "Unmute game audio", build: "Build", shop: "Shop and decorate",
    guide: "Colony guide", beacon: "Return to landing beacon", shuttle: "Travel by shuttle",
    vacant: "Available site", online: "Online", offline: "Needs power",
  },
};

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function PlanetPlaceholder({ world, label }: { world: Pick<GalaxyPlanet, "biome">; label?: string }) {
  const biome = GALAXY_BIOMES[world.biome];
  return <div className="galaxy-preview-fallback grid h-full place-content-center justify-items-center gap-4 px-6 text-center">
    <span className="galaxy-preview-orb" aria-hidden="true" style={{
      "--galaxy-planet-surface": biome.water, "--galaxy-atmosphere": biome.glow,
    } as CSSProperties} />
    {label && <p className="max-w-64 text-xs text-slate-200">{label}</p>}
  </div>;
}

function riverAudio(context: AudioContext) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let smooth = 0;
  for (let i = 0; i < samples.length; i++) {
    smooth = smooth * .86 + (Math.random() * 2 - 1) * .14;
    samples[i] = smooth;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 910;
  filter.Q.value = .45;
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(context.destination);
  source.start();
  return { source, gain };
}

type Panel = "build" | "guide" | "shop";
export function PlanetExplorer({ world, account, language, caption, selectedPlot = null, previewItem, onPlot, className, resources, decor, selectedDecorSlot, previewDecor, onDecorSlot, shopPanel, buildPanel, unlockedBuildings = [], onBuildItem, onStudy }: {
  world: GalaxyPlanet;
  account: string;
  language: AppLanguage;
  caption: string;
  selectedPlot?: GalaxyPlot | null;
  previewItem?: GalaxyItem;
  onPlot?: (plot: GalaxyPlot) => void;
  className?: string;
  resources?: ColonyResources;
  decor?: DecorMap;
  selectedDecorSlot?: number | null;
  previewDecor?: DecorItem | null;
  onDecorSlot?: (slot: number) => void;
  shopPanel?: (onViewPreview: () => void, tab: ShopTab) => ReactNode;
  buildPanel?: ReactNode;
  unlockedBuildings?: readonly GalaxyItem[];
  onBuildItem?: (item: GalaxyItem) => void;
  onStudy?: () => void;
}) {
  const ar = language === "ar";
  const t = labels[language], biome = GALAXY_BIOMES[world.biome];
  const scene = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const launch = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const returnToDecor = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [shopTab, setShopTab] = useState<ShopTab>("decor");
  const [inspecting, setInspecting] = useState(false);
  const [location, setLocation] = useState<GalaxyPosition | null>(null);
  const [heading, setHeading] = useState(0);
  const [pitch, setPitch] = useState(0);
  const walking = location !== null;
  const reduceMotion = useReducedMotion() ?? false;
  const lastHeading = useRef(0);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const wasExpanded = useRef(false);
  const audio = useRef<AudioContext | null>(null);
  const water = useRef<ReturnType<typeof riverAudio> | null>(null);
  const hold = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastStep = useRef(-Infinity);
  const lastSound = useRef(-Infinity);
  const previousLocation = useRef<GalaxyPosition | null>(null);
  const profile = useProfileCharacter(account);
  const priority = resources && colonyPriority(resources, world.placements, unlockedBuildings);
  const canBuildPriority = priority?.action === "build" && unlockedBuildings.includes(priority.item);
  const priorityVerb = priority?.action === "upgrade" ? ar ? "طوّر" : "Upgrade"
    : canBuildPriority ? ar ? "ابنِ" : "Build" : ar ? "افتح" : "Unlock";
  const priorityLabel = priority ? priorityVerb + " " + GALAXY_ITEMS[priority.item][language] : "";
  const obstacles = useMemo(() => [
    ...GALAXY_PLOTS.filter(site => itemAtPlot(world.placements, site.id)),
    ...DECOR_SLOTS.flatMap(site => {
      const item = decor?.[site.id]?.item;
      const radius = item ? DECOR[item].radius : 0;
      return radius ? [{ ...site, radius }] : [];
    }),
  ], [world.placements, decor]);

  const stopWalking = useCallback(() => {
    if (hold.current !== null) clearInterval(hold.current);
    hold.current = null;
  }, []);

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
    const stop = () => { stopWalking(); drag.current = null; };
    const onVisibility = () => {
      stop();
      const context = audio.current;
      if (context && context.state !== "closed") void (document.hidden ? context.suspend() : context.resume()).catch(() => {});
    };
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", onVisibility);
      water.current?.source.stop();
      water.current = null;
      if (audio.current) void audio.current.close().catch(() => {});
      audio.current = null;
    };
  }, [stopWalking]);

  const wakeAudio = () => {
    try {
      audio.current ??= new AudioContext();
      if (audio.current.state === "suspended") void audio.current.resume().catch(() => {});
    } catch { /* Audio is optional on browsers without Web Audio. */ }
  };

  useEffect(() => {
    const context = audio.current;
    if (!location || muted || !context || context.state === "closed") {
      water.current?.source.stop();
      water.current = null;
      return;
    }
    water.current ??= riverAudio(context);
    const proximity = location.z < -14 ? 0 : Math.max(0, 1 - Math.abs(riverCenter(location.z) - location.x) / 6);
    water.current.gain.gain.setTargetAtTime(.14 * proximity * proximity, context.currentTime, .16);
  }, [location, muted]);

  const footstep = useCallback(() => {
    if (muted || !audio.current || performance.now() - lastSound.current < 230) return;
    lastSound.current = performance.now();
    const context = audio.current, now = context.currentTime;
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * .12), context.sampleRate);
    const wave = buffer.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = (Math.random() * 2 - 1) * Math.exp(-i / wave.length * 5);
    const noise = context.createBufferSource();
    noise.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 380 + Math.random() * 180;
    const gain = context.createGain();
    gain.gain.setValueAtTime(.19, now);
    gain.gain.exponentialRampToValueAtTime(.001, now + .12);
    noise.connect(filter).connect(gain).connect(context.destination);
    noise.start();
  }, [muted]);

  useEffect(() => {
    const previous = previousLocation.current;
    previousLocation.current = location;
    if (location && previous && previous !== location && Math.hypot(previous.x - location.x, previous.z - location.z) < .9) footstep();
  }, [location, footstep]);

  useEffect(() => {
    if (walking && !panel) scene.current?.focus({ preventScroll: true });
  }, [walking, panel, expanded]);

  useEffect(() => {
    if (panel) panelRef.current?.focus({ preventScroll: true });
    else if (inspecting) returnToDecor.current?.focus({ preventScroll: true });
  }, [panel, inspecting]);

  const walk = (north: number, east: number) => {
    const now = performance.now();
    if (!walking || panel || now - lastStep.current < 115) return;
    lastStep.current = now;
    if (!muted) wakeAudio();
    const heading = lastHeading.current;
    const dx = Math.sin(heading) * north + Math.cos(heading) * east;
    const dz = -Math.cos(heading) * north + Math.sin(heading) * east;
    setLocation(current => current && walkOnIsland(current, { x: current.x + dx * .68, z: current.z + dz * .68 }, obstacles, world.seed));
  };

  const moveWithKeys = (event: KeyboardEvent) => {
    const key = LETTERS[event.key.toLowerCase()] ?? event.key;
    const direction = DIRECTIONS.find(item => item.key === key);
    if (!walking || !direction || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    walk(direction.north, direction.east);
  };

  const land = (plot?: GalaxyPlot) => {
    if (!muted) wakeAudio();
    stopWalking();
    drag.current = null;
    lastHeading.current = 0;
    setHeading(0);
    setPitch(0);
    setPanel(null);
    setInspecting(false);
    setExpanded(true);
    setLocation(landingAt(plot));
  };
  const toggleSurface = () => {
    if (!walking) { land(selectedPlot ?? world.placements.beacon); return; }
    stopWalking();
    drag.current = null;
    setPanel(null);
    setLocation(null);
  };
  const closeExplorer = () => {
    stopWalking();
    drag.current = null;
    setPanel(null);
    setLocation(null);
    setInspecting(false);
    setExpanded(false);
  };
  const openShop = (tab: ShopTab) => {
    stopWalking();
    drag.current = null;
    setLocation(null);
    setExpanded(true);
    setInspecting(false);
    setShopTab(tab);
    setPanel("shop");
  };
  const togglePanel = (name: Panel) => {
    stopWalking();
    setInspecting(false);
    if (name === "shop" && panel !== "shop") {
      openShop("decor");
      return;
    }
    setPanel(current => current === name ? null : name);
  };
  const actOnPriority = () => {
    if (!priority) return;
    if (canBuildPriority && onBuildItem) {
      stopWalking();
      drag.current = null;
      setLocation(null);
      onBuildItem(priority.item);
      setPanel("build");
    } else if (shopPanel) {
      openShop("build");
    }
  };
  const choosePlot = onPlot && !walking && panel !== "shop" ? (id: GalaxyPlot) => {
    onPlot(id);
    if (!itemAtPlot(world.placements, id)) setPanel("build");
  } : undefined;
  const chooseDecor = onDecorSlot && !walking && panel === "shop" ? onDecorSlot : undefined;
  const highlightedDecor = !walking && (panel === "shop" || (!panel && previewDecor)) ? selectedDecorSlot ?? null : null;
  const closeUp = inspecting && highlightedDecor !== null && !!previewDecor && !decor?.[highlightedDecor];

  const fallback = <PlanetPlaceholder world={world} label={t.fallback} />;
  const mapLocation = location ?? landingAt(world.placements.beacon);
  const stage = <section dir={ar ? "rtl" : "ltr"} className={"galaxy-stage galaxy-game " + (expanded ? "galaxy-game-full" : "rounded-[1.65rem] border " + (className ?? ""))}
    style={{ "--galaxy-atmosphere": biome.glow } as CSSProperties} aria-label={caption}>
    <div ref={scene} tabIndex={walking ? 0 : undefined} role={walking ? "group" : undefined} aria-label={walking ? t.explore : undefined}
      onKeyDown={moveWithKeys}
      onPointerDown={event => {
        if (!walking || panel || !event.isPrimary || event.button !== 0) return;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const previous = drag.current;
        if (!walking || !previous || previous.id !== event.pointerId) return;
        const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        lastHeading.current = (lastHeading.current - dx * .006) % (Math.PI * 2);
        setHeading(lastHeading.current);
        setPitch(value => Math.max(-.75, Math.min(.8, value + dy * .005)));
      }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onLostPointerCapture={() => { drag.current = null; }} className="galaxy-viewport focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-sky-300">
      <SceneBoundary fallback={fallback}>
        <Suspense fallback={<PlanetPlaceholder world={world} />}>
          <PlanetScene world={world} language={language} resources={resources} decor={decor} selectedDecorSlot={highlightedDecor} previewDecor={previewDecor}
            decorCloseUp={closeUp} onDecorSlot={chooseDecor} location={location} avatar={profile.data ?? null} heading={heading} pitch={pitch}
            reduceMotion={reduceMotion} animate={expanded && !reduceMotion} previewItem={previewItem}
            selectedPlot={highlightedDecor === null ? selectedPlot : null} onPlot={choosePlot} fallback={fallback} />
        </Suspense>
      </SceneBoundary>
    </div>
    <header className="galaxy-game-header">
      <GalaxyPlayerHud account={account} profile={profile.data ?? null} title={onStudy ? biome[language] : caption} language={language} walking={walking} />
      <div className="galaxy-game-tools">
        {!walking && buildPanel && <button type="button" className="galaxy-tool" aria-label={t.build} title={t.build} aria-expanded={panel === "build"} onClick={() => togglePanel("build")}>
          <Construction aria-hidden="true" className="size-5" />
        </button>}
        {!walking && shopPanel && <button type="button" className="galaxy-tool" aria-label={t.shop} title={t.shop} aria-expanded={panel === "shop"} onClick={() => togglePanel("shop")}>
          <ShoppingCart aria-hidden="true" className="size-5" />
        </button>}
        <button type="button" className="galaxy-tool" aria-label={t.guide} title={t.guide} aria-expanded={panel === "guide"} onClick={() => togglePanel("guide")}>
          <Info aria-hidden="true" className="size-5" />
        </button>
        {walking && <button type="button" className="galaxy-tool" aria-label={muted ? t.unmute : t.mute} aria-pressed={muted}
          onClick={() => { stopWalking(); if (muted) wakeAudio(); setMuted(!muted); }}>
          {muted ? <VolumeX aria-hidden="true" className="size-5" /> : <Volume2 aria-hidden="true" className="size-5" />}
        </button>}
        <button ref={expanded ? undefined : launch} type="button" className="galaxy-tool" aria-label={expanded ? t.close : t.full} title={expanded ? t.close : t.full}
          onClick={expanded ? closeExplorer : () => { setPanel(null); setExpanded(true); }}>
          {expanded ? <X aria-hidden="true" className="size-5" /> : <Maximize aria-hidden="true" className="size-5" />}
        </button>
      </div>
    </header>

    {walking && resources && !panel && <GalaxySurvivalHud resources={resources} language={language}
      priority={priority ? { need: priority.need, label: priorityLabel } : null} onGuide={() => togglePanel("guide")} />}
    {closeUp && <button ref={returnToDecor} type="button" className="galaxy-decor-return galaxy-stage-button" onClick={() => openShop("decor")}>
      <ShoppingCart aria-hidden="true" className="size-4" />{ar ? "ارجع للتزيين" : "Back to decorating"}
    </button>}
    <GalaxyMiniMap world={world} language={language} resources={resources} decor={decor} location={mapLocation} heading={walking ? heading : -.5}
      selectedPlot={highlightedDecor === null ? selectedPlot : null} selectedDecorSlot={highlightedDecor} previewDecor={previewDecor} />
    {panel && <aside ref={panelRef} tabIndex={-1} className="galaxy-game-panel" data-panel={panel} aria-label={t[panel]}>
      {panel === "build" && buildPanel}
      {panel === "shop" && shopPanel?.(() => {
        setPanel(null);
        setInspecting(true);
      }, shopTab)}
      {panel === "guide" && <>
        <h3 className="mb-2 text-sm font-black">{t.guide}</h3>
        {priority && <div className="galaxy-guide-priority">
          <p className="text-xs font-bold text-amber-200">{ar ? "الأولوية" : "Priority"} · {COLONY_METERS.find(meter => meter.id === priority.need)?.[language]}</p>
          <p className="mt-1 text-sm font-black">{GALAXY_ITEMS[priority.item][language]}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-200">{GALAXY_SURVIVAL[priority.item][language].importance}</p>
          {(shopPanel || (canBuildPriority && onBuildItem)) && <button type="button" onClick={actOnPriority}
            className="mt-2 min-h-11 rounded-lg bg-amber-200 px-3 text-xs font-black text-slate-950 hover:bg-amber-100">
            {priorityLabel}
          </button>}
        </div>}
        {resources && <div className="mb-3"><ColonyDashboard state={resources} placements={world.placements} language={language} compact /></div>}
        {resources?.active.beacon && <button type="button" onClick={() => land(world.placements.beacon)}
          className="mb-3 flex min-h-11 w-full items-center gap-2 rounded-xl border border-emerald-300/30 bg-emerald-400/10 px-3 text-xs font-bold">
          <MapPin aria-hidden="true" className="size-4" />{t.beacon}
        </button>}
        <div className="grid gap-2">{GALAXY_PLOTS.map(plot => {
          const id = itemAtPlot(world.placements, plot.id);
          const item = id ? GALAXY_ITEMS[id] : null;
          const Icon = item?.icon ?? MapPin;
          return <article key={plot.id} className="rounded-xl border border-white/10 bg-white/5 p-2.5">
            <h4 className="flex items-center gap-2 text-sm font-bold"><Icon aria-hidden="true" className="size-4" style={{ color: item?.color }} />
              {item?.[language] ?? t.vacant} <bdi>{plot.id}</bdi></h4>
            {id && <p className="mt-1 text-xs leading-relaxed text-slate-200">{GALAXY_SURVIVAL[id][language].importance}</p>}
            {id && resources && <p className={"mt-1 text-xs " + (resources.active[id] ? "text-emerald-300" : "text-amber-200")}>{resources.active[id] ? t.online : t.offline}</p>}
            {resources?.active.shuttle && <button type="button" onClick={() => land(plot.id)}
              className="mt-2 min-h-11 rounded-lg border border-sky-300/40 bg-sky-400/10 px-2 text-xs font-bold">{t.shuttle}</button>}
          </article>;
        })}</div>
      </>}
    </aside>}
    <div className="galaxy-world-controls">
      {onStudy && <button type="button" className="galaxy-study-button" onClick={onStudy}>
        <Timer aria-hidden="true" className="size-4" />{t.study}
      </button>}
      <button type="button" onClick={toggleSurface} className="galaxy-stage-button galaxy-land-button">
        {walking ? <Orbit aria-hidden="true" className="size-4" /> : <Footprints aria-hidden="true" className="size-4" />}
        {walking ? t.orbit : t.land}
      </button>
    </div>
    {!panel && <p className="galaxy-view-hint">{walking ? t.walk : t.aim}</p>}
    {walking && !panel && <div role="group" aria-label={t.direction} dir="ltr" className="galaxy-dpad">
      {DIRECTIONS.map(({ Icon, key, north, east, position, ...text }) => <button key={key} type="button" aria-label={text[language]}
        onPointerDown={event => {
          if (event.button !== 0) return;
          event.preventDefault();
          stopWalking();
          event.currentTarget.setPointerCapture(event.pointerId);
          walk(north, east);
          hold.current = setInterval(() => walk(north, east), 128);
        }}
        onPointerUp={stopWalking} onPointerCancel={stopWalking} onLostPointerCapture={stopWalking}
        onClick={event => { if (event.detail === 0) walk(north, east); scene.current?.focus({ preventScroll: true }); }}
        className={"galaxy-walk-button " + position}><Icon aria-hidden="true" className="size-5" /></button>)}
    </div>}
  </section>;

  if (!expanded) return stage;
  return <>
    <div className={"galaxy-stage galaxy-game grid place-items-center rounded-[1.65rem] border " + (className ?? "")} aria-hidden="true">
      <PlanetPlaceholder world={world} />
    </div>
    <dialog ref={dialog} aria-label={t.explore} onCancel={event => { event.preventDefault(); closeExplorer(); }} className="galaxy-game-dialog">
      {stage}
    </dialog>
  </>;
}
