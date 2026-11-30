import { describe, expect, it } from "vitest";
import { claimPremiumCelebration, premiumCelebrationReceipt, shouldCelebratePremium } from "./premiumCelebration";

const first = premiumCelebrationReceipt("2026-12-07T10:00:00Z", "sub-a")!;
const renewal = premiumCelebrationReceipt("2026-12-14T10:00:00Z", "sub-b")!;
describe("Premium celebration receipts", () => {
  it("shows a first confirmed activation and new extensions, not repeated or shorter expiry", () => {
    expect(shouldCelebratePremium(null, first)).toBe(true);
    expect(shouldCelebratePremium(first, first)).toBe(false);
    expect(shouldCelebratePremium(first, renewal)).toBe(true);
    expect(shouldCelebratePremium(renewal, first)).toBe(false);
  });
  it("deduplicates equivalent expiry timestamps across activation methods", () => {
    const same = premiumCelebrationReceipt("2026-12-07T13:00:00+03:00", null)!;
    expect(same).toEqual(first);
    expect(shouldCelebratePremium(first, same)).toBe(false);
  });
  it("does not celebrate admin privileges without a subscription or invalid expiry", () => {
    expect(premiumCelebrationReceipt(null, null)).toBeNull();
    expect(premiumCelebrationReceipt("invalid", "sub-a")).toBeNull();
    expect(premiumCelebrationReceipt(null, "lifetime")).toEqual({expiry:null, permanentId:"lifetime"});
  });
  it("persists a per-account receipt across repeated checks and allows a renewal", () => {
    expect(claimPremiumCelebration("test-receipt-a", first)).toBe(true);
    expect(claimPremiumCelebration("test-receipt-a", first)).toBe(false);
    expect(claimPremiumCelebration("test-receipt-b", first)).toBe(true);
    expect(claimPremiumCelebration("test-receipt-a", renewal)).toBe(true);
    expect(claimPremiumCelebration("test-receipt-a", first)).toBe(false);
    expect(JSON.parse(localStorage.getItem("tmz:premium-celebration:v1:test-receipt-a")!)).toEqual(renewal);
  });
  it("honors a receipt saved by an earlier browser session", () => {
    localStorage.setItem("tmz:premium-celebration:v1:test-reloaded", JSON.stringify(first));
    expect(claimPremiumCelebration("test-reloaded", first)).toBe(false);
  });
});
