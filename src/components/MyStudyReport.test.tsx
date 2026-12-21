import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MyStudyReport from "./MyStudyReport";
import type { StudyReportRow } from "@/lib/myStudyReport";

const backend = vi.hoisted(() => ({
  load: vi.fn(),
  session: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: backend.session },
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        gt: () => query,
        order: () => query,
        limit: () => query,
        then: (resolve: (value: unknown) => void) => backend.load().then(resolve),
      };
      return query;
    },
  },
}));

function session(id: string, date: string, seconds: number, flight = false, subject: string | null = "physics"): StudyReportRow {
  return {
    id, subject, created_at: date, duration_seconds: seconds,
    study_periods: null, flight_credit_id: flight ? id : null,
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-21T21:15:00Z"));
  backend.session.mockResolvedValue({ data: { session: { user: { id: "student" } } }, error: null });
  backend.load.mockReset().mockResolvedValue({ data: [], error: null });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("session report periods", () => {
  it("shows a short weekly report and switches to Baghdad today without another fetch", async () => {
    backend.load.mockResolvedValueOnce({ data: [
      session("a", "2026-11-25T17:00:00Z", 3600, false, "chemistry"),
      session("b", "2026-12-19T20:00:00Z", 2700),
      session("c", "2026-12-21T21:12:00Z", 600, true, null),
    ], error: null });
    render(<MyStudyReport language="en" userId="student" onBack={vi.fn()} />);
    const summary = await screen.findByRole("region", { name: "Study time" });
    const diary = screen.getByRole("region", { name: "Daily activity" });
    expect(within(summary).getByText("55 min")).toBeVisible();
    const subjects = screen.getByRole("region", { name: "Study time by subject" });
    expect(within(subjects).getAllByRole("listitem").map(item => item.textContent)).toEqual(["Physics45 min", "General study10 min"]);
    expect(within(subjects).queryByText("Chemistry")).not.toBeInTheDocument();
    expect(within(diary).getAllByRole("listitem")).toHaveLength(2);
    expect(within(diary).getByText("Flights")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show days without study" }));
    expect(within(diary).getAllByRole("listitem")).toHaveLength(7);

    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getByRole("button", { name: "Today" })).toHaveAttribute("aria-pressed", "true");
    expect(within(summary).getByText("10 min")).toBeVisible();
    expect(within(subjects).getAllByRole("listitem").map(item => item.textContent)).toEqual(["General study10 min"]);
    expect(within(diary).getAllByRole("listitem")).toHaveLength(1);
    expect(within(diary).getByText(/Dec 22/)).toBeVisible();
    expect(backend.load).toHaveBeenCalledTimes(2);
  });

  it("navigates months only within the available report range in Arabic", async () => {
    backend.load.mockResolvedValueOnce({ data: [
      session("a", "2026-11-25T17:00:00Z", 3600, false, "chemistry"),
      session("b", "2026-12-19T20:00:00Z", 2700),
    ], error: null });
    render(<MyStudyReport language="ar" userId="student" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "الشهر" }));
    const older = screen.getByRole("button", { name: "الشهر السابق" });
    const newer = screen.getByRole("button", { name: "الشهر التالي" });
    expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
    expect(newer).toBeDisabled();
    fireEvent.click(older);
    expect(older).toBeDisabled();
    expect(newer).toBeEnabled();
    expect(screen.getByText(/^تشرين الثاني [0-9٠-٩]+$/)).toBeVisible();
    const subjects = screen.getByRole("region", { name: "وقت الدراسة حسب المادة" });
    expect(within(subjects).getByText("الكيمياء")).toBeVisible();
    expect(within(subjects).queryByText("الفيزياء")).not.toBeInTheDocument();
    fireEvent.click(newer);
    expect(screen.getByText(/^كانون الأول [0-9٠-٩]+$/)).toBeVisible();
    expect(within(subjects).getByText("الفيزياء")).toBeVisible();
    expect(within(subjects).queryByText("الكيمياء")).not.toBeInTheDocument();
  });

  it("offers a retry for a failed load and gives a useful empty state", async () => {
    backend.load.mockResolvedValueOnce({ data: null, error: new Error("offline") });
    render(<MyStudyReport language="en" userId="student" onBack={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Your first saved session will appear here.")).toBeVisible();
  });
});
