import { useEffect, useRef, useState } from "react";
import arena from "@/assets/boss-arena.webp";
import fallback from "@/assets/boss-dragon.webp";
import { createDragonPainter, type Reaction } from "./drawDragon";

export function DragonScene({ reaction = "ready" }: { reaction?: Reaction }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [unsupported, setUnsupported] = useState(false);
  const cue = useRef({ reaction, start: 0 });
  const redraw = useRef<() => void>();

  useEffect(() => {
    cue.current = { reaction, start: performance.now() };
    redraw.current?.();
  }, [reaction]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = typeof Path2D !== "undefined" && el.getContext("2d");
    if (!ctx) { setUnsupported(true); return; }
    const paint = createDragonPainter(ctx);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = true;
    let last = 0;
    let gaze = 0;
    let pointer = 0;
    const origin = performance.now();
    function animate(now: number) {
      if (now - last > 32 || !last) {
        const { reaction, start } = cue.current;
        const age = Math.max(0, (now-start)/1000);
        gaze += (pointer - gaze)*.16;
        if (reduced.matches) paint(0, reaction, 2);
        else paint((now-origin)/1000, reaction, age, gaze);
        last = now;
      }
      if (!reduced.matches && visible && !document.hidden) frame = requestAnimationFrame(animate);
    }
    function update() {
      cancelAnimationFrame(frame);
      if (!visible || document.hidden) return;
      last = 0;
      animate(performance.now());
    }
    function resize() {
      const width = Math.min(1440, Math.ceil(Math.max(el!.clientWidth, el!.clientHeight * 2.6) * Math.min(2, window.devicePixelRatio || 1)));
      if (width && width !== el!.width) {
        el!.width = width;
        el!.height = Math.round(width/2.6);
      }
      update();
    }
    const move = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      pointer = Math.max(-1, Math.min(1, (e.clientX-rect.left)/rect.width*2-1));
    };
    const reset = () => { pointer = 0; };
    const container = el.closest<HTMLElement>(".boss-play,.boss-entry");
    container?.addEventListener("pointermove", move);
    container?.addEventListener("pointerdown", move);
    container?.addEventListener("pointerleave", reset);
    const observer = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }) : null;
    const dimensions = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    dimensions?.observe(el);
    observer?.observe(el);
    document.addEventListener("visibilitychange", update);
    reduced.addEventListener?.("change", update);
    redraw.current = update;
    resize();
    return () => {
      redraw.current = undefined;
      observer?.disconnect();
      dimensions?.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", update);
      reduced.removeEventListener?.("change", update);
      container?.removeEventListener("pointermove", move);
      container?.removeEventListener("pointerdown", move);
      container?.removeEventListener("pointerleave", reset);
    };
  }, []);

  return <>
    <img src={unsupported ? fallback : arena} alt="" />
    <canvas aria-hidden="true" ref={canvas} width={720} height={277} className="boss-dragon" />
  </>;
}
