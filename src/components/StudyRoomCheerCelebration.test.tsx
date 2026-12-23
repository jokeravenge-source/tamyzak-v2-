import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StudyRoomCheerCelebration from "./StudyRoomCheerCelebration";
import { CHEER_MS, POINT_AWARD } from "@/lib/pointAwards";
import { STUDY_ROOM_CHEER_RECEIVED } from "@/hooks/useStudyRoomActivity";

vi.mock("@/hooks/useStudyRoomActivity", () => ({ STUDY_ROOM_CHEER_RECEIVED: "study-room-cheer-received" }));
const emit = (sender: string, createdAt: string, room = "room") => {
  window.dispatchEvent(new CustomEvent(STUDY_ROOM_CHEER_RECEIVED, {
    detail: { room, recipient: "student", cheers: [{ sender_id: sender, sender_name: sender, created_at: createdAt, reward_points: 5 }] },
  }));
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe("cheering spam protection", () => {
  it("deduplicates repeated broadcasts and reward notifications", () => {
    render(<StudyRoomCheerCelebration user="student" language="en" />);
    const awards = vi.fn();
    window.addEventListener(POINT_AWARD, awards);
    try {
      act(() => { for (let i = 0; i < 20; i++) emit("Ali", "2026-12-23T18:00:00Z"); });
      expect(screen.getByText("Ali")).toBeTruthy();
      expect(screen.getByText("+5")).toBeTruthy();
      expect(awards).toHaveBeenCalledTimes(1);
    } finally { window.removeEventListener(POINT_AWARD, awards); }
  });
  it("groups different cheers without restarting the celebration or extending its timeout", () => {
    const { baseElement } = render(<StudyRoomCheerCelebration user="student" language="en" />);
    act(() => emit("Ali", "2026-12-23T18:00:00Z"));
    const scene = baseElement.querySelector(".room-cheer__scene");
    act(() => { vi.advanceTimersByTime(CHEER_MS - 100); emit("Noor", "2026-12-23T18:00:01Z"); });
    expect(screen.getByText("You got 2 cheers!")).toBeTruthy();
    expect(screen.getByText("+10")).toBeTruthy();
    expect(baseElement.querySelector(".room-cheer__scene")).toBe(scene);
    act(() => vi.advanceTimersByTime(100));
    expect(baseElement.querySelector(".room-cheer__scene")).toBeNull();
  });
});
