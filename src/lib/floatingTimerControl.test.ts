import { beforeEach, expect, it, vi } from "vitest";
import { controlFloatingTimer, registerFloatingTimerControl } from "./floatingTimerControl";
import { STUDY_SESSION_STORAGE_KEY } from "./studyTimerDisplay";

const now = 1700000000000;
const read = () => JSON.parse(localStorage.getItem(STUDY_SESSION_STORAGE_KEY)!);
const save = (overrides: object = {}) => localStorage.setItem(STUDY_SESSION_STORAGE_KEY, JSON.stringify({
  userId: "student", timerId: "00000000-0000-4000-8000-000000000001", clockOffsetMs: 0,
  subject: "physics", started: true, running: true,
  startedAt: now - 12000, accumulated: 0, phase: "work", focusPeriods: [], lastCheckInSeconds: 0, ...overrides,
}));

beforeEach(() => localStorage.clear());

it("pauses and resumes a persisted session without losing focus periods", () => {
  save();
  expect(controlFloatingTimer("student", "pause", now)).toBe(true);
  expect(read()).toMatchObject({ running: false, accumulated: 12, startedAt: null, focusPeriods: [[now-12000,now]] });
  expect(controlFloatingTimer("student", "resume", now+5000)).toBe(true);
  expect(read()).toMatchObject({ running: true, accumulated: 12, startedAt: now+5000 });
  expect(controlFloatingTimer("student", "pause", now+15000)).toBe(true);
  expect(read()).toMatchObject({ running: false, accumulated: 22, focusPeriods: [[now-12000,now],[now+5000,now+15000]] });
});

it("rejects other users and does not bypass check-ins or breaks", () => {
  save();
  expect(controlFloatingTimer("other","pause",now)).toBe(false);
  save({ running: false, accumulated: 3600, startedAt: null });
  expect(controlFloatingTimer("student", "resume", now)).toBe(true);
  save({ running: false, accumulated: 18_000, startedAt: null });
  expect(controlFloatingTimer("student", "resume", now)).toBe(false);
  save({ phase:"rest", pomodoro:true, running:false, startedAt:null });
  expect(controlFloatingTimer("student","resume",now)).toBe(false);
  save({ timerId: undefined });
  expect(controlFloatingTimer("student","pause",now)).toBe(false);
});

it("delegates to the mounted Sessions controller instead of overwriting its timer", () => {
  save();
  const handler = vi.fn(() => true);
  const unregister = registerFloatingTimerControl("student",handler);
  try {
    expect(controlFloatingTimer("student","pause",now)).toBe(true);
    expect(handler).toHaveBeenCalledWith("pause");
    expect(read().running).toBe(true);
  } finally { unregister(); }
});
