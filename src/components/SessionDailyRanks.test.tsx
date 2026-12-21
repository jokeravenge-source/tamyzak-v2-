// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
