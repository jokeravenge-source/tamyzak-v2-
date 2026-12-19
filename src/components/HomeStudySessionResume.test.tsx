import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import HomeStudySessionResume, { canOfferTimerResume, ownedResumeTimer } from "./HomeStudySessionResume";

const state = vi.hoisted(() => ({ snapshot: null as string | null, lookup: vi.fn() }));
vi.mock("@/lib/studyActivityRpc", () => ({ studyActivityRpc: state.lookup }));
vi.mock("@/hooks/useStudyTimerPresence", () => ({ STUDY_TIMER_CHANGED: "study-session-timer-changed" }));
vi.mock("@/lib/studyTimerLease", async original => ({
  ...await original<typeof import("@/lib/studyTimerLease")>(),
  readStudyTimerSnapshot: () => state.snapshot,
}));

const timerId = "a0000000-0000-4000-8000-000000000001";
const remote = { hasTimer: true, ownsTimer: true, flightActive: false, roomId: null };
const snapshot = (userId: string, started = true) => JSON.stringify({
  timerId, userId, clockOffsetMs: 0, subject: "physics", started, accumulated: 160, running: false,
});

afterEach(() => { cleanup(); state.lookup.mockReset(); state.snapshot = null; });

it("allows only a started local timer and matching confirmed server ownership", () => {
  expect(ownedResumeTimer(snapshot("one"), "one")).toBe(timerId);
  expect(ownedResumeTimer(snapshot("one", false), "one")).toBeNull();
  expect(ownedResumeTimer(snapshot("one"), "two")).toBeNull();
  expect(ownedResumeTimer("not JSON", "one")).toBeNull();
  expect(canOfferTimerResume(remote)).toBe(true);
  expect(canOfferTimerResume({ ...remote, ownsTimer: false })).toBe(false);
  expect(canOfferTimerResume({ ...remote, flightActive: true })).toBe(false);
});

it("navigates only for an owned verified timer and never starts another timer", async () => {
  state.snapshot = snapshot("continue-student");
  state.lookup.mockResolvedValue({ data: remote, error: null });
  const onContinue = vi.fn();
  render(<HomeStudySessionResume language="ar" userId="continue-student" onContinue={onContinue} />);
  fireEvent.click(await screen.findByRole("button", { name: "كمّل" }));
  expect(onContinue).toHaveBeenCalledOnce();
  expect(state.lookup).toHaveBeenCalledExactlyOnceWith("study_activity_state", { _timer_id: timerId });
  expect(state.snapshot).toBe(snapshot("continue-student"));
});

it("dismisses for this visit without changing the timer", async () => {
  state.snapshot = snapshot("later-student");
  state.lookup.mockResolvedValue({ data: remote, error: null });
  const onContinue = vi.fn();
  const view = render(<HomeStudySessionResume language="en" userId="later-student" onContinue={onContinue} />);
  fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  view.unmount();
  render(<HomeStudySessionResume language="en" userId="later-student" onContinue={onContinue} />);
  expect(state.lookup).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(onContinue).not.toHaveBeenCalled();
  expect(state.snapshot).toBe(snapshot("later-student"));
});
