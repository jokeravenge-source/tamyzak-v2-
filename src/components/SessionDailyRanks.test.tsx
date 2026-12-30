// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SessionDailyRanks from "./SessionDailyRanks";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
const board = {
  day: "2026-12-21", ready: true, own: { place: 12, seconds: 1800 },
  leaders: [{ username: "focus_student", place: 1, seconds: 3610 }],
};
function openBoard() {
  const details = document.querySelector("details");
  if (!details) throw new Error("Missing leaderboard disclosure");
  details.open = true;
  fireEvent(details, new Event("toggle"));
}
afterEach(() => { cleanup(); rpc.mockReset(); });

describe("daily session rankings", () => {
  it("only loads after opening, and shows both the previous date and the student's own rank", async () => {
    rpc.mockResolvedValue({ data: board, error: null });
    render(<SessionDailyRanks language="ar" />);
    screen.getByText("ترتيب السشنات اليومي");
    expect(rpc).not.toHaveBeenCalled();
    openBoard();
    await screen.findByText("@focus_student");
    expect(rpc).toHaveBeenCalledWith("get_session_daily_ranks");
    expect(screen.getByText(/ترتيبك/).textContent).toContain("١٢");
    expect(screen.getByText("2026-12-21").getAttribute("datetime")).toBe("2026-12-21");
  });

  it("keeps real podium places and time for tied / nonconsecutive ranks without inventing results", async () => {
    rpc.mockResolvedValue({ data: {
      ...board,
      own: { place: 8, seconds: 530 },
      leaders: [
        { username: "first", place: 1, seconds: 7200 },
        { username: "second", place: 2, seconds: 3662 },
        { username: "third", place: 3, seconds: 2705 },
        { username: "eighth_with_a_long_name_to_wrap_on_mobile", place: 8, seconds: 530 },
      ],
    }, error: null });
    render(<SessionDailyRanks language="en" />);
    openBoard();
    const list = await screen.findByRole("list", { name: "Top visible places" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map(row => row.getAttribute("data-rank"))).toEqual(["1", "2", "3", "8"]);
    expect(rows[1]).toHaveTextContent("1 h 1 m 2 s");
    expect(rows[3]).toHaveTextContent("@eighth_with_a_long_name_to_wrap_on_mobile");
    const own = screen.getByText(/Your rank/).parentElement!;
    expect(own).toHaveTextContent("#8");
    expect(own).toHaveTextContent("8 m 50 s");
  });

  it("does not show stale results while the midnight snapshot is pending", async () => {
    rpc.mockResolvedValueOnce({ data: { ...board, ready: false, leaders: [], own: null }, error: null })
      .mockResolvedValue({ data: board, error: null });
    render(<SessionDailyRanks language="en" />);
    openBoard();
    await screen.findByText("Yesterday’s rankings aren’t ready yet.");
    expect(screen.queryByText("@focus_student")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByText("@focus_student")).toBeTruthy());
  });
});
