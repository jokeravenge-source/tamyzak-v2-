// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import StudyDashboard from "./StudyDashboard";

afterEach(cleanup);
const tap = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));

function setup(overrides: Partial<ComponentProps<typeof StudyDashboard>> = {}) {
  const props: ComponentProps<typeof StudyDashboard> = {
    language: "en", name: "Ali Ahmed", recentKeys: [], available: () => true, open: vi.fn(),
    total: 0, done: 0, dueCards: 0, dueMistakes: 0, onPractice: vi.fn(), onDueCards: vi.fn(),
    onReview: vi.fn(), onQuick: vi.fn(), onAsk: vi.fn(), onAll: vi.fn(), ...overrides,
  };
  render(<StudyDashboard {...props} />);
  return props;
}

describe("Student home", () => {
  it("starts at subjects and offers a real activity instead of an empty progress meter", () => {
    const p = setup();
    expect(screen.queryByRole("progressbar")).toBeNull();
    tap(/Start studying/);
    expect(p.open).toHaveBeenCalledWith("subjectsHub");
    tap(/Suggested for you/);
    expect(p.onQuick).toHaveBeenCalledOnce();
    tap(/Ask/);
    expect(p.onAsk).toHaveBeenCalledOnce();
  });
  it("resumes the latest available study tool and excludes unavailable shortcuts", () => {
    const p = setup({ recentKeys: ["account", "todo", "flashcards", "ministerialBank"], available: k => k !== "flashcards" });
    tap(/Continue studying/);
    expect(p.open).toHaveBeenCalledWith("ministerialBank");
    expect(screen.queryByText("Flashcards")).toBeNull();
  });
  it("prioritizes mistakes and keeps topic practice reachable", () => {
    const p = setup({ dueCards: 2, dueMistakes: 4, topic: "Physics" });
    tap(/Suggested for you/);
    expect(p.open).toHaveBeenCalledWith("mistakes");
    tap(/Physics/);
    expect(p.onPractice).toHaveBeenCalledOnce();
  });
  it("uses the saved review queue ahead of a weak topic", () => {
    const p = setup({ dueCards: 2, topic: "Optics" });
    tap(/Suggested for you/);
    tap(/Flashcards/);
    expect(p.onDueCards).toHaveBeenCalledTimes(2);
    expect(p.onPractice).not.toHaveBeenCalled();
  });
  it("links an empty schedule to daily practice when reviews are complete", () => {
    const p = setup({ topic: "Physics" });
    tap(/Suggested for you/);
    expect(p.onPractice).toHaveBeenCalledOnce();
  });
  it("shows the next task and respects Arabic direction and schedule navigation", () => {
    const p = setup({ language: "ar", total: 4, done: 3, nextTask: "مراجعة الفصل" });
    expect(screen.getByText("مراجعة الفصل").closest("[dir=rtl]")).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("75");
    tap(/افتح جدولي/);
    expect(p.open).toHaveBeenCalledWith("todo");
  });
  it("does not replace a completed plan with a new recommendation", () => {
    setup({ total: 2, done: 2 });
    expect(screen.getByText("All done for today!")).toBeTruthy();
    expect(screen.queryByText("Suggested for you")).toBeNull();
  });
  it("routes every shortcut to its own destination", () => {
    const p = setup();
    for (const name of [/Subjects/, /Booklets/, /Past exams/, /Flashcards/, /15-min review/, /All tools/, /Suggested review/]) tap(name);
    expect(p.open).toHaveBeenCalledTimes(4);
    for (const key of ["subjectsHub", "malazam", "ministerialBank", "flashcards"]) expect(p.open).toHaveBeenCalledWith(key);
    for (const fn of [p.onAll, p.onQuick, p.onReview]) expect(fn).toHaveBeenCalledOnce();
  });
  it("expands the entire next task and collapses it again", () => {
    const nextTask = "Arabic – الاستفهام Review and Practice with lecture notes and practice exercises";
    setup({ total: 2, done: 1, nextTask });
    const toggle = screen.getByRole("button", { name: /Show more/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    tap(/Show more/);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.textContent).toContain(nextTask);
    tap(/Show less/);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });
  it("skips expansion for a short task and hides the next task after completion", () => {
    const task = "Review optics";
    setup({ total: 2, done: 1, nextTask: task });
    expect(screen.getByText(task)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Show more/ })).toBeNull();
    cleanup();
    setup({ total: 2, done: 2, nextTask: task });
    expect(screen.queryByText(task)).toBeNull();
  });
});
