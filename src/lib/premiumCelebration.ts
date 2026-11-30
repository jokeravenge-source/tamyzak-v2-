/** A celebration is a UI receipt, not an entitlement or security check. */
export type PremiumCelebrationReceipt = { expiry: number | null; permanentId: string | null };
export function premiumCelebrationReceipt(expiresAt: string | null, subscriptionId: string | null): PremiumCelebrationReceipt | null {
  if (expiresAt !== null) {
    const expiry = Date.parse(expiresAt);
    return Number.isFinite(expiry) ? { expiry, permanentId: null } : null;
  }
  // Admin/owner permanent privileges without an actual subscription are not purchases.
  return subscriptionId ? { expiry: null, permanentId: subscriptionId } : null;
}
export function shouldCelebratePremium(previous: PremiumCelebrationReceipt | null, next: PremiumCelebrationReceipt): boolean {
  if (!previous) return true;
  if (next.permanentId !== null) return previous.permanentId !== next.permanentId;
  if (previous.permanentId !== null) return false;
  return next.expiry !== null && (previous.expiry === null || next.expiry > previous.expiry);
}
const memory = new Map<string, PremiumCelebrationReceipt>();
export function claimPremiumCelebration(userId: string, receipt: PremiumCelebrationReceipt): boolean {
  const key = `tmz:premium-celebration:v1:${userId}`;
  let previous = memory.get(key) ?? null;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as PremiumCelebrationReceipt;
      if (parsed && (typeof parsed.expiry === "number" || typeof parsed.permanentId === "string")) {
        if (!previous || shouldCelebratePremium(previous, parsed)) previous = parsed;
      }
    }
  } catch { /* Storage may be disabled in WebViews. */ }
  if (!shouldCelebratePremium(previous, receipt)) return false;
  memory.set(key, receipt);
  try { localStorage.setItem(key, JSON.stringify(receipt)); } catch { /* Per-page fallback. */ }
  return true;
}
