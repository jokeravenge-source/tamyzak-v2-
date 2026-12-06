/** Preferences may be unavailable in embedded browsers; never let them stop navigation. */
function storage(kind: "localStorage" | "sessionStorage") {
  const fallback = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      try { return window[kind].getItem(key); } catch { return fallback.get(key) ?? null; }
    },
    setItem(key: string, value: string): void {
      fallback.set(key, value);
      try { window[kind].setItem(key, value); } catch { /* optional persistence */ }
    },
    removeItem(key: string): void {
      fallback.delete(key);
      try { window[kind].removeItem(key); } catch { /* optional persistence */ }
    },
  };
}

export const safeLocalStorage = storage("localStorage");
export const safeSessionStorage = storage("sessionStorage");