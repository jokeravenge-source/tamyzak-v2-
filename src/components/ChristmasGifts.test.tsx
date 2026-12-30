import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GIFT_END, GIFT_START, isGiftSeason, useWinterAccount, WinterAccount, winterToolFree } from "@/lib/christmasGifts";
import { PREMIUM_ACCESS_CHANGED_EVENT } from "@/lib/premium";
import { showAward } from "@/lib/pointAwards";
import { notifyCompanionSessionSaved } from "@/lib/studyCompanion";
import StreakTree from "./StreakTree";
import ChristmasGifts from "./ChristmasGifts";
import { christmasCountdown } from "@/lib/christmasTree";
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
const response = (gifts: unknown[], progress = 0) => ({ data: { userId: "owner", active: true, today: sealed.day, progress, gifts }, error: null });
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
  expect(screen.getByText(/احفظ جلسة/)).toBeVisible();
  expect(screen.queryByText("افتح هديتك")).toBeNull();
  fireEvent.click(screen.getByText("فعّل الثيم الثلجي"));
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
    expect(screen.getByText(/You unlocked extra tools for 24/)).toBeVisible();
    expect(screen.getByText(/Your extra tools are available until/)).toHaveTextContent("14:00");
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

it("keeps the tree usable before gift deployment and remembers each student's decorations", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
  const timer = vi.fn();
  function Student({ id }: { id: string }) {
    const account = useWinterAccount(id);
    return <WinterAccount.Provider value={account}><ChristmasGifts {...props} userId={id} onTimer={timer} /></WinterAccount.Provider>;
  }
  const view = render(<Student id="first" />);
  await act(async () => {});
  expect(screen.queryByText("Open your gift")).toBeNull();
  const decorate = () => fireEvent.click(screen.getByRole("button", { name: "Decorate your tree" }));
  decorate();
  expect(screen.getAllByRole("button", { name: /Change ornament/ })).toHaveLength(6);
  fireEvent.click(screen.getByRole("button", { name: /ornament 1, currently red/ }));
  expect(screen.getByRole("button", { name: /ornament 1, currently gold/ })).toBeVisible();
  await act(async () => view.rerender(<Student id="second" />));
  decorate();
  expect(screen.getByRole("button", { name: /ornament 1, currently red/ })).toBeVisible();
  await act(async () => view.rerender(<Student id="first" />));
  decorate();
  expect(screen.getByRole("button", { name: /ornament 1, currently gold/ })).toBeVisible();
  fireEvent.click(screen.getByRole("button", {name: "Start studying"}));
  expect(timer).toHaveBeenCalledTimes(1);
  expect(rpc.mock.calls.every(([,args]) => args._open === null)).toBe(true);
});

it("switches the countdown at Christmas in Baghdad and closes the section at New Year", async () => {
  const christmas = Date.parse("2026-12-24T21:00:00Z");
  expect(christmasCountdown(false, christmas - 1)).toBe("1 day to Christmas");
  expect(christmasCountdown(true, christmas)).toBe("كريسمس سعيد!");
  expect(christmasCountdown(false, christmas + 86400000)).toBe("6 days to New Year");
  vi.setSystemTime(GIFT_END - 1000);
  rpc.mockResolvedValue(response([]));
  await act(async () => { render(<ChristmasGifts {...props} />, { wrapper: WithGifts }); });
  fireEvent.click(screen.getByRole("button", {name: "Decorate your tree"}));
  expect(screen.getByText("1 day to New Year")).toBeVisible();
  await act(async () => { await vi.advanceTimersByTimeAsync(1200); });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByText("Decorate your tree")).toBeNull();
});

it("replaces the sky in the streak slot and never shows private boxes on another profile", async () => {
  rpc.mockResolvedValue(response([sealed]));
  const view = render(<StreakTree ownerId="owner" daysOverride={8} onNavigate={vi.fn()} />, { wrapper: WithGifts });
  await act(async () => {});
  expect(screen.getByText("8-day streak")).toBeVisible();
  expect(screen.getByText("1/12")).toBeVisible();
  expect(screen.queryByText("Streak sky")).toBeNull();
  expect(view.container.querySelector(".xmas-scene .winter-present")).toHaveTextContent("Open your gift");
  view.rerender(<StreakTree daysOverride={7} compact />);
  expect(screen.getByText("7-day streak")).toBeVisible();
  expect(screen.queryByText("Open your gift")).toBeNull();
  vi.setSystemTime(GIFT_END);
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(screen.getByText("Streak sky")).toBeVisible();
});

it("refreshes after a saved timer or study points, ignores login and other accounts", async () => {
  rpc.mockResolvedValueOnce(response([])).mockResolvedValueOnce(response([sealed]));
  await act(async () => { render(<ChristmasGifts {...props} />, { wrapper: WithGifts }); });
  showAward("daily_login", 10, { userId: "owner" });
  notifyCompanionSessionSaved("other", 30);
  await act(async () => { await vi.advanceTimersByTimeAsync(400); });
  expect(rpc).toHaveBeenCalledTimes(1);
  notifyCompanionSessionSaved("owner", 30);
  await act(async () => { await vi.advanceTimersByTimeAsync(400); });
  expect(screen.getByText("Open your gift")).toBeVisible();
  expect(rpc).toHaveBeenCalledTimes(2);
  expect(rpc.mock.calls[1][1]).toEqual({ _open: null });
});

it("queues study days, opening each date once and keeping the receipts", async () => {
  const first = { ...sealed, day: "2026-12-15" };
  const coffee = { ...first, reward: "coffee" };
  rpc.mockResolvedValueOnce(response([])).mockResolvedValueOnce(response([first, sealed]))
    .mockResolvedValueOnce(response([coffee, sealed])).mockResolvedValueOnce(response([coffee, { ...sealed, reward: "cocoa" }]));
  await act(async () => { render(<ChristmasGifts {...props} />, { wrapper: WithGifts }); });
  showAward("mcq", 5, { userId: "owner" });
  showAward("mcq", 5, { userId: "owner" });
  await act(async () => { await vi.advanceTimersByTimeAsync(400); });
  fireEvent.click(screen.getByText("Open your gift (2)"));
  expect(screen.getByText("Unwrapping…")).toBeVisible();
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  fireEvent.click(screen.getByText("Open next gift"));
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(rpc.mock.calls.map(([, args]) => args._open)).toEqual([null, null, first.day, sealed.day]);
  expect(screen.getByText("You opened today’s gift!")).toBeInTheDocument();
  expect(screen.getByText("My gifts (2)")).toBeInTheDocument();
});

it("rechecks at Baghdad midnight without reloading on every answer once earned", async () => {
  vi.setSystemTime(new Date("2026-12-17T20:59:59Z"));
  const tomorrow = response([{ ...sealed, reward: "coffee" }]);
  tomorrow.data.today = "2026-12-18";
  rpc.mockResolvedValueOnce(response([{ ...sealed, reward: "coffee" }])).mockResolvedValueOnce(tomorrow);
  await act(async () => { render(<ChristmasGifts {...props} />, { wrapper: WithGifts }); });
  expect(screen.getByText("You opened today’s gift!")).toBeVisible();
  showAward("mcq", 5, { userId: "owner" });
  await act(async () => { await vi.advanceTimersByTimeAsync(500); });
  expect(rpc).toHaveBeenCalledTimes(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(600); });
  expect(screen.getByText(/Save a session/)).toBeVisible();
  expect(rpc).toHaveBeenCalledTimes(2);
});

it("opens today's free box first and adds earned decorations to both tree views", async () => {
  const old = { ...sealed, day: "2026-12-15" };
  const today = { ...sealed, day: "2026-12-16" };
  const daily = (gifts: unknown[]) => ({
    data: { ...response(gifts).data, today: today.day, daily: true }, error: null,
  });
  rpc.mockResolvedValueOnce(daily([old, today]))
    .mockResolvedValueOnce(daily([old, { ...today, reward: "snowman" }]));
  const view = render(<ChristmasGifts {...props} />, { wrapper: WithGifts });
  await act(async () => {});
  expect(screen.queryByText(/Save a session/)).toBeNull();
  expect(screen.getByText(/A random gift each day/)).toBeVisible();
  fireEvent.click(screen.getByText("Open your gift (2)"));
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(rpc).toHaveBeenLastCalledWith("christmas_streak_gifts_2026", { _open: today.day });
  expect(screen.getByText("Snowman")).toBeVisible();
  expect(view.container.querySelector('.xmas-mini [data-decoration="snowman"]')).toBeTruthy();
  fireEvent.click(screen.getByText("View your tree"));
  expect(document.querySelector('.xmas-editor [data-decoration="snowman"]')).toBeTruthy();
  expect(screen.getByRole("button", { name: "My gifts (1)" })).toBeVisible();
});

it("keeps the new decorations and a new note in gift history and restores all six ornaments", async () => {
  vi.setSystemTime(new Date("2026-12-21T11:00:00Z"));
  const decorationRewards = ["holly", "lantern", "stocking", "mittens", "icicles", "gold_garland"];
  const status = response([
    ...decorationRewards.map((reward, index) => ({ ...sealed, day: `2026-12-${15 + index}`, reward })),
    { ...sealed, day: "2026-12-21", reward: "message", variant: 11 },
  ]);
  status.data.today = "2026-12-21";
  rpc.mockResolvedValue(status);
  const view = render(<ChristmasGifts {...props} />, { wrapper: WithGifts });
  await act(async () => {});
  for (const reward of decorationRewards) {
    expect(view.container.querySelector(`.xmas-mini [data-decoration="${reward}"]`)).toBeInTheDocument();
  }
  fireEvent.click(screen.getByRole("button", { name: "My gifts (7)" }));
  expect(screen.getByText("Gold garland")).toBeVisible();
  expect(screen.getByText(/choose one question to start with tomorrow/)).toBeVisible();
});

it("shows the redrawn gift in history while retaining the original winter bundle", async () => {
  vi.setSystemTime(new Date("2026-12-18T11:00:00Z"));
  const today = "2026-12-18";
  const receipt = { ...sealed, day: today, reward: "bad_luck", originalReward: "bundle", expiresAt: new Date(GIFT_END).toISOString() };
  const account = response([receipt]);
  rpc.mockResolvedValue({ ...account, data: { ...account.data, today, daily: true } });
  await act(async () => {
    render(<><ChristmasGifts {...props} /><AuroraTimer language="en" userId="owner">00:30</AuroraTimer></>, { wrapper: WithGifts });
  });
  expect(screen.getByText(/Today’s gift was redrawn/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Aurora timer" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "My gifts (1)" }));
  expect(screen.getByText("Bad luck!")).toBeVisible();
  expect(screen.getByText("A lump of coal was in your box.")).toBeVisible();
});

it("reveals a sealed bad-luck gift in Arabic", async () => {
  rpc.mockResolvedValueOnce(response([sealed])).mockResolvedValueOnce(response([{ ...sealed, reward: "bad_luck" }]));
  await act(async () => { render(<ChristmasGifts {...props} language="ar" />, { wrapper: WithGifts }); });
  fireEvent.click(screen.getByRole("button", { name: "افتح هديتك" }));
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(screen.getByText("حظ عاثر!")).toBeVisible();
  expect(screen.getByText("طلعتلك قطعة فحم من الصندوق.")).toBeVisible();
});

it("delivers the final box at Baghdad midnight and ends the calendar at New Year", async () => {
  vi.setSystemTime(GIFT_END - 86400000 - 500);
  const yesterday = { ...sealed, day: "2026-12-30", reward: "message", variant: 5 };
  const last = { ...sealed, day: "2026-12-31" };
  const daily = (today: string, gifts: unknown[]) => ({
    data: { ...response(gifts).data, today, daily: true }, error: null,
  });
  rpc.mockResolvedValueOnce(daily(yesterday.day, [yesterday]))
    .mockResolvedValueOnce(daily(last.day, [yesterday, last]))
    .mockResolvedValueOnce(daily(last.day, [yesterday, { ...last, reward: "fireworks" }]));
  await act(async () => { render(<ChristmasGifts {...props} language="ar" />, { wrapper: WithGifts }); });
  expect(screen.getByText(/باچر تنتظرك/)).toBeVisible();
  await act(async () => { await vi.advanceTimersByTimeAsync(650); });
  fireEvent.click(screen.getByText("افتح هديتك"));
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(screen.getByText("ألعاب نارية لرأس السنة")).toBeVisible();
  expect(screen.getByText(/فتحت آخر هدية/)).toBeInTheDocument();
  expect(screen.queryByText(/باچر تنتظرك/)).toBeNull();
  vi.setSystemTime(GIFT_END);
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(screen.queryByText("ألعاب نارية لرأس السنة")).toBeNull();
});

it("shows the existing star count as a confirmed-value progress meter without opening a gift", async () => {
  rpc.mockResolvedValue(response([sealed]));
  await act(async () => { render(<ChristmasGifts {...props} days={55} />, { wrapper: WithGifts }); });
  const meter = screen.getByRole("progressbar", { name: "Streak stars progress" });
  expect(meter).toHaveAttribute("aria-valuenow", "11");
  expect(meter).toHaveAttribute("aria-valuemax", "12");
  expect(rpc.mock.calls).toEqual([["christmas_streak_gifts_2026", { _open: null }]]);
});
