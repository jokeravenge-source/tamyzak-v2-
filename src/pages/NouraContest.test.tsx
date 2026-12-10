import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
    status: "registration", server_now, total_questions: 20, duration_seconds: 600, display_name: "Student name",
    telegram_username: null,
  }, clockOffset: 0 });
  api.start.mockResolvedValue({ state: {
    status: "active", server_now, total_questions: 20, curriculum: "en", question_index: 0, attempt_id: "attempt",
    deadline_at: new Date(Date.now() + 600000).toISOString(), question: { prompt: "What are cells?", choices: ["Tissues", "Units of life", "Organs", "Molecules"] },
  }, clockOffset: 0 });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("requires a valid Telegram handle and a curriculum before asking the server to start", async () => {
  renderContest();
  const handle = await screen.findByLabelText("Telegram username");
  expect(handle).toBeRequired();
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
