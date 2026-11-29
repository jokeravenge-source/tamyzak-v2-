import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AhmedNadawiContest from "./AhmedNadawiContest";
import { AHMED_CONTEST_START, AHMED_CONTEST_END } from "@/lib/ahmedNadawiContestApi";
const mock = vi.hoisted(() => ({ now: 0, start: vi.fn(), selected: null as "ar" | "en" | null }));
vi.mock("@/hooks/useTimedAhmedNadawiContest", () => ({
  useTimedAhmedNadawiContest: (curriculum: "ar" | "en" | null) => {
    mock.selected = curriculum;
    return { state: { status: "not_started", server_now: new Date(mock.now).toISOString() }, pending: false, seconds: 0, elapsed: 0, serverNow: mock.now, error: "", start: mock.start, refresh: vi.fn(), restart: vi.fn() };
  },
}));
beforeEach(() => { mock.now = AHMED_CONTEST_START - 2000; mock.start.mockReset(); });
afterEach(cleanup);
it("requires explicit curriculum selection and unlocks at the fixed Baghdad opening", () => {
  const view = render(<AhmedNadawiContest language="en" />);
  expect(mock.selected).toBeNull();
  expect(screen.getByRole("timer")).toHaveTextContent("00:00:02");
  fireEvent.click(screen.getByRole("button", { name: "English curriculum" }));
  expect(mock.selected).toBe("en");
  expect(screen.getByRole("button", { name: "Waiting for opening" })).toBeDisabled();
  mock.now = AHMED_CONTEST_START;
  view.rerender(<AhmedNadawiContest language="en" />);
  expect(screen.queryByRole("timer")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Start challenge" }));
  expect(mock.start).toHaveBeenCalledTimes(1);
});
it("never defaults the question language and leaves admin tests open before release", () => {
  render(<AhmedNadawiContest language="en" adminTest />);
  expect(screen.queryByRole("timer")).toBeNull();
  expect(screen.getByRole("button", { name: "Choose a curriculum first" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "المنهج العربي" }));
  expect(mock.selected).toBe("ar");
  fireEvent.click(screen.getByRole("button", { name: "Start test" }));
  expect(mock.start).toHaveBeenCalledTimes(1);
});

it("closes student entry at the requested cutoff but leaves isolated admin previews available", () => {
  mock.now = AHMED_CONTEST_END;
  const view = render(<AhmedNadawiContest language="en" />);
  expect(screen.getByText("Competition ended")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Start challenge" })).toBeNull();
  expect(screen.queryByRole("button", { name: "English curriculum" })).toBeNull();
  expect(mock.start).not.toHaveBeenCalled();
  view.rerender(<AhmedNadawiContest language="en" adminTest />);
  fireEvent.click(screen.getByRole("button", { name: "English curriculum" }));
  fireEvent.click(screen.getByRole("button", { name: "Start test" }));
  expect(mock.start).toHaveBeenCalledTimes(1);
});
