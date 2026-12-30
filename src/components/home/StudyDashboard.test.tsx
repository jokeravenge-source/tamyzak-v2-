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
    highlights: <section aria-label="Tamayzak highlights" />, dueCards: 0, dueMistakes: 0, onPractice: vi.fn(), onDueCards: vi.fn(),
    onReview: vi.fn(), onQuick: vi.fn(), onAsk: vi.fn(), onAll: vi.fn(), ...overrides,
  };
  render(<StudyDashboard {...props} />);
  return props;
}

describe("Student home", () => {
  it("puts highlights between the welcome card and shortcuts, without a plan or chapter circles", () => {
    const p = setup();
    expect(screen.queryByRole("progressbar")).toBeNull();
    tap(/Start studying/);
    expect(p.open).toHaveBeenCalledWith("subjectsHub");
    const regions = screen.getAllByRole("region");
    expect(regions.map(region => region.getAttribute("aria-label") || region.getAttribute("aria-labelledby")))
      .toEqual(["study-greeting", "Tamayzak highlights", "home-shortcuts", "home-review"]);
    expect(screen.queryByText("Today's plan")).toBeNull();
    expect(screen.queryByText("Which chapter first?")).toBeNull();
    tap(/15-min review/);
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
    tap(/Review mistakes/);
    expect(p.open).toHaveBeenCalledWith("mistakes");
    tap(/Physics/);
    expect(p.onPractice).toHaveBeenCalledOnce();
  });
  it("uses the saved review queue ahead of a weak topic", () => {
    const p = setup({ dueCards: 2, topic: "Optics" });
    tap(/Flashcards/);
    expect(p.onDueCards).toHaveBeenCalledOnce();
    expect(p.onPractice).not.toHaveBeenCalled();
  });
  it("preserves Arabic reading order and study navigation", () => {
    const p = setup({ language: "ar" });
    expect(screen.getByText("وصول سريع").closest("[dir=rtl]")).toBeTruthy();
    expect(screen.queryByText("خطة اليوم")).toBeNull();
    tap(/ابدأ دراستك/);
    expect(p.open).toHaveBeenCalledWith("subjectsHub");
  });
  it("routes every shortcut to its own destination", () => {
    const p = setup();
    for (const name of [/Subjects/, /Booklets/, /Past exams/, /Flashcards/, /15-min review/, /All tools/, /Suggested review/]) tap(name);
    expect(p.open).toHaveBeenCalledTimes(4);
    for (const key of ["subjectsHub", "malazam", "ministerialBank", "flashcards"]) expect(p.open).toHaveBeenCalledWith(key);
    for (const fn of [p.onAll, p.onQuick, p.onReview]) expect(fn).toHaveBeenCalledOnce();
  });
});
