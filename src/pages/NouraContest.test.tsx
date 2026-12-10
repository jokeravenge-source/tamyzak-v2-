import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import NouraContest from "./NouraContest";

const api = vi.hoisted(() => ({ state: vi.fn(), start: vi.fn(), answer: vi.fn(), leaderboard: vi.fn() }));
vi.mock("@/lib/nouraContestApi", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/nouraContestApi")>(),
  getNouraContestState: api.state, startNouraContest: api.start, submitNouraContestAnswer: api.answer,
  getNouraContestRankings: api.leaderboard,
}));

function renderContest() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0, retry: false } } });
  return render(<QueryClientProvider client={client}><NouraContest userId="student" language="en" onBack={vi.fn()} /></QueryClientProvider>);
}

beforeEach(() => {
  const server_now = new Date().toISOString();
  api.state.mockResolvedValue({ state: {
    status: "registration", server_now, total_questions: 20, duration_seconds: 1200, seconds_per_question: 60, display_name: "Student name",
    telegram_username: null,
  }, clockOffset: 0 });
  api.start.mockResolvedValue({ state: {
    status: "active", server_now, total_questions: 20, curriculum: "en", question_index: 0, attempt_id: "attempt", seconds_per_question: 60,
    deadline_at: new Date(Date.now() + 60000).toISOString(), question: { prompt: "What are cells?", choices: ["Tissues", "Units of life", "Organs", "Molecules"] },
  }, clockOffset: 0 });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("requires a valid Telegram handle and a curriculum before asking the server to start", async () => {
  renderContest();
  const handle = await screen.findByLabelText("Telegram username");
  expect(handle).toBeRequired();
  expect(screen.getByText(/60 seconds per question/)).toBeVisible();
  expect(screen.queryByText(/nadia al-nuaimi/i)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: "English" }));
  fireEvent.change(handle, { target: { value: "t.me/student" } });
  fireEvent.click(screen.getByRole("button", { name: "Register and start" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid Telegram username");
  expect(api.start).not.toHaveBeenCalled();
  expect(screen.queryByText("What are cells?")).not.toBeInTheDocument();

  fireEvent.change(handle, { target: { value: "@student_01" } });
  fireEvent.click(screen.getByRole("button", { name: "Register and start" }));
  expect(await screen.findByText("What are cells?")).toBeVisible();
  expect(api.start).toHaveBeenCalledExactlyOnceWith({ name: "Student name", telegram: "@student_01", curriculum: "en" });

  const now = new Date().toISOString();
  api.answer.mockResolvedValue({ state: {
    status: "completed", server_now: now, total_questions: 20, curriculum: "en", attempt_id: "attempt", timed_out: false, score: 20, elapsed_ms: 1275,
  }, clockOffset: 0 });
  fireEvent.click(screen.getByRole("button", { name: "Units of life" }));
  fireEvent.click(screen.getByRole("button", { name: "Submit answer" }));
  expect(await screen.findByText("Your result is saved")).toBeVisible();
  expect(api.answer).toHaveBeenCalledExactlyOnceWith("attempt", 0, 1);
});

it("loads the next question after its own minute expires without submitting a choice", async () => {
  vi.useFakeTimers();
  try {
    const startTime = Date.now();
    const state = { status: "active", total_questions: 20, curriculum: "en", attempt_id: "attempt", seconds_per_question: 60 };
    api.state.mockResolvedValueOnce({ state: {
      ...state, server_now: new Date(startTime).toISOString(), deadline_at: new Date(startTime + 60000).toISOString(),
      question_index: 0, question: { prompt: "First question", choices: ["One", "Two", "Three", "Four"] },
    }, clockOffset: 0 });
    api.state.mockImplementationOnce(async () => ({ state: {
      ...state, server_now: new Date().toISOString(), deadline_at: new Date(startTime + 120000).toISOString(),
      question_index: 1, question: { prompt: "Second question", choices: ["A", "B", "C", "D"] },
    }, clockOffset: 0 }));

    renderContest();
    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    expect(screen.getByRole("timer")).toHaveTextContent("01:00");
    expect(screen.getByText("First question")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "One" }));

    await act(async () => { await vi.advanceTimersByTimeAsync(60500); });
    expect(screen.getByText("Second question")).toBeVisible();
    expect(screen.getByRole("timer")).toHaveTextContent("01:00");
    expect(screen.getByRole("button", { name: "Submit answer" })).toBeDisabled();
    expect(api.answer).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

it("shows both languages on a single leaderboard", async () => {
  api.leaderboard.mockResolvedValue([
    { place: 1, display_name: "AR entrant", curriculum: "ar", score: 20, elapsed_ms: 140000, is_me: false },
    { place: 2, display_name: "EN entrant", curriculum: "en", score: 19, elapsed_ms: 130000, is_me: true },
  ]);
  renderContest();
  await screen.findByLabelText("Telegram username");
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Combined standings" }), { button: 0, ctrlKey: false });
  const table = await screen.findByRole("table");
  expect(within(table).getByText("AR entrant")).toBeVisible();
  expect(within(table).getByText("EN entrant")).toBeVisible();
  expect(within(table).getByText("Arabic")).toBeVisible();
  expect(within(table).getByText("English")).toBeVisible();
  await waitFor(() => expect(api.leaderboard).toHaveBeenCalledOnce());
});

it("shows the Chapter 2 closing time in Baghdad and refreshes an idle registration when the contest ends", async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-12-11T17:29:50Z"));
    const round = { closes_at: "2026-12-11T17:30:00Z", total_questions: 20 };
    api.state.mockResolvedValueOnce({ state: {
      ...round, status: "registration", server_now: new Date().toISOString(),
      duration_seconds: 1200, seconds_per_question: 60, display_name: "Student name", telegram_username: null,
    }, clockOffset: 0 });
    api.state.mockImplementationOnce(async () => ({ state: {
      ...round, status: "closed", server_now: new Date().toISOString(),
    }, clockOffset: 0 }));

    renderContest();
    await act(async () => { await vi.advanceTimersByTimeAsync(250); });
    expect(screen.getByText("Biology · Chapter 2 · Tissues")).toBeVisible();
    expect(screen.getByText(/8:30\s*PM/)).toBeVisible();
    expect(screen.getByLabelText("Telegram username")).toBeVisible();

    await act(async () => { await vi.advanceTimersByTimeAsync(11000); });
    expect(screen.getByRole("heading", { name: "Competition closed" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Register and start" })).not.toBeInTheDocument();
    expect(api.start).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
