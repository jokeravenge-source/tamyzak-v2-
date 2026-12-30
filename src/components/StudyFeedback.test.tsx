// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { challengeFeedback, signalStudy, taskFeedback } from "@/lib/studyFeedback";
import { notifyCharacterAnswer } from "@/hooks/useCharacterPractice";
import { controlFloatingTimer } from "@/lib/floatingTimerControl";
import { STUDY_SESSION_STORAGE_KEY } from "@/lib/studyTimerDisplay";
import type { StudyChallenge } from "@/lib/studyChallenges";
import StudyFeedback from "./StudyFeedback";

beforeEach(() => {
  vi.useFakeTimers();
  render(<StudyFeedback language="en" userId="student" />);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});

it("updates a timer immediately, without replaying an old state", () => {
  act(() => signalStudy({ kind: "start" }, "student"));
  expect(screen.getByText("Timer started")).toBeTruthy();
  act(() => signalStudy({ kind: "pause" }, "other"));
  expect(screen.queryByText("Timer paused")).toBeNull();
  act(() => signalStudy({ kind: "pause" }, "student"));
  act(() => signalStudy({ kind: "resume" }, "student"));
  expect(screen.queryByText("Timer paused")).toBeNull();
  expect(screen.getByText("Timer resumed")).toBeTruthy();
  act(() => { vi.advanceTimersByTime(1600); });
  expect(screen.queryByText("Timer resumed")).toBeNull();
});

it("shows only confirmed floating timer changes and skips no-ops", () => {
  const now = Date.now();
  localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
    userId: "student", timerId: "00000000-0000-4000-8000-000000000001", clockOffsetMs: 0,
    started: true, subject: "physics", running: true, startedAt: now - 12000,
    phase: "work", accumulated: 0, focusPeriods: [], lastCheckInSeconds: 0,
  }));
  act(() => { controlFloatingTimer("other", "pause", now); });
  expect(screen.queryByText("Timer paused")).toBeNull();
  act(() => { controlFloatingTimer("student", "pause", now); });
  expect(screen.getByText("Timer paused")).toBeTruthy();
  act(() => { vi.advanceTimersByTime(1600); });
  act(() => { controlFloatingTimer("student", "pause", now); });
  expect(screen.queryByText("Timer paused")).toBeNull();
  act(() => { controlFloatingTimer("student", "resume", now + 2000); });
  expect(screen.getByText("Timer resumed")).toBeTruthy();
});

it("distinguishes stakes, refunds and deductions, with no zero or invalid amounts", () => {
  act(() => {
    signalStudy({ kind: "spent", points: NaN });
    signalStudy({ kind: "spent", points: 0 });
    signalStudy({ kind: "held", points: 25 });
    signalStudy({ kind: "refund", points: 25 });
    signalStudy({ kind: "deduction", points: 12 });
  });
  expect(screen.getByText("25")).toBeTruthy();
  expect(screen.queryByText("−25")).toBeNull();
  act(() => { vi.advanceTimersByTime(2100); });
  expect(screen.getByText("+25")).toBeTruthy();
  act(() => { vi.advanceTimersByTime(2100); });
  expect(screen.getByText("−12")).toBeTruthy();
});

it("does not treat a time limit, history or repeated standings as a new loss", () => {
  const watched = new Set<string>();
  const room = { id: "a", myStatus: "accepted", challengeType: "all_or_nothing", wagerPoints: 100,
    roomState: "settled", winnerId: "other" } as StudyChallenge;
  act(() => challengeFeedback("student", [room, { ...room, roomState: "running" }], watched));
  expect(screen.queryByText("Challenge lost")).toBeNull();
  act(() => challengeFeedback("student", [room, room], watched));
  expect(screen.getByText("−100")).toBeTruthy();
  act(() => { vi.advanceTimersByTime(2200); });
  expect(screen.queryByText("Challenge lost")).toBeNull();
});

it("only reacts to actual task changes and replaces rapid answers", () => {
  const a = { id: "a", done: false };
  act(() => taskFeedback([a], [a]));
  expect(screen.queryByText("Task added")).toBeNull();
  act(() => taskFeedback([a], [{ ...a, done: true }]));
  expect(screen.getByText("Task complete")).toBeTruthy();
  act(() => notifyCharacterAnswer(true));
  expect(screen.getByText("Correct")).toBeTruthy();
  act(() => notifyCharacterAnswer(false));
  expect(screen.getByText("Incorrect")).toBeTruthy();
});

it("keeps timer feedback current while a points receipt is visible", () => {
  act(() => signalStudy({ kind: "deduction", points: 15 }, "student"));
  act(() => signalStudy({ kind: "pause" }, "student"));
  expect(screen.getByText("Timer paused")).toBeTruthy();
  act(() => signalStudy({ kind: "resume" }, "student"));
  expect(screen.getByText("Timer resumed")).toBeTruthy();
  expect(screen.getByText("−15")).toBeTruthy();
  act(() => { vi.advanceTimersByTime(1600); });
  expect(screen.queryByText("Timer resumed")).toBeNull();
  expect(screen.getByText("−15")).toBeTruthy();
  act(() => { vi.advanceTimersByTime(500); });
  expect(screen.queryByText("−15")).toBeNull();
});
