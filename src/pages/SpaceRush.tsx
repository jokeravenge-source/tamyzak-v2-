import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useGameSfx } from "@/hooks/useGameSfx";
import { Volume2, VolumeX, ArrowLeft, ArrowRight, Crosshair, Gauge, Pause, Play, Rocket, Shield, Zap } from "lucide-react";
import type { AppLanguage } from "@/components/LanguageGate";
import type { RaceQuestion } from "@/lib/raceQuestionBank";

type Phase = "ready" | "flight" | "question" | "feedback" | "paused" | "result" | "error";
const BOOST_COST = 15;
const BOOST_DURATION = 6;
const ANSWER_ENERGY = 2;
const START_SPEED_KMH = 65;
const ACCELERATION_KMH_PER_SECOND = 0.5;
const BOOST_SPEED_KMH = 20;
const speedKmh = (elapsed: number, boost: number) => START_SPEED_KMH + elapsed * ACCELERATION_KMH_PER_SECOND + (boost > 0 ? BOOST_SPEED_KMH : 0);
type Run = { lane: number; lives: number; score: number; energy: number; totalEnergy: number; elapsed: number; untilQuestion: number; boost: number; correct: number; answered: number;  invulnerable: number; fire: boolean };
const fresh = (): Run => ({ lane: 1, lives: 3, score: 0, energy: 0, totalEnergy: 0, elapsed: 0, untilQuestion: 10, boost: 0, correct: 0, answered: 0, invulnerable: 0, fire: false });
const laneX = (lane: number) => (lane - 1) * 3.2;
const shuffle = <T,>(items: T[]) => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy;
};
type Target = { mesh: THREE.Mesh; lane: number; coin: boolean };
type Shot = { mesh: THREE.Mesh; lane: number };
const panel = "rounded-3xl border border-cyan-300/25 bg-[#07142e]/95 p-5 shadow-[0_20px_80px_#0008,inset_0_1px_0_#ffffff15] backdrop-blur";
const action = "rounded-2xl border border-sky-300/30 bg-sky-500/15 px-4 py-3 font-bold text-sky-100 shadow-[inset_0_1px_0_#ffffff20] transition-colors hover:bg-sky-500/30 focus-visible:ring-2 focus-visible:ring-sky-300";

export default function SpaceRush({ language, questions, onBack }: { language: AppLanguage; questions: RaceQuestion[]; onBack: () => void }) {
  const { enabled, toggle, play, stop, prime } = useGameSfx("space");
  const ar = language === "ar";
  const t = (a: string, e: string) => ar ? a : e;
  const host = useRef<HTMLDivElement>(null);
  const run = useRef<Run>(fresh());
  const phaseRef = useRef<Phase>("ready");
  const [phase, setPhase] = useState<Phase>("ready");
  const [hud, setHud] = useState<Run>(fresh());
  const [round, setRound] = useState<RaceQuestion[]>([]);
  const [generation, setGeneration] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const transition = (next: Phase) => {
    if (next === "paused" || next === "error") stop();
    if (next === "flight" && phaseRef.current === "paused") prime();
    if (next === "question") play("question");
    if (next === "result") play(run.current.lives > 0 ? "win" : "lose");
    phaseRef.current = next;
    setPhase(next);
  };
  const begin = () => {
    if (!questions.length) return;
    play("launch");
    run.current = fresh(); setHud({ ...run.current });
    setRound(shuffle(questions).slice(0, 12)); setSelected(null);
    setGeneration(n => n + 1); transition("flight");
  };
  const move = (delta: number) => {
    if (phaseRef.current === "flight") run.current.lane = Math.min(2, Math.max(0, run.current.lane + delta));
  };
  const shoot = () => { if (phaseRef.current === "flight") run.current.fire = true; };
  const activateBoost = () => {
    const r = run.current;
    if (phaseRef.current !== "flight" || r.energy < BOOST_COST || r.boost > 0) return;
    r.energy -= BOOST_COST;
    r.boost = BOOST_DURATION;
    play("boost");
    setHud({ ...r });
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (phaseRef.current !== "flight" || !["ArrowLeft", "ArrowRight", " ", "b", "B"].includes(e.key)) return;
      if (e.key === " " && e.target instanceof Element && e.target.closest("[data-game-sound]")) return;
      e.preventDefault();
      if (e.key === "ArrowLeft") move(-1);
      if (e.key === "ArrowRight") move(1);
      if (e.key === " ") shoot();
      if (e.key.toLowerCase() === "b" && !e.repeat) activateBoost();
    };
    const hidden = () => { if (document.hidden && phaseRef.current === "flight") transition("paused"); };
    window.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", hidden);
    return () => { window.removeEventListener("keydown", key); document.removeEventListener("visibilitychange", hidden); };
  }, []);

  useEffect(() => {
    if (!generation || !host.current) return;
    const mount = host.current;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" }); }
    catch { transition("error"); return; }
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#030619");
    scene.fog = new THREE.FogExp2("#090d2c", .011);
    const camera = new THREE.PerspectiveCamera(60, 1, .1, 200);
    camera.position.set(0, 6.7, 12); camera.lookAt(0, 1, -16);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%;";
    const resize = () => { const w = Math.max(1, mount.clientWidth), h = Math.max(1, mount.clientHeight); renderer.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix(); };
    resize(); const observer = new ResizeObserver(resize); observer.observe(mount);
    scene.add(new THREE.HemisphereLight("#c8e8ff", "#25133a", 2.3));
    const key = new THREE.DirectionalLight("#8ce7ff", 2.7); key.position.set(4, 8, 5); scene.add(key);
    const rim = new THREE.DirectionalLight("#b077ff", 2); rim.position.set(-5, 2, -10); scene.add(rim);
    const mat = (color: string, metalness = .3, roughness = .35) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
    const glow = (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const hull = mat("#5c9cff", .75, .25), silver = mat("#bfdcff", .7, .23), dark = mat("#173965", .6, .3);
    const cyan = glow("#6bffff"), purple = glow("#a48dff"), orange = glow("#ffd16e");
    const meshes = (geo: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, material); m.position.set(x,y,z); parent.add(m); return m;
    };
    const ship = new THREE.Group(); ship.position.set(0,.85,3); scene.add(ship);
    // Retarget from the visible pose when the player switches lanes rapidly.
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const maneuver = { lane: 1, fromX: 0, toX: 0, fromRoll: 0, toRoll: 0, direction: 0, time: 1 };
    const smooth = (p: number) => p*p*(3-2*p);
    // Sculpted, low-poly spacecraft. All visual details stay inside the
    // original lane footprint; the ship group remains the gameplay pivot.
    const ceramic = mat("#e0efff", .48, .27);
    const graphite = mat("#101e36", .62, .34);
    const titanium = mat("#7795b9", .72, .29);
    const canopy = new THREE.MeshStandardMaterial({
      color: "#102d4a", metalness: .58, roughness: .16,
      emissive: "#087fa9", emissiveIntensity: .36,
    });
    const engineLight = new THREE.MeshStandardMaterial({
      color: "#c6ffff", emissive: "#45dfff", emissiveIntensity: 2.2,
      metalness: .1, roughness: .25, toneMapped: false,
    });
    const plasmaCore = glow("#dcffff");
    const plasmaHalo = new THREE.MeshBasicMaterial({
      color: "#30adff", transparent: true, opacity: .30,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const shockMaterial = new THREE.MeshBasicMaterial({
      color: "#71e9ff", transparent: true, opacity: .46,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });

    // Beveled armor silhouettes in the horizontal X/Z plane.
    const armor = (points: [number, number][], depth: number, bevel: number,
      material: THREE.Material, x: number, y: number, z: number) => {
      const shape = new THREE.Shape();
      points.forEach(([px, pz], i) => i === 0 ? shape.moveTo(px, pz) : shape.lineTo(px, pz));
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel,
        bevelSegments: 1, curveSegments: 1, steps: 1,
      });
      geometry.rotateX(Math.PI / 2);
      geometry.translate(0, depth / 2, 0);
      return meshes(geometry, material, ship, x, y, z);
    };
    armor([[0,-1.65],[.27,-1.1],[.49,-.28],[.48,.64],[.29,1.28],
      [-.29,1.28],[-.48,.64],[-.49,-.28],[-.27,-1.1]], .29,.07,hull,0,0,0);
    armor([[0,-1.55],[.19,-.96],[.24,-.42],[-.24,-.42],[-.19,-.96]],
      .075,.035,ceramic,0,.19,0);
    armor([[0,-.35],[.40,.2],[.37,.87],[.21,1.12],[-.21,1.12],[-.37,.87],[-.40,.2]],
      .11,.045,silver,0,-.15,0);

    // A raised metallic cockpit frame with a dark glass canopy.
    const cockpitFrame = meshes(new THREE.SphereGeometry(.43,20,12), titanium,ship,0,.23,-.27);
    cockpitFrame.scale.set(.91,.53,1.66);
    const cockpit = meshes(new THREE.SphereGeometry(.39,20,12),canopy,ship,0,.29,-.28);
    cockpit.scale.set(.85,.56,1.57);
    const cockpitHighlight = meshes(new THREE.SphereGeometry(.11,12,8),cyan,ship,-.15,.43,-.48);
    cockpitHighlight.scale.set(.16,.14,2.8);
    meshes(new THREE.BoxGeometry(.055,.035,.45),cyan,ship,0,.25,-1.06);
    const dorsal = meshes(new THREE.BoxGeometry(.10,.31,.57),hull,ship,0,.30,.82);
    dorsal.rotation.x = -.32;

    type ThrusterTrail = { mesh: THREE.Mesh; length: number; nozzleZ: number; phase: number };
    const exhausts: ThrusterTrail[] = [];
    for (const side of [-1,1]) {
      // Swept wings with a second armor layer instead of rectangular blocks.
      const wingPoints: [number,number][] = [[.30,-.52],[.69,-.10],[1.34,.66],[1.31,1.04],[.66,.79],[.30,.55]];
      armor(wingPoints.map(([x,z]) => [side*x,z] as [number,number]),.13,.045,silver,0,-.04,0);
      const panelPoints: [number,number][] = [[.43,-.18],[.73,.08],[1.19,.70],[.77,.59]];
      armor(panelPoints.map(([x,z]) => [side*x,z] as [number,number]),.07,.025,hull,0,.075,0);
      const fin = meshes(new THREE.BoxGeometry(.10,.40,.58),ceramic,ship,side*1.12,.21,.71);
      fin.rotation.set(-.25,0,-side*.42);
      const strip = meshes(new THREE.BoxGeometry(.052,.032,.64),cyan,ship,side*.96,.14,.48);
      strip.rotation.y = side*.58;
      meshes(new THREE.BoxGeometry(.055,.035,.45),purple,ship,side*.39,.23,.67);

      const x = side*.77, y = .02, nozzleZ = 1.38;
      const nacelle = meshes(new THREE.CylinderGeometry(.26,.20,1.18,16),hull,ship,x,y,.67);
      nacelle.rotation.x = Math.PI/2;
      const collar = meshes(new THREE.CylinderGeometry(.29,.27,.26,16),titanium,ship,x,y,1.18);
      collar.rotation.x = Math.PI/2;
      const nozzle = meshes(new THREE.CylinderGeometry(.218,.218,.14,16),graphite,ship,x,y,1.30);
      nozzle.rotation.x = Math.PI/2;
      meshes(new THREE.TorusGeometry(.216,.036,8,20),ceramic,ship,x,y,nozzleZ-.02);
      meshes(new THREE.TorusGeometry(.145,.026,8,20),engineLight,ship,x,y,nozzleZ+.005);
      const core = meshes(new THREE.SphereGeometry(.13,12,8),engineLight,ship,x,y,nozzleZ);
      core.scale.z = .42;
      for (const [radius,length,material] of [[.13,1.05,plasmaCore],[.235,1.65,plasmaHalo]] as const) {
        const flame = meshes(new THREE.ConeGeometry(radius,length,12),material,ship,x,y,nozzleZ+length/2);
        flame.rotation.x = Math.PI/2;
        exhausts.push({ mesh: flame, length, nozzleZ, phase: side === 1 ? 1.6 : 0 });
      }
    }
    const ring = meshes(new THREE.TorusGeometry(1.43,.035,8,48),shockMaterial,ship,0,0,.32);
    ring.visible = false;
    const boostRing = meshes(new THREE.TorusGeometry(1.18,.025,8,40),shockMaterial,ship,0,0,1.56);
    boostRing.visible = false;
    const planet = meshes(new THREE.SphereGeometry(10,36,24),mat("#473d91",.12,.86),scene,-26,13,-93);
    const atmosphere = new THREE.MeshBasicMaterial({color:"#8a9bff",transparent:true,opacity:.13,side:THREE.BackSide,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    meshes(new THREE.SphereGeometry(10.55,36,24),atmosphere,scene,-26,13,-93);
    meshes(new THREE.SphereGeometry(5,24,18),mat("#456b9e",.1,.8),scene,29,17,-115);
    // Procedural, self-contained nebula: one small texture reused by three sprites.
    const nebulaCanvas = document.createElement("canvas"); nebulaCanvas.width = nebulaCanvas.height = 128;
    const ctx = nebulaCanvas.getContext("2d");
    let nebulaTexture: THREE.CanvasTexture | undefined;
    if(ctx){
      const g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,"rgba(255,255,255,.85)");g.addColorStop(.28,"rgba(255,255,255,.32)");g.addColorStop(1,"rgba(255,255,255,0)");ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
      nebulaTexture=new THREE.CanvasTexture(nebulaCanvas);
      for(const [x,y,z,w,h,color] of [[-28,23,-135,95,44,"#784fff"],[34,9,-145,105,47,"#1786d7"],[0,39,-150,75,50,"#af3caa"]] as const){
        const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:nebulaTexture,color,opacity:.48,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,toneMapped:false}));sprite.position.set(x,y,z);sprite.scale.set(w,h,1);scene.add(sprite);
      }
    }
    const planetRing = meshes(new THREE.TorusGeometry(14,.32,8,70),mat("#8067c8"),scene,-26,13,-93); planetRing.rotation.set(1.15,.25,.25);
    const track = meshes(new THREE.PlaneGeometry(12,140),mat("#111d47",.2,.9),scene,0,-.05,-60); track.rotation.x=-Math.PI/2;
    const railGeo = new THREE.BoxGeometry(.045,.035,135);
    [-5,-1.6,1.6,5].forEach(x => meshes(railGeo,glow(x===-5||x===5?"#64d4ff":"#343a84"),scene,x,.015,-59));
    const stripes: THREE.Mesh[] = [];
    const stripeGeo = new THREE.BoxGeometry(.16,.035,1.6);
    const gridGeo = new THREE.BoxGeometry(10,.018,.035);
    const gridMat = glow("#233d79");
    const gridLines: THREE.Mesh[] = [];
    for(let i=0;i<30;i++)gridLines.push(meshes(gridGeo,gridMat,scene,0,.005,7-i*4));
    for(let i=0;i<30;i++) for(const x of [-5,5]) stripes.push(meshes(stripeGeo,purple,scene,x,.035,7-i*4));
    const starGeo = new THREE.BufferGeometry();
    const stars = new Float32Array(420*3);
    for(let i=0;i<stars.length;i+=3) {stars[i]=(Math.random()-.5)*145;stars[i+1]=2+Math.random()*60;stars[i+2]=-130+Math.random()*145;}
    starGeo.setAttribute("position",new THREE.BufferAttribute(stars,3));
    const starField = new THREE.Points(starGeo,new THREE.PointsMaterial({ color:"#c8dcff",size:.19,transparent:true,opacity:.85,toneMapped:false })); scene.add(starField);
    const streakGeo = new THREE.BufferGeometry();
    const streaks = new Float32Array(36*6);
    for(let i=0;i<streaks.length;i+=6){const x=(Math.random()-.5)*24,y=1+Math.random()*12,z=-90+Math.random()*100;streaks.set([x,y,z,x,y,z-2],i);}
    streakGeo.setAttribute("position",new THREE.BufferAttribute(streaks,3));
    const streakMat = new THREE.LineBasicMaterial({color:"#91e9ff",transparent:true,opacity:.14,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
    const speedLines=new THREE.LineSegments(streakGeo,streakMat);speedLines.frustumCulled=false;scene.add(speedLines);
    const rockGeo = new THREE.IcosahedronGeometry(.83,1), rockMat = mat("#80799d",.22,.93);
    const vertices=rockGeo.attributes.position;
    for(let i=0;i<vertices.count;i++){const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i),k=1+.18*Math.sin(x*11+y*7+z*13);vertices.setXYZ(i,x*k,y*k,z*k);}
    rockGeo.computeVertexNormals();
    const coinGeo = new THREE.TorusGeometry(.43,.12,8,18), shotGeo = new THREE.BoxGeometry(.13,.13,2);
    const targets: Target[] = [], shots: Shot[] = [];
    const remove = (m: THREE.Object3D) => scene.remove(m);
    let spawnIn = .6, last = performance.now(), frame = 0, hudTick = 0, shotIn = 0;
    const spawn = () => {
      const blocked = Math.floor(Math.random()*3);
      for (let lane=0; lane<3; lane++) {
        if (lane !== blocked && Math.random()>.58) continue;
        const coin = lane !== blocked;
        const mesh = meshes(coin?coinGeo:rockGeo,coin?orange:rockMat,scene,laneX(lane),coin?1.1:.85,-72);
        if(!coin) mesh.scale.set(1.1,1.2,1);
        targets.push({mesh,lane,coin});
      }
    };
    const loop = (now: number) => {
      const dt = Math.min(.05,Math.max(0,(now-last)/1000)); last=now;
      const r = run.current;
      if (phaseRef.current === "flight") {
        r.elapsed+=dt; r.untilQuestion-=dt; r.boost=Math.max(0,r.boost-dt);
        r.invulnerable=Math.max(0,r.invulnerable-dt);
        // One world unit represents one meter; use the same speed for physics and HUD.
        const speed = speedKmh(r.elapsed, r.boost) / 3.6;
        r.score+=dt*(r.boost>0?20:10);
        spawnIn-=dt; if(spawnIn<=0){spawn();spawnIn=Math.max(.85,1.7-r.elapsed*.003);}
        shotIn=Math.max(0,shotIn-dt);
        if(r.fire && shotIn<=0){const mesh=meshes(shotGeo,cyan,scene,laneX(r.lane),.9,1.5);shots.push({mesh,lane:r.lane});shotIn=.28;play("laser");}
        r.fire=false;
        if (r.lane !== maneuver.lane) {
          const direction = Math.sign(r.lane - maneuver.lane);
          maneuver.lane = r.lane;
          play("roll");
          maneuver.fromX = ship.position.x;
          maneuver.toX = laneX(r.lane);
          maneuver.fromRoll = ship.rotation.z;
          maneuver.direction = direction;
          // Continue to an upright pose in the requested roll direction, even mid-animation.
          const turn = Math.PI * 2;
          maneuver.toRoll = reduceMotion ? 0 : direction > 0
            ? (Math.ceil(maneuver.fromRoll / turn - .0001) - 1) * turn
            : (Math.floor(maneuver.fromRoll / turn + .0001) + 1) * turn;
          maneuver.time = 0;
        }
        maneuver.time = Math.min(1, maneuver.time + dt / (reduceMotion ? .24 : .50));
        const p = maneuver.time;
        const bank = Math.sin(Math.PI * p);
        ship.position.x = THREE.MathUtils.lerp(maneuver.fromX, maneuver.toX, smooth(Math.min(1, p / .72)));
        ship.rotation.z = THREE.MathUtils.lerp(maneuver.fromRoll, maneuver.toRoll, smooth(p));
        ship.rotation.y = reduceMotion ? 0 : -maneuver.direction * bank * .24;
        ship.rotation.x = reduceMotion ? 0 : bank * .08;
        ship.position.y = .85 + (reduceMotion ? 0 : Math.sin(r.elapsed * 4) * .045);
        if (p === 1) ship.rotation.z = 0;
        const boostVisual=r.boost>0;
        const visualLerp = Math.min(1,dt*8);
        const pulse = reduceMotion ? 0 : Math.sin(r.elapsed*14);
        engineLight.emissiveIntensity = THREE.MathUtils.lerp(engineLight.emissiveIntensity,boostVisual?5.2+pulse*.5:2.2,visualLerp);
        canopy.emissiveIntensity = THREE.MathUtils.lerp(canopy.emissiveIntensity,boostVisual?.95:.36,visualLerp);
        plasmaHalo.opacity = THREE.MathUtils.lerp(plasmaHalo.opacity,boostVisual?.60:.30,visualLerp);
        ring.visible=boostVisual;
        boostRing.visible=boostVisual;
        if (boostVisual) {
          const wave = reduceMotion ? 0 : Math.sin(r.elapsed*7)*.055;
          ring.scale.setScalar(1+wave);
          boostRing.scale.setScalar(1-wave);
          shockMaterial.opacity=.42+wave*2;
        }
        for(const trail of exhausts){
          const flicker = reduceMotion ? 0 : .10*Math.sin(r.elapsed*21+trail.phase);
          const lengthScale = (boostVisual?2.05:1)+flicker;
          trail.mesh.scale.y=THREE.MathUtils.lerp(trail.mesh.scale.y,lengthScale,visualLerp);
          const width=THREE.MathUtils.lerp(trail.mesh.scale.x,boostVisual?1.24:1,visualLerp);
          trail.mesh.scale.x=trail.mesh.scale.z=width;
          // Keep the cone base attached to its nozzle while its length grows.
          trail.mesh.position.z=trail.nozzleZ+trail.length*trail.mesh.scale.y/2;
        }
        const desiredFov=boostVisual?72:60;camera.fov=THREE.MathUtils.lerp(camera.fov,desiredFov,Math.min(1,dt*3));camera.updateProjectionMatrix();
        streakMat.opacity=boostVisual?.62:.14;
        for(let i=0;i<streaks.length;i+=6){let z=streaks[i+2]+dt*speed*1.7;if(z>14)z-=104;streaks[i+2]=z;streaks[i+5]=z-(boostVisual?7:2);}
        streakGeo.attributes.position.needsUpdate=true;
        ship.visible=r.invulnerable<=0||Math.floor(now/90)%2===0;
        for(const stripe of [...stripes,...gridLines]){stripe.position.z+=dt*speed;if(stripe.position.z>9)stripe.position.z-=120;}
        for(let i=0;i<stars.length;i+=3){stars[i+2]+=dt*speed*.45;if(stars[i+2]>15)stars[i+2]-=145;}
        starGeo.attributes.position.needsUpdate=true;
        for(let i=shots.length-1;i>=0;i--){
          const s=shots[i];s.mesh.position.z-=dt*65;
          const hit=targets.findIndex(v=>!v.coin&&v.lane===s.lane&&Math.abs(v.mesh.position.z-s.mesh.position.z)<2.6);
          if(hit>=0){play("rock");remove(targets[hit].mesh);targets.splice(hit,1);r.score+=r.boost>0?100:50;}
          if(hit>=0||s.mesh.position.z< -95){remove(s.mesh);shots.splice(i,1);}
        }
        for(let i=targets.length-1;i>=0;i--){
          const v=targets[i];v.mesh.position.z+=dt*speed;v.mesh.rotation.y+=dt*(v.coin?2.8:.8);v.mesh.rotation.x+=dt*.5;
          if(v.mesh.position.z>=2.2){
            if(Math.abs(ship.position.x-laneX(v.lane))<1.5){
              if(v.coin){play("energy");r.energy++;r.totalEnergy++;r.score+=r.boost>0?60:30;}
              else if(r.boost>0){play("rock");r.score+=100;}
              else if(r.invulnerable<=0){play("shield");r.lives--;r.invulnerable=1.2;}
            }
            remove(v.mesh);targets.splice(i,1);
          }
        }
        hudTick+=dt;
        if(hudTick>=.1){setHud({...r});hudTick=0;}
        if(r.lives<=0){setHud({...r});transition("result");}
        else if(r.untilQuestion<=0){r.untilQuestion=0;setHud({...r});setSelected(null);transition("question");}
      }
      renderer.render(scene,camera);
      frame=requestAnimationFrame(loop);
    };
    const lost = (event: Event) => { event.preventDefault(); transition("error"); };
    renderer.domElement.addEventListener("webglcontextlost",lost);
    frame=requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);observer.disconnect();renderer.domElement.removeEventListener("webglcontextlost",lost);
      const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
      scene.traverse(o=>{ if(o instanceof THREE.Mesh||o instanceof THREE.Points||o instanceof THREE.LineSegments){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);} else if(o instanceof THREE.Sprite){materials.add(o.material);} });
      nebulaTexture?.dispose();
      [rockGeo,coinGeo,shotGeo,railGeo,stripeGeo].forEach(g=>geometries.add(g));[rockMat,orange,cyan,purple,hull,silver,dark].forEach(m=>materials.add(m));
      geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove();
    };
  }, [generation]);

  const current = round[hud.answered];
  const answer = (index: number) => {
    if (phaseRef.current !== "question" || !current) return;
    setSelected(index);
    const r=run.current;
    play(index === current.answer_index ? "correct" : "wrong");
    if(index===current.answer_index){r.correct++;r.energy+=ANSWER_ENERGY;r.totalEnergy+=ANSWER_ENERGY;r.score+=150;}
    transition("feedback");setHud({...r});
  };
  const continueFlight = () => {
    if(phaseRef.current!=="feedback")return;
    const r=run.current;r.answered++;r.untilQuestion=10;setHud({...r});setSelected(null);
    transition(r.answered>=round.length?"result":"flight");
  };
  return (
    <main dir={ar?"rtl":"ltr"} className="fixed inset-0 z-[110] flex flex-col overflow-hidden bg-[#040922] text-white">
      <header className="z-10 flex shrink-0 items-center justify-between gap-1 sm:gap-2 border-b border-sky-400/15 bg-[#08132d] p-3">
        <button className={action+" !px-3"} onClick={onBack}>{t("رجوع","Back")}</button>
        <div className="min-w-0 flex-1 text-center"><div className="text-[10px] font-bold tracking-[.22em] text-sky-300">TAMAYZAK</div><div className="text-sm font-black">SPACE RUSH</div>{phase!=="ready"&&<div dir="ltr" aria-label={`${Math.round(speedKmh(hud.elapsed,hud.boost))} km/h`} className={"mx-auto mt-1 flex w-fit items-baseline justify-center gap-1.5 rounded-xl border px-3 py-1 tabular-nums "+(hud.boost>0?"border-cyan-300/60 bg-cyan-400/10 text-cyan-200 shadow-[0_0_16px_#22d3ee44]":"border-sky-400/20 bg-sky-400/5 text-sky-100")}><Gauge size={15} className="self-center text-sky-300" aria-hidden="true"/><span className="text-2xl font-black leading-none">{Math.round(speedKmh(hud.elapsed,hud.boost))}</span><span className="text-[10px] font-bold text-sky-300">km/h</span></div>}</div>
        <button type="button" data-game-sound className={action+" grid size-11 shrink-0 place-items-center !p-0"}
          aria-label={t("صوت الفضاء","Space sound")} aria-pressed={enabled} onClick={toggle}>
          {enabled ? <Volume2 size={19}/> : <VolumeX size={19}/>}
        </button>
        <button className={action+" grid size-11 shrink-0 place-items-center !p-0"} disabled={phase!=="flight"&&phase!=="paused"} aria-label={t("إيقاف أو استئناف","Pause or resume")} onClick={()=>transition(phase==="flight"?"paused":"flight")}>{phase==="paused"?<Play size={18}/>:<Pause size={18}/>}</button>
      </header>
      {phase==="ready"?<section className="flex flex-1 items-center justify-center overflow-auto p-4">
        <div className={panel+" w-full max-w-md text-center"}>
          <Rocket className="mx-auto mb-4 size-20 text-sky-300 drop-shadow-[0_0_18px_#38bdf8]"/>
          <h1 className="text-3xl font-black">{t("مهمة فضائية","Space mission")}</h1>
          <p className="my-3 text-sm leading-relaxed text-sky-100/80">{t("تفادى النيازك، أطلق الليزر واجمع الطاقة. كل إجابة صحيحة تعطيك ٢ طاقة. السرعة تزداد تدريجيًا. اجمع ١٥ طاقة واضغط زر البرق لزيادة السرعة ٢٠ كم/ساعة لمدة ٦ ثواني.","Dodge asteroids, shoot lasers and collect energy. Each correct answer earns 2 energy. Speed increases as you fly. Spend 15 energy by tapping lightning for +20 km/h over six seconds (B on keyboard).")}</p>
          <button className={action+" mt-3 w-full bg-sky-500/40"} disabled={!questions.length} onClick={begin}>{t("ابدأ المهمة","Launch mission")}</button>
        </div>
      </section>:<>
        <div className="grid shrink-0 grid-cols-4 gap-1 bg-[#071128] px-2 py-2 text-center text-xs font-bold tabular-nums sm:text-sm [&>span]:min-h-9 [&>span]:rounded-xl [&>span]:border [&>span]:border-sky-400/15 [&>span]:bg-sky-400/5 [&>span]:flex [&>span]:items-center [&>span]:justify-center [&>span]:gap-1">
          <span className="flex items-center justify-center gap-1"><Shield size={15} className="text-rose-300"/>{hud.lives}/3</span>
          <span>{Math.floor(hud.score)} <span className="text-sky-300">{t("نتيجة","Score")}</span></span>
          <span className="text-amber-300">{hud.energy} {t("طاقة","Energy")}</span>
          <span className="text-cyan-300"><Zap size={13} aria-hidden="true"/>{hud.boost>0?Math.ceil(hud.boost)+"s":hud.energy>=BOOST_COST?t("جاهز","Ready"):`${hud.energy}/${BOOST_COST}`}</span>
        </div>
        <div className="h-1 shrink-0 bg-slate-800" aria-hidden="true"><div className="h-full bg-cyan-400 transition-[width]" style={{width:Math.max(0,hud.untilQuestion/10*100)+"%"}}/></div>
        <div className="relative min-h-0 flex-1">
          <div ref={host} className="absolute inset-0 touch-none" onPointerDown={e=>{pointer.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerCancel={()=>{pointer.current=null;}} onPointerUp={e=>{const p=pointer.current;pointer.current=null;if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;if(Math.abs(dx)>30&&Math.abs(dx)>Math.abs(dy))move(dx>0?1:-1);else if(Math.abs(dx)<25&&Math.abs(dy)<25)shoot();}}/>
          {phase==="flight"&&hud.boost>0&&<div aria-hidden="true" className="pointer-events-none absolute inset-0 shadow-[inset_0_0_65px_#22d3ee55]"><div className="absolute inset-x-0 top-3 text-center text-xs font-black tracking-[.35em] text-cyan-200 drop-shadow-[0_0_12px_#22d3ee]">HYPERDRIVE <span dir="ltr" className="tracking-normal">+20 km/h</span></div></div>}
          {phase==="flight"&&<div dir="ltr" className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5 px-2 sm:gap-2 sm:px-3">
            <button className={action+" !px-3 sm:!px-4"} aria-label={t("يسار","Left")} onClick={()=>move(-1)}><ArrowLeft size={20}/></button>
            <button className={action+" !px-3 bg-cyan-500/40 sm:!px-4"} aria-label={t("إطلاق","Shoot")} onClick={shoot}><Crosshair size={20}/></button>
            <button className={action+" !px-3 sm:!px-4 "+(hud.energy>=BOOST_COST&&hud.boost<=0?"!border-amber-300 !bg-amber-400/30 !text-amber-200 shadow-[0_0_20px_#fbbf2466]":"disabled:opacity-50")} aria-label={t("تفعيل Boost مقابل ١٥ طاقة","Activate boost for 15 energy")} disabled={hud.energy<BOOST_COST||hud.boost>0} onClick={activateBoost}><Zap size={20}/></button>
            <button className={action+" !px-3 sm:!px-4"} aria-label={t("يمين","Right")} onClick={()=>move(1)}><ArrowRight size={20}/></button>
          </div>}
          {(phase==="question"||phase==="feedback")&&current&&<div className="absolute inset-0 flex items-center justify-center overflow-auto bg-[#020617]/65 p-3 backdrop-blur-sm">
            <section className={panel+" max-h-full w-full max-w-lg overflow-auto"} aria-label={t("سؤال المهمة","Mission question")}>
              <p className="mb-2 text-xs font-bold text-cyan-300">{t("سؤال","QUESTION")} {hud.answered+1}/{round.length}</p>
              <h2 dir="auto" className="mb-4 text-lg font-bold leading-relaxed">{current.question}</h2>
              <div className="grid gap-2">{current.choices.map((choice,i)=><button key={i} dir="auto" disabled={phase==="feedback"} onClick={()=>answer(i)} className={action+" text-start "+(phase==="feedback"?(i===current.answer_index?"!border-emerald-400 !bg-emerald-500/25":i===selected?"!border-rose-400 !bg-rose-500/25":"opacity-60"):"")}>{choice}</button>)}</div>
              {phase==="feedback"&&<div className="mt-3" aria-live="polite"><p className="font-bold">{selected===current.answer_index?t("إجابة صحيحة • +٢ طاقة","Correct • +2 Energy"):t("الإجابة غير صحيحة؛ شوف الجواب الصحيح باللون الأخضر.","Incorrect; see the correct answer in green.")}</p>{current.explanation&&<p dir="auto" className="mt-2 text-sm text-sky-100/80">{current.explanation}</p>}<button className={action+" mt-3 w-full"} onClick={continueFlight}>{t("كمّل المهمة","Continue mission")}</button></div>}
            </section>
          </div>}
          {(phase==="paused"||phase==="result"||phase==="error")&&<div className="absolute inset-0 flex items-center justify-center overflow-auto bg-[#020617]/75 p-4 backdrop-blur-sm"><section className={panel+" w-full max-w-md text-center"}>
            <h2 className="text-2xl font-black">{phase==="paused"?t("المهمة متوقفة","Mission paused"):phase==="error"?t("تعذّر تشغيل محرك 3D","3D engine unavailable"):t("انتهت المهمة","Mission complete")}</h2>
            {phase==="error"?<p className="my-4 text-sm">{t("جرّب متصفحاً يدعم WebGL أو ارجع للسباق العادي.","Try a WebGL-compatible browser or return to the original race.")}</p>:phase==="result"?<div className="my-5 space-y-2"><p className="text-4xl font-black text-cyan-300">{Math.floor(hud.score)}</p><p>{t("إجابات صحيحة","Correct answers")}: {hud.correct}/{hud.answered}</p><p>{t("الطاقة المجمّعة","Energy collected")}: {hud.totalEnergy}</p><p className="text-xs text-slate-400">{t("هذه نتيجة داخل اللعبة فقط، مو نقاط الحساب.","This is a game score, not account points.")}</p></div>:null}
            <button className={action+" mt-4 w-full"} onClick={phase==="paused"?()=>transition("flight"):begin}>{phase==="paused"?t("استئناف","Resume"):t("جولة جديدة","New run")}</button>
            <button className="mt-3 w-full rounded-xl py-2 text-sky-200" onClick={onBack}>{t("العودة للسباق","Return to race")}</button>
          </section></div>}
        </div>
      </>}
    </main>
  );
}
