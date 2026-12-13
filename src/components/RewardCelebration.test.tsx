import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POINTS_TOTAL, showAward } from "@/lib/pointAwards";
import { awardAction } from "@/lib/unlocks";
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

it("does not celebrate existing points, empty receipts, other users, losses or generic refreshes", async () => {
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
