import { useCallback, useEffect, useRef, useState } from "react";
import { playCue, type GameCue } from "@/lib/gameSfx";
import { safeLocalStorage } from "@/lib/safeStorage";

export function useGameSfx(game: "race" | "space" | "boss") {
  const key = `tmz:${game}:sound`;
  const [enabled, setEnabled] = useState(() => safeLocalStorage.getItem(key) !== "off");
  const audible = useRef(enabled);
  const mounted = useRef(false);
  const audio = useRef<AudioContext | null>(null);

  const unlocking = useRef<Promise<void> | null>(null);

  const stop = useCallback(() => {
    const ctx = audio.current;
    audio.current = null;
    unlocking.current = null;
    if (ctx) void ctx.close().catch(() => {});
  }, []);

  useEffect(() => {
    mounted.current = true;
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", hide);
    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", hide);
      stop();
    };
  }, [stop]);

  // Keep these callbacks stable for the game loops. Unlock on a player gesture,
  // before waiting for server grading or a later animation frame.
  const prime = useCallback(() => {
    if (!mounted.current || !audible.current || document.hidden) return;
    try {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return;
      const ctx = audio.current ??= new Audio();
      if (ctx.state !== "running" && !unlocking.current) {
        unlocking.current = ctx.resume().catch(() => {}).finally(() => {
          if (audio.current === ctx) unlocking.current = null;
        });
      }
      return ctx;
    } catch { /* Some webviews disable audio. */ }
  }, []);

  const play = useCallback((cue: GameCue) => {
    const ctx = prime();
    if (!ctx) return;
    const emit = () => {
      if (ctx !== audio.current || ctx.state !== "running") return;
      try { playCue(ctx, cue); } catch { /* Audio must never interrupt play or grading. */ }
    };
    if (ctx.state === "running") emit();
    else {
      // Drop stale events instead of playing a backlog when a webview unlocks.
      const deadline = performance.now() + 250;
      void unlocking.current?.then(() => { if (performance.now() < deadline) emit(); });
    }
  }, [prime]);

  function toggle() {
    audible.current = !audible.current;
    setEnabled(audible.current);
    safeLocalStorage.setItem(key, audible.current ? "on" : "off");
    if (audible.current) play("enabled");
    else stop();
  }

  return { enabled, toggle, prime, play, stop };
}
