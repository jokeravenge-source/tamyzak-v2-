import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GiftDailyScreen from "./GiftDailyScreen";

const state = vi.hoisted(() => ({
  award: vi.fn(async () => undefined),
  mistake: vi.fn(async () => undefined),
  rpc: vi.fn(),
  from: vi.fn(),
}));
vi.mock("@/lib/points", () => ({ awardPoints: state.award }));
vi.mock("@/lib/mistakes", () => ({ recordMistake: state.mistake }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: state.rpc, from: state.from } }));
vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  return { ...actual, useReducedMotion: () => true };
});

const key = "gift_daily_state_v1";
const question = { q: "Why is a trivalent impurity an acceptor?", choices: ["It donates electrons", "It accepts an electron", "It prevents holes"], answer: 1, subject: "physics", chapter: 7 };
const cached = (picked: number | null) => JSON.stringify({day: new Date().toISOString().slice(0, 10), question, picked});
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.setItem(key, cached(null));
});
afterEach(() => {
  cleanup();
  localStorage.removeItem(key);
  vi.restoreAllMocks();
});

describe("Daily gift question refresh", () => {
  it.each(["en", "ar"] as const)("keeps the real question and single-attempt behavior in %s", async language => {
    const onClose = vi.fn();
    render(<GiftDailyScreen language={language} onClose={onClose} />);
    expect(await screen.findByRole("heading", {name: question.q})).toBeVisible();
    expect(screen.getByRole("main").closest("[dir]")).toHaveAttribute("dir", language === "ar" ? "rtl" : "ltr");
    const options = question.choices.map(name => screen.getByRole("button", {name}));
    expect(options.every(option => option.getAttribute("data-answer-state") === "ready")).toBe(true);
    expect(screen.getByRole("main").querySelector("svg[data-daily-gift-art]")).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(options[0]);
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(options.every(option => option.hasAttribute("disabled"))).toBe(true);
    expect(options[0]).toHaveAttribute("data-answer-state", "wrong");
    expect(options[1]).toHaveAttribute("data-answer-state", "correct");
    expect(state.mistake).toHaveBeenCalledOnce();
    expect(state.award).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(key)!).picked).toBe(0);
    expect(state.rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name: language === "ar" ? "تم" : "Done"}));
    expect(onClose).toHaveBeenCalledOnce();
  });
  it("awards points once for a correct answer and never again when reopening", async () => {
    const result = render(<GiftDailyScreen language="en" onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", {name: question.choices[1]}));
    await waitFor(() => expect(state.award).toHaveBeenCalledTimes(1));
    expect(state.award).toHaveBeenCalledWith("mcq", `gift-${new Date().toISOString().slice(0, 10)}`);
    expect(state.mistake).not.toHaveBeenCalled();
    result.unmount();
    render(<GiftDailyScreen language="en" onClose={vi.fn()} />);
    expect(await screen.findByRole("dialog")).toHaveTextContent("Correct — you earned 5 points");
    expect(state.award).toHaveBeenCalledTimes(1);
    expect(state.rpc).not.toHaveBeenCalled();
  });
  it("keeps the previously-used daily-attempt state", async () => {
    localStorage.removeItem(key);
    state.rpc.mockResolvedValueOnce({data: 1});
    render(<GiftDailyScreen language="en" onClose={vi.fn()} />);
    expect(await screen.findByText("You used today's gift")).toBeVisible();
    expect(state.rpc).toHaveBeenCalledWith("feature_usage_today", {_feature:"gift_daily_mcq"});
    expect(state.rpc).toHaveBeenCalledTimes(1);
    expect(state.from).not.toHaveBeenCalled();
  });
});

