import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GIFT_END, GIFT_START, isGiftSeason, useWinterAccount, WinterAccount, winterToolFree } from "@/lib/christmasGifts";
import { PREMIUM_ACCESS_CHANGED_EVENT } from "@/lib/premium";
import ChristmasGifts from "./ChristmasGifts";
import AuroraTimer from "./AuroraTimer";
import { THEME_STORAGE_KEY } from "./ThemePicker";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
const props = { language: "en", userId: "owner", onLaws: vi.fn(), onTimer: vi.fn() } as const;
function WithGifts({ children }: { children: React.ReactNode }) {
  const account = useWinterAccount("owner");
  return <WinterAccount.Provider value={account}>{children}</WinterAccount.Provider>;
}
const sealed = { day: "2026-12-17", reward: null, variant: null, expiresAt: null };
const response = (gifts: unknown[], progress = 0) => ({ data: { userId: "owner", active: true, progress, gifts }, error: null });
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-17T11:00:00Z"));
  rpc.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.documentElement.classList.remove("dark","christmas-night");
  document.body.classList.remove("dark");
  document.getElementById("app-theme-vars")?.remove();
});
it("restores the previous theme and keeps an unearned box closed", async () => {
  localStorage.setItem(THEME_STORAGE_KEY, "forest");
  rpc.mockResolvedValue(response([], 2));
  await act(async () => { render(<ChristmasGifts {...props} language="ar" />, { wrapper: WithGifts }); });
  expect(screen.getByText("باقي يوم")).toBeVisible();
  expect(screen.queryByText("افتح هديتك")).toBeNull();
  fireEvent.click(screen.getByText("فعّل ليلة الكريسميس"));
  expect(document.documentElement).toHaveClass("christmas-night", "dark");
  fireEvent.click(screen.getByText("رجّع ثيمي"));
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("forest");
  expect(document.documentElement).not.toHaveClass("christmas-night");
});
it("requests only a date on explicit opening, then refreshes Premium after the receipt", async () => {
  const updated = vi.fn();
  window.addEventListener(PREMIUM_ACCESS_CHANGED_EVENT, updated);
  try {
    rpc.mockResolvedValueOnce(response([sealed])).mockResolvedValueOnce(response([{
      ...sealed, reward: "premium", expiresAt: "2026-12-18T11:00:00+00:00",
    }]));
    await act(async () => { render(<ChristmasGifts {...props} />, { wrapper: WithGifts }); });
    expect(rpc.mock.calls).toEqual([["christmas_streak_gifts_2026", { _open: null }]]);
    const open = screen.getByText("Open your gift");
    fireEvent.click(open);
    fireEvent.click(open);
    expect(updated).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenLastCalledWith("christmas_streak_gifts_2026", { _open: sealed.day });
    expect(updated).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/You won 24/)).toBeVisible();
    expect(screen.getByText(/Baghdad time/)).toHaveTextContent("14:00");
  } finally {
    window.removeEventListener(PREMIUM_ACCESS_CHANGED_EVENT, updated);
  }
});
it("offers the same sealed gift after a connection error, never fakes a reward", async () => {
  rpc.mockResolvedValueOnce(response([sealed])).mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(response([{ ...sealed, reward: "cocoa", expiresAt: new Date(GIFT_END).toISOString(), variant: 0 }]));
  await act(async () => { render(<ChristmasGifts {...props} />, { wrapper: WithGifts }); });
  fireEvent.click(screen.getByText("Open your gift"));
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(screen.getByRole("alert")).toBeVisible();
  fireEvent.click(screen.getByRole("button", {name:"Open your gift"}));
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(rpc.mock.calls[1]).toEqual(rpc.mock.calls[2]);
  expect(screen.getByText(/Hot chocolate/)).toBeVisible();
});
it("shows the personal timer skin only to its owner and removes it at Baghdad midnight", async () => {
  expect(isGiftSeason(GIFT_START - 1)).toBe(false);
  expect(isGiftSeason(GIFT_START)).toBe(true);
  expect(isGiftSeason(GIFT_END)).toBe(false);
  vi.setSystemTime(GIFT_END - 1500);
  const expiry = new Date(GIFT_END).toISOString();
  const data = response([
    { ...sealed, reward: "bundle", expiresAt: expiry },
    { ...sealed, day: "2026-12-20", reward: "coffee", expiresAt: expiry },
    { ...sealed, day: "2026-12-23", reward: "cocoa", expiresAt: expiry },
  ]);
  rpc.mockResolvedValue(data);
  const view = render(<AuroraTimer language="en" userId="other">01:00:00</AuroraTimer>, { wrapper: WithGifts });
  await act(async () => {});
  expect(screen.queryByRole("button")).toBeNull();
  await act(async () => { view.rerender(<AuroraTimer language="en" userId="owner">01:00:00</AuroraTimer>); });
  expect(screen.getByRole("img", { name: "Coffee" })).toBeVisible();
  expect(screen.getByRole("img", { name: "Hot chocolate" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", {name: "Hide mugs"}));
  expect(screen.queryByRole("img")).toBeNull();
  const theme = screen.getByRole("button", { name: "Aurora timer" });
  expect(theme).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(theme);
  expect(theme).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(theme);
  await act(async () => { await vi.advanceTimersByTimeAsync(1600); });
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText("01:00:00")).toBeVisible();
});

it("unlocks Physics Laws exclusively while the winter bundle is active", () => {
  const receipt = { active: true, userId: "owner", progress: 0, gifts: [
    { ...sealed, reward: "bundle", expiresAt: new Date(GIFT_END).toISOString() },
  ] } as const;
  const status = { ...receipt, gifts: [...receipt.gifts] };
  expect(winterToolFree("physicsLaws", status)).toBe(true);
  expect(winterToolFree("videoNotes", status)).toBe(false);
  expect(winterToolFree("physicsLaws", null)).toBe(false);
  vi.setSystemTime(GIFT_END);
  expect(winterToolFree("physicsLaws", status)).toBe(false);
});
