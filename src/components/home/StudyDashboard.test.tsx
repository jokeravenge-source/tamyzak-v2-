// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import StudyDashboard from "./StudyDashboard";
import { installInteractionMotion } from "@/lib/interactionMotion";

afterEach(cleanup);
const tap = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));

function setup(overrides: Partial<ComponentProps<typeof StudyDashboard>> = {}) {
  const props: ComponentProps<typeof StudyDashboard> = {
    language: "en", name: "Ali Ahmed", recentKeys: [], available: () => true, open: vi.fn(),
    highlights: <section aria-label="Tamayzak highlights" />, dueCards: 0, dueMistakes: 0, onDueCards: vi.fn(),
    onQuick: vi.fn(), onAsk: vi.fn(), onAll: vi.fn(), ...overrides,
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
      .toEqual(["study-greeting", "Tamayzak highlights", "home-shortcuts"]);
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
  it("replaces Subjects with a single mistakes shortcut and removes suggested review", () => {
    const p = setup({ dueCards: 2, dueMistakes: 4 });
    const shortcut = screen.getByRole("button", { name: /Review mistakes/ });
    expect(shortcut).toHaveTextContent("4 due");
    expect(screen.getByRole("region", { name: "Quick access" })).toContainElement(shortcut);
    expect(screen.queryByRole("button", { name: "Subjects" })).not.toBeInTheDocument();
    expect(screen.queryByText("Suggested review")).not.toBeInTheDocument();
    expect(screen.queryByText("Focus your review")).not.toBeInTheDocument();
    tap(/Review mistakes/);
    expect(p.open).toHaveBeenCalledWith("mistakes");
  });
  it("uses the saved review queue ahead of a weak topic", () => {
    const p = setup({ dueCards: 2 });
    tap(/Flashcards/);
    expect(p.onDueCards).toHaveBeenCalledOnce();
  });
  it("preserves Arabic reading order and study navigation", () => {
    const p = setup({ language: "ar" });
    expect(screen.getByText("وصول سريع").closest("[dir=rtl]")).toBeTruthy();
    expect(screen.queryByText("خطة اليوم")).toBeNull();
    expect(screen.getByRole("button", { name: "راجع أخطاءك" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "المواد" })).not.toBeInTheDocument();
    expect(screen.queryByText("مراجعة مقترحة")).not.toBeInTheDocument();
    tap(/ابدأ دراستك/);
    expect(p.open).toHaveBeenCalledWith("subjectsHub");
  });
  it("routes every shortcut to its own destination", () => {
    const p = setup();
    for (const name of [/Review mistakes/, /Booklets/, /Past exams/, /Flashcards/, /15-min review/, /All tools/]) tap(name);
    expect(p.open).toHaveBeenCalledTimes(4);
    for (const key of ["mistakes", "malazam", "ministerialBank", "flashcards"]) expect(p.open).toHaveBeenCalledWith(key);
    for (const fn of [p.onAll, p.onQuick]) expect(fn).toHaveBeenCalledOnce();
  });
});

// Exercise the actual Home actions through the same delegated click listener
// that App installs. Animation must never call a routing callback twice.
it.each([false, true])("activates each Home action exactly once (reduced motion = %s)", reduceMotion => {
  const match = vi.spyOn(window, "matchMedia").mockImplementation(query => ({
    matches: query === "(prefers-reduced-motion: reduce)" && reduceMotion,
    media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, "animate");
  const calls: { target: Element; frames: Keyframe[]; options: KeyframeAnimationOptions }[] = [];
  Object.defineProperty(Element.prototype, "animate", { configurable: true, value: function (this: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
    calls.push({ target: this, frames, options });
    return { cancel: vi.fn() };
  } });
  const stop = installInteractionMotion();
  try {
    const p = setup({ recentKeys: ["youtube"], dueMistakes: 4 });
    const controls = [screen.getByRole("button", { name: /Continue studying/ }), screen.getByRole("button", { name: /Review mistakes/ }),
      screen.getByRole("button", { name: /All tools/ }), screen.getByRole("button", { name: /15-min review/ }), screen.getByRole("button", { name: /Ask/ })];
    for (const control of controls) fireEvent.click(control);
    expect(p.open).toHaveBeenCalledTimes(2);
    expect(p.open).toHaveBeenNthCalledWith(1, "youtube");
    expect(p.open).toHaveBeenNthCalledWith(2, "mistakes");
    for (const handler of [p.onAll, p.onQuick, p.onAsk]) expect(handler).toHaveBeenCalledOnce();
    if (reduceMotion) expect(calls).toHaveLength(0);
    else {
      expect(calls.map(call => call.target)).toEqual(controls);
      expect(calls.every(call => call.options.duration === 250 && call.frames[0].scale === ".985" && call.frames.at(-1)?.scale === "1")).toBe(true);
    }
  } finally {
    stop?.();
    if (descriptor) Object.defineProperty(Element.prototype, "animate", descriptor);
    else Reflect.deleteProperty(Element.prototype, "animate");
    match.mockRestore();
    hidden.mockRestore();
  }
});
