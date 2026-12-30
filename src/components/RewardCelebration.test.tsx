import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POINTS_TOTAL, showAward } from "@/lib/pointAwards";
import { awardAction } from "@/lib/unlocks";
import { notifyCompanionSessionSaved } from "@/lib/studyCompanion";
import { celebrateStreak } from "@/lib/streakRewards";
import RewardCelebration from "./RewardCelebration";

const db = vi.hoisted(() => ({ read: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "student" } } }) },
    rpc: db.rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: db.read }) }) }),
  },
}));

function snapshot(total: number, userId = "student") {
  act(() => { window.dispatchEvent(new CustomEvent(POINTS_TOTAL, { detail: { total, userId } })); });
}

async function tick(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-10T12:00:00Z"));
  localStorage.clear();
  db.read.mockReset();
  db.rpc.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("combines confirmed quiz and streak credits and reveals a new stone only after the points leave", async () => {
  render(<RewardCelebration userId="student" language="ar" />);
  snapshot(1470);
  db.rpc.mockResolvedValueOnce({ data: { awarded: 10, streak_bonus: 5, lifetime_points: 1485 } })
    .mockResolvedValueOnce({ data: { awarded: 15, streak_bonus: 0, lifetime_points: 1500 } });
  await awardAction("mcq_quiz");
  await awardAction("accuracy_bonus");
  await tick(250);
  const status = screen.getByRole("status");
  expect(status).toHaveAttribute("dir", "rtl");
  expect(status).toHaveTextContent("+30");
  expect(status).not.toHaveTextContent("ذهبي");
  expect(db.read).not.toHaveBeenCalled();
  await tick(1800);
  expect(status).toHaveTextContent("رتبة جديدة!");
  expect(status).toHaveTextContent("ذهبي");
  expect(status).toHaveTextContent("1,500");
  snapshot(1500);
  await tick(3300);
  expect(status).toBeEmptyDOMElement();
});

it("checks one small progress row on a direct link and skips intermediate ranks", async () => {
  render(<RewardCelebration userId="student" language="en" />);
  db.read.mockResolvedValue({ data: { lifetime_points: 2001 } });
  showAward("session", 1500);
  showAward("mcq", 5);
  await tick(250);
  expect(screen.getByRole("status")).toHaveTextContent("+1,505");
  expect(db.read).toHaveBeenCalledTimes(1);
  await tick(1800);
  expect(screen.getByRole("status")).toHaveTextContent("Diamond");
  await tick(3500);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("keeps existing totals, invalid receipts and losses out of positive celebrations", async () => {
  render(<RewardCelebration userId="student" language="en" />);
  snapshot(4000);
  snapshot(3995);
  snapshot(5000, "someone-else");
  showAward("mcq", 0);
  showAward("mcq", -5);
  showAward("mcq", 5, { userId: "someone-else", total: 5000 });
  window.dispatchEvent(new Event("app:progress-updated"));
  await tick(300);
  expect(db.read).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  snapshot(5000);
  expect(screen.getByRole("status")).toHaveTextContent("Royal");
  snapshot(5001);
  await tick(3500);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("keeps the confirmed points when fetching a rank fails and replays the motion for equal consecutive awards", async () => {
  render(<RewardCelebration userId="student" language="en" />);
  db.read.mockRejectedValue(new Error("offline"));
  showAward("mcq", 5);
  await tick(250);
  const first = screen.getByText("+5");
  showAward("mcq", 5, { total: 495 });
  await tick(1800);
  expect(screen.getByText("+5")).not.toBe(first);
  await tick(2000);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("waits for the existing cheer effect and drops pending work on account change", async () => {
  const { rerender } = render(<RewardCelebration key="student" userId="student" language="en" />);
  showAward("cheer", 5, { userId: "student", total: 500 });
  await tick(2000);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  await tick(2000);
  expect(screen.getByRole("status")).toHaveTextContent("Copper");
  showAward("mcq", 5);
  rerender(<RewardCelebration key="other" userId="other" language="en" />);
  await tick(4000);
  expect(db.read).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it.each([1, 4, 5, 10, 60])("celebrates day %i once, with a star every fifth day before points", async days => {
  render(<RewardCelebration userId="student" language="en" />);
  db.rpc.mockResolvedValueOnce({ data: { awarded: 10, current_streak: days, lifetime_points: 180 } })
    .mockResolvedValueOnce({ data: { awarded: 0, current_streak: days, lifetime_points: 180 } });
  await act(async () => { await awardAction("daily_login"); });
  const status = screen.getByRole("status");
  expect(status).toHaveTextContent(`${days}-day streak`);
  expect(status.querySelectorAll('[data-filled="true"]')).toHaveLength(days % 5 || 5);
  await act(async () => { await awardAction("daily_login"); });
  await tick(2300);
  if (days % 5 === 0) {
    expect(status).toHaveTextContent(days === 60 ? "Your streak sky is full!" : "You earned a star!");
    expect(status).toHaveTextContent(`${days / 5} / 12`);
    await tick(3000);
  }
  expect(status).toHaveTextContent("+10");
  await tick(1800);
  expect(status).toBeEmptyDOMElement();
});

it("celebrates a new Baghdad day earned in an open quiz only once when login follows", async () => {
  render(<RewardCelebration userId="student" language="ar" />);
  vi.setSystemTime(new Date("2026-12-14T21:01:00Z"));
  localStorage.setItem("daily_login_awarded_v2:student", "2026-12-14");
  db.rpc.mockResolvedValue({ data: { awarded: 10, current_streak: 5, lifetime_points: 110 } });
  await act(async () => {
    await awardAction("mcq_quiz");
    await awardAction("daily_login");
  });
  const status = screen.getByRole("status");
  expect(status).toHaveTextContent("يوم جديد من المثابرة!");
  await tick(2300);
  expect(status).not.toHaveTextContent("كسبت نجمة جديدة!");
  expect(status).toHaveTextContent("+20");
  await tick(1800);
  expect(status).toBeEmptyDOMElement();
});

it("ignores capped login attempts and stale streak totals on unrelated rewards", async () => {
  render(<RewardCelebration userId="student" language="en" />);
  db.rpc.mockResolvedValueOnce({ data: { awarded: 0, current_streak: 5, lifetime_points: 50 } })
    .mockResolvedValueOnce({ data: { awarded: 10, current_streak: 5, lifetime_points: 60 } })
    .mockResolvedValueOnce({ data: { awarded: 10, current_streak: 61, lifetime_points: 70 } });
  await act(async () => {
    await awardAction("daily_login");
    await awardAction("mcq_quiz");
    await awardAction("daily_login");
  });
  await tick(300);
  expect(screen.getByRole("status")).toHaveTextContent("+20");
});

it("congratulates a manual timer save for its confirmed duration even without points", async () => {
  render(<RewardCelebration userId="student" language="ar" />);
  act(() => {
    notifyCompanionSessionSaved("other", 3600);
    notifyCompanionSessionSaved("student", 0);
    notifyCompanionSessionSaved("student", 350, { id: "auto", endReason: "midnight", durationSeconds: 350, points: 0 });
  });
  const status = screen.getByRole("status");
  expect(status).toBeEmptyDOMElement();
  act(() => notifyCompanionSessionSaved("student", 140, { id: "first", durationSeconds: 140, points: 0 }));
  expect(status).toHaveTextContent("عاشت إيدك!");
  expect(status).toHaveTextContent("00:02:20");
  await tick(2750);
  expect(status).toBeEmptyDOMElement();
  act(() => notifyCompanionSessionSaved("student", 3661, { id: "second", durationSeconds: 3661, points: 10 }));
  expect(status).toHaveTextContent("01:01:01");
  await tick(2750);
  expect(status).toHaveTextContent("+10");
});

it("delivers an early login only to its owner, and handles a confirmed multi-day adjustment without a false +1", async () => {
  celebrateStreak("student", 4);
  const { rerender } = render(<RewardCelebration key="other" userId="other" language="en" />);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  rerender(<RewardCelebration key="student" userId="student" language="en" />);
  expect(screen.getByRole("status")).toHaveTextContent("4-day streak");
  await tick(2400);
  act(() => celebrateStreak("student", 11, 4));
  expect(screen.getByRole("status")).toHaveTextContent("Streak stars 2 / 12");
  await tick(3100);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

it("shows a deduction only for a decrease between this student's confirmed dashboard totals", async () => {
  render(<RewardCelebration language="en" userId="student" />);
  snapshot(225);
  snapshot(10, "other");
  snapshot(225);
  expect(screen.queryByText("Points deducted")).toBeNull();
  snapshot(200);
  expect(screen.getByText("−25")).toBeTruthy();
  snapshot(200);
  await tick(2200);
  expect(screen.queryByText("Points deducted")).toBeNull();
  expect(db.read).not.toHaveBeenCalled();
});

it.each(["ar", "en"] as const)("keeps the same single confirmed reward while motion is disabled (%s)", async language => {
  const match = vi.spyOn(window, "matchMedia").mockImplementation(query => ({
    matches: query === "(prefers-reduced-motion: reduce)",
    media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
  try {
    render(<RewardCelebration userId="student" language={language} />);
    snapshot(100);
    showAward("mcq", 5, { userId: "student", total: 105 });
    await tick(250);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("data-motion", "off");
    expect(status).toHaveTextContent("+5");
    expect(status.querySelector(".reward-sparks")).toBeNull();
    expect(screen.getAllByText("+5")).toHaveLength(1);
    await tick(1800);
    expect(status).toBeEmptyDOMElement();
    expect(db.read).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  } finally { match.mockRestore(); }
});

it("uses one compact decorative burst per confirmed receipt batch", async () => {
  render(<RewardCelebration userId="student" language="en" />);
  snapshot(100);
  showAward("mcq", 5, { userId: "student", total: 105 });
  showAward("flashcard", 2, { userId: "student", total: 107 });
  await tick(250);
  const status = screen.getByRole("status");
  expect(status).toHaveAttribute("data-motion", "on");
  expect(status).toHaveTextContent("+7");
  expect(status.querySelectorAll(".reward-burst")).toHaveLength(1);
  expect(status.querySelectorAll(".reward-sparks i")).toHaveLength(8);
});
