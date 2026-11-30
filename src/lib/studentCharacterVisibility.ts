import { useCallback, useSyncExternalStore } from "react";

export const CHARACTER_VISIBILITY_EVENT = "app:character-visibility-changed";
export const characterVisibilityKey = (userId: string) => `tmz:student-character-hidden:v1:${userId}`;
const fallback = new Map<string, boolean>();

// The floating character is visible by default. This is a per-account device
// preference, separate from the saved avatar and its accessories.
export function isStudentCharacterShown(userId: string | null | undefined): boolean {
  if (!userId || typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(characterVisibilityKey(userId)) !== "hidden";
  } catch {
    return fallback.get(userId) ?? true;
  }
}

export function setStudentCharacterShown(userId: string, shown: boolean) {
  if (!userId || typeof window === "undefined") return;
  try {
    if (shown) window.localStorage.removeItem(characterVisibilityKey(userId));
    else window.localStorage.setItem(characterVisibilityKey(userId), "hidden");
    fallback.delete(userId);
  } catch {
    fallback.set(userId, shown);
  }
  window.dispatchEvent(new CustomEvent(CHARACTER_VISIBILITY_EVENT, { detail: userId }));
}

const serverSnapshot = () => true;
export function useStudentCharacterShown(userId: string | null | undefined): boolean {
  const snapshot = useCallback(() => isStudentCharacterShown(userId), [userId]);
  const subscribe = useCallback((notify: () => void) => {
    if (!userId || typeof window === "undefined") return () => {};
    const onChange = (event: Event) => {
      if ((event as CustomEvent<string>).detail === userId) notify();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === characterVisibilityKey(userId)) notify();
    };
    window.addEventListener(CHARACTER_VISIBILITY_EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CHARACTER_VISIBILITY_EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, [userId]);
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
