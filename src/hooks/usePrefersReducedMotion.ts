import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";
const preference = () => typeof window !== "undefined" && typeof window.matchMedia === "function"
  ? window.matchMedia(QUERY) : null;

function subscribe(onChange: () => void) {
  const media = preference();
  if (!media) return () => {};
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }
  media.addListener?.(onChange);
  return () => media.removeListener?.(onChange);
}

const snapshot = () => preference()?.matches ?? true;

/** Keep animations optional and react to changes made while the app is open. */
export function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribe, snapshot, () => true);
}
