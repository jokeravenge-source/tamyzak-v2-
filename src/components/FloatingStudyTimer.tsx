import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Pause, Play, PictureInPicture2, X } from "lucide-react";
import { toPng } from "html-to-image";
import { CharacterAvatar } from "./CharacterAvatar";
import { loadProfileCharacter, type ProfileCharacter } from "@/lib/profileCharacter";
import { controlFloatingTimer } from "@/lib/floatingTimerControl";
import { formatStudyTimer, STUDY_SESSION_STORAGE_KEY, timerDisplayFromPersistedSession } from "@/lib/studyTimerDisplay";
import { STUDY_TIMER_CHANGED } from "@/hooks/useStudyTimerPresence";
import "./FloatingStudyTimer.css";

export const OPEN_FLOATING_STUDY_TIMER = "tamayzak:open-floating-study-timer";
type DocPiP = { requestWindow: (options: { width: number; height: number }) => Promise<Window> };
type Snapshot = { time: string; phase: "focus" | "rest" | "paused"; subject: string };
const SUBJECTS: Record<string, [string, string]> = { general:["General","عام"], physics:["Physics","الفيزياء"], chemistry:["Chemistry","الكيمياء"], biology:["Biology","الأحياء"], math:["Math","الرياضيات"], arabic:["Arabic","العربية"], english:["English","الإنجليزية"], french:["French","الفرنسية"], islamic:["Islamic","الإسلامية"] };

function readSnapshot(user: string | null, ar: boolean): Snapshot | null {
  if (!user) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(STUDY_SESSION_STORAGE_KEY) ?? "null");
    if (!saved || (typeof saved.userId === "string" && saved.userId !== user)) return null;
    const clock = timerDisplayFromPersistedSession(saved);
    if (!clock) return null;
    return { time: formatStudyTimer(clock.seconds), phase: saved.pomodoro === true && saved.phase === "rest" ? "rest" : clock.isRunning ? "focus" : "paused", subject: SUBJECTS[saved.subject]?.[ar ? 1 : 0] ?? (ar ? "جلسة دراسة" : "Study session") };
  } catch { return null; }
}

function status(phase: Snapshot["phase"], ar: boolean) {
  return ar ? ({ focus: "تركيز", rest: "استراحة", paused: "متوقف مؤقتاً" })[phase] : ({ focus: "Focusing", rest: "Break", paused: "Paused" })[phase];
}
const DEFAULT_CLOCK: Snapshot = { time: "00:00:00", phase: "focus", subject: "" };

function Widget({ value, profile, ar, onToggle, onReturn, onPop, onClose, notice }: {
  value: Snapshot; profile?: ProfileCharacter | null; ar: boolean; onToggle: () => void; onReturn: () => void;
  onPop?: () => void; onClose?: () => void; notice?: string;
}) {
  const paused = value.phase === "paused";
  return <section className="tmz-pet-timer" data-phase={value.phase} dir={ar ? "rtl" : "ltr"}>
    <div className="tmz-pet-timer-hud">
      <div className="tmz-pet-timer-caption"><span className="tmz-pet-timer-dot" aria-hidden="true"/><span>{value.subject ? value.subject + " · " : ""}{status(value.phase, ar)}</span></div>
      <div className="tmz-pet-timer-clock" dir="ltr">{value.time}</div>
    </div>
    <div className="tmz-pet-timer-actions">
      <button type="button" onClick={onToggle} disabled={value.phase === "rest"}>{paused ? <Play size={15}/> : <Pause size={15}/>} {paused ? (ar ? "متابعة" : "Resume") : (ar ? "إيقاف مؤقت" : "Pause")}</button>
      <button type="button" onClick={onReturn}><ExternalLink size={14}/> {ar ? "رجوع" : "Return"}</button>
      {onPop && <button className="tmz-pet-timer-icon" type="button" onClick={onPop} title={ar ? "فتح النافذة العائمة" : "Float outside app"} aria-label={ar ? "فتح النافذة العائمة" : "Float outside app"}><PictureInPicture2 size={15}/></button>}
      {onClose && <button className="tmz-pet-timer-icon" type="button" onClick={onClose} title={ar ? "إخفاء" : "Hide timer"} aria-label={ar ? "إخفاء المؤقت" : "Hide timer"}><X size={15}/></button>}
    </div>
    <div className="tmz-pet-timer-avatar"><CharacterAvatar gender={profile?.gender} traits={profile?.traits} size={136} reading={value.phase === "focus"}/></div>
    {notice && <p className="tmz-pet-timer-notice" role="status">{notice}</p>}
  </section>;
}

export default function FloatingStudyTimer({ user, language, onReturn }: { user: string | null; language: "ar" | "en"; inSessions: boolean; onReturn: () => void }) {
  const ar = language === "ar";
  const profile = useQuery({ queryKey: ["profile-character", user], queryFn: () => loadProfileCharacter(user!), enabled: !!user }).data;
  const [snapshot, setSnapshot] = useState<Snapshot | null>(() => readSnapshot(user, ar));
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [videoOpen, setVideoOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [notice, setNotice] = useState("");
  const pip = useRef<Window | null>(null);
  const media = useRef<{ video: HTMLVideoElement; stream: MediaStream; canvas: HTMLCanvasElement } | null>(null);
  const opening = useRef(false);
  const grace = useRef(0);
  const returnRef = useRef(onReturn);
  returnRef.current = onReturn;
  const source = useRef<HTMLDivElement>(null);
  const avatarImage = useRef<HTMLImageElement | null>(null);

  // Cache a composite of the exact selected character, including its accessories.
  // Only the video fallback needs a raster image; desktop uses the actual React avatar.
  useEffect(() => {
    avatarImage.current = null;
    if (!user || !source.current) return;
    let canceled = false;
    let timer: number | undefined;
    let attempts = 0;
    const renderAvatar = async () => {
      const node = source.current;
      if (!node || canceled) return;
      const images = Array.from(node.querySelectorAll("img"));
      if (images.some(img => !img.complete || !img.naturalWidth)) {
        if (++attempts < 12) timer = window.setTimeout(renderAvatar, 350);
        return;
      }
      try {
        const data = await toPng(node, { pixelRatio: 2, cacheBust: false, skipFonts: true });
        const img = new Image();
        img.onload = () => { if (!canceled) avatarImage.current = img; };
        img.src = data;
      } catch { /* Keep the live HTML avatar available even if video compositing fails. */ }
    };
    timer = window.setTimeout(renderAvatar, 600);
    return () => { canceled = true; window.clearTimeout(timer); };
  }, [user, profile]);

  const close = useCallback(() => {
    const popup = pip.current;
    pip.current = null;
    setTarget(null);
    if (popup && !popup.closed) popup.close();
    const active = media.current;
    media.current = null;
    if (active) {
      if (document.pictureInPictureElement === active.video) void document.exitPictureInPicture().catch(() => {});
      active.video.pause();
      active.stream.getTracks().forEach(track => track.stop());
      active.video.srcObject = null;
      active.video.remove();
      if ("mediaSession" in navigator) {
        try { navigator.mediaSession.setActionHandler("play", null); navigator.mediaSession.setActionHandler("pause", null); } catch {}
      }
    }
    setVideoOpen(false);
  }, []);

  const back = useCallback(() => {
    returnRef.current();
    window.focus();
    close();
  }, [close]);

  const command = useCallback((desired?: "pause" | "resume") => {
    if (!user) return;
    const v = readSnapshot(user, ar);
    if (!v || v.phase === "rest") return;
    const action = desired ?? (v.phase === "paused" ? "resume" : "pause");
    if (!controlFloatingTimer(user, action)) {
      setNotice(ar ? "ارجع للجلسة حتى تكمّل التحقق أو تغيّر المرحلة." : "Return to the session to complete the check-in or phase change.");
      return;
    }
    setNotice("");
    setSnapshot(readSnapshot(user, ar));
  }, [user, ar]);

  const paint = useCallback(() => {
    const canvas = media.current?.canvas;
    const ctx = canvas?.getContext("2d");
    if (!ctx || !canvas) return;
    const v = readSnapshot(user, ar) ?? DEFAULT_CLOCK;
    // Mobile video PiP cannot expose the wallpaper behind its surface.
    // Render a compact, high-resolution scene instead of a large dark card.
    const w = 360, h = 225;
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, dark ? "#253143" : "#e8f0ff");
    bg.addColorStop(1, dark ? "#18222e" : "#eff7f2");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const accent = v.phase === "focus" ? (dark ? "#9de3c7" : "#187854") : v.phase === "rest" ? (dark ? "#f5d19a" : "#99601e") : (dark ? "#b4c2d4" : "#52647b");
    ctx.fillStyle = dark ? "rgba(255,255,255,.075)" : "rgba(255,255,255,.72)";
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") ctx.roundRect(86, 8, 188, 57, 15);
    else ctx.rect(86, 8, 188, 57);
    ctx.fill();
    ctx.textAlign = "center"; ctx.fillStyle = accent; ctx.font = "600 12px system-ui, sans-serif";
    ctx.fillText((v.subject ? v.subject + " · " : "") + status(v.phase, ar), 180, 24, 174);
    ctx.fillStyle = dark ? "#f5f8ff" : "#25334b"; ctx.font = "bold 28px monospace";
    ctx.fillText(v.time, 180, 51);
    const t = Date.now() / 1000;
    const bob = v.phase === "focus" ? Math.sin(t * 2) * 2 : 0;
    const img = avatarImage.current;
    if (img) {
      ctx.save();
      ctx.fillStyle = dark ? "rgba(0,0,0,.19)" : "rgba(37,51,75,.12)";
      ctx.beginPath(); ctx.ellipse(180, 214, 26, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.translate(180, 145 + bob);
      if (v.phase === "focus") ctx.rotate(Math.sin(t * 1.4) * .025);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, -76, -76, 152, 152);
      if (v.phase === "focus") {
        ctx.fillStyle = "#4078bb"; ctx.fillRect(-24, 36, 48, 20);
        ctx.fillStyle = "#f6f1e6";
        ctx.beginPath(); ctx.moveTo(0,40);ctx.lineTo(-22,32);ctx.lineTo(-22,48);ctx.lineTo(0,55);ctx.lineTo(22,48);ctx.lineTo(22,32);ctx.closePath();ctx.fill();
        ctx.strokeStyle="#93a5b9";ctx.beginPath();ctx.moveTo(0,40);ctx.lineTo(0,55);ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.fillStyle = dark ? "#b4c2d4" : "#52647b"; ctx.font = "600 17px system-ui, sans-serif";
      ctx.fillText("Tamayzak", 180, 145);
    }
  }, [user, ar]);

  const open = useCallback(async () => {
    if (!user || opening.current || (pip.current && !pip.current.closed) || media.current) return;
    opening.current = true;
    grace.current = Date.now() + 5000;
    setDismissed(false); setNotice("");
    try {
      const api = (window as Window & { documentPictureInPicture?: DocPiP }).documentPictureInPicture;
      if (api) {
        const win = await api.requestWindow({ width: 252, height: 260 });
        pip.current = win;
        const d = win.document;
        d.documentElement.lang = language;
        d.documentElement.dir = ar ? "rtl" : "ltr";
        d.title = "Tamayzak Focus";
        const base = d.createElement("base"); base.href = document.baseURI; d.head.append(base);
        // HTML can be transparent, but the browser still owns the outer PiP window.
        d.documentElement.style.background = "transparent";
        d.documentElement.style.colorScheme = "light dark";
        d.body.style.cssText = "margin:0;display:grid;min-height:100vh;place-items:center;background:transparent";
        // Copy linked and injected CSS for the actual avatar and its accessories.
        document.querySelectorAll('link[rel="stylesheet"], style').forEach(node => d.head.append(node.cloneNode(true)));
        const root = d.createElement("div");
        root.style.cssText = "width:100%;min-width:0";
        d.body.append(root);
        setTarget(root);
        win.addEventListener("pagehide", () => { if (pip.current === win) { pip.current = null; setTarget(null); } }, { once: true });
        return;
      }
      const video = document.createElement("video");
      const canvas = document.createElement("canvas");
      if (!document.pictureInPictureEnabled || !video.requestPictureInPicture || !canvas.captureStream) throw new Error("PiP unsupported");
      canvas.width = 720; canvas.height = 450;
      const stream = canvas.captureStream(8);
      video.srcObject = stream; video.muted = true; video.playsInline = true;
      video.style.cssText = "position:fixed;bottom:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none";
      video.setAttribute("aria-hidden", "true"); document.body.append(video);
      media.current = { video, stream, canvas };
      video.addEventListener("leavepictureinpicture", () => { if (media.current?.video === video) close(); }, { once: true });
      paint();
      await video.play();
      await video.requestPictureInPicture();
      if (media.current?.video === video) {
        setVideoOpen(true);
        if ("mediaSession" in navigator) {
          try {
            navigator.mediaSession.setActionHandler("pause", () => command("pause"));
            navigator.mediaSession.setActionHandler("play", () => command("resume"));
          } catch { /* mobile controls are browser managed */ }
        }
      }
    } catch {
      close();
      setNotice(ar ? "النافذة الخارجية غير متاحة بهذا المتصفح. المؤقت يبقى داخل تميّزك." : "External floating windows are unavailable here. The timer stays in Tamayzak.");
    } finally { opening.current = false; }
  }, [user, ar, language, command, paint, close]);

  useEffect(() => {
    const tick = () => {
      const next = readSnapshot(user, ar);
      setSnapshot(next);
      if (!next && Date.now() >= grace.current && (pip.current || media.current)) close();
    };
    const start = () => { setDismissed(false); void open(); };
    tick();
    const id = window.setInterval(tick, 1000);
    const frames = window.setInterval(() => { if (media.current) paint(); }, 125);
    window.addEventListener(STUDY_TIMER_CHANGED, tick);
    window.addEventListener("storage", tick);
    window.addEventListener(OPEN_FLOATING_STUDY_TIMER, start);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id); window.clearInterval(frames);
      window.removeEventListener(STUDY_TIMER_CHANGED, tick);
      window.removeEventListener("storage", tick);
      window.removeEventListener(OPEN_FLOATING_STUDY_TIMER, start);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [user, ar, open, close, paint]);

  useEffect(() => () => close(), [user, close]);

  return <>
    {user && <div aria-hidden="true" style={{position:"fixed", left:-10000, top:0, pointerEvents:"none"}}><div ref={source} style={{width:240,height:240}}><CharacterAvatar gender={profile?.gender} traits={profile?.traits} size={240}/></div></div>}
    {target && createPortal(<Widget value={snapshot ?? DEFAULT_CLOCK} profile={profile} ar={ar} onToggle={() => command()} onReturn={back} notice={notice}/>, target)}
    {snapshot && !target && !videoOpen && !dismissed && <aside className="tmz-pet-timer-overlay"><Widget value={snapshot} profile={profile} ar={ar} onToggle={() => command()} onReturn={back} onPop={() => void open()} onClose={() => setDismissed(true)} notice={notice}/></aside>}
  </>;
}
