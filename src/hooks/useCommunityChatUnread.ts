import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function isNewCommunityActivity(latest: number, seen: number | null) {
  return seen !== null && latest > seen;
}

/** Local per-account read marker, not a server receipt. Never fetch message bodies. */
export function useCommunityChatUnread(userId: string | null, destination: string | null) {
  const [status, setStatus] = useState<{ userId: string; unread: boolean } | null>(null);
  const refresh = useRef<(() => void) | null>(null);
  const route = useRef(destination);
  route.current = destination;

  useEffect(() => {
    if (!userId) return;
    const storageKey = `tamayzak:community-read:v1:${userId}`;
    let seen: number | null = null;
    let latest: number | null = null;
    let alive = true;
    let checking = false;
    let checkAgain = false;
    let lastCheck = 0;
    const readStored = () => {
      try {
        const raw = localStorage.getItem(storageKey);
        const value = raw === null ? null : Number(raw);
        if (value !== null && Number.isFinite(value) && value >= 0) {
          seen = Math.max(seen ?? 0, value);
        }
      } catch { /* Storage is optional. */ }
    };
    const markRead = (value: number) => {
      seen = Math.max(seen ?? 0, value);
      try { localStorage.setItem(storageKey, String(seen)); } catch { /* In-memory marker still applies. */ }
    };
    const publish = () => setStatus({
      userId,
      unread: latest !== null && isNewCommunityActivity(latest, seen),
    });
    const check = async (explicit = false) => {
      if (!alive || document.visibilityState === "hidden") return;
      readStored();
      if (route.current === "communityChat" && latest !== null) { markRead(latest); publish(); }
      if (checking) { if (explicit) checkAgain = true; return; }
      if (!explicit && Date.now() - lastCheck < 2000) return;
      checking = true;
      lastCheck = Date.now();
      try {
        const [posts, comments] = await Promise.all([
          supabase.from("community_posts").select("created_at").neq("author_id", userId).order("created_at", { ascending: false }).limit(1),
          supabase.from("community_comments").select("created_at").neq("author_id", userId).order("created_at", { ascending: false }).limit(1),
        ]);
        if (!alive || posts.error || comments.error) return;
        latest = Math.max(0, ...[posts.data?.[0], comments.data?.[0]].flatMap(row => {
          const value = row ? Date.parse(row.created_at) : NaN;
          return Number.isFinite(value) ? [value] : [];
        }));
        readStored();
        if (seen === null || (route.current === "communityChat" && document.visibilityState === "visible")) markRead(latest);
        publish();
      } catch { /* Failed reads do not clear an existing badge. */ }
      finally {
        checking = false;
        if (checkAgain && alive) { checkAgain = false; void check(true); }
      }
    };
    const onFocus = () => { void check(); };
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey) { readStored(); publish(); }
    };
    refresh.current = () => { void check(true); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("storage", onStorage);
    void check();
    return () => {
      alive = false;
      refresh.current = null;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("storage", onStorage);
    };
  }, [userId]);

  useEffect(() => {
    if (destination === "community" || destination === "communityChat") refresh.current?.();
  }, [destination]);

  return destination !== "communityChat" && Boolean(userId && status?.userId === userId && status.unread);
}
