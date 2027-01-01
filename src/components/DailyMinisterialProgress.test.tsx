import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, it, expect, vi } from "vitest";
import DailyMinisterialProgress from "./DailyMinisterialProgress";

const mock = vi.hoisted(() => ({ count: vi.fn(), userId: "student" as string | null }));
vi.mock("@/lib/ministerialDailyProgress", () => ({ loadDailyMinisterialSolvedCount: mock.count }));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => ({ userId: mock.userId }) }));
beforeEach(() => { mock.count.mockReset(); mock.userId = "student"; });

describe("Daily ministerial progress", () => {
  it("renders the real count in the student's language without depending on AI", async () => {
    mock.count.mockResolvedValue({total:7, good:5, needs_review:2});
    const view = render(<DailyMinisterialProgress language="en" refreshKey={false} />);
    const card = screen.getByRole("region", { name: "Ministerial questions solved today" });
    expect(await within(card).findByText("7")).toBeVisible();
    view.rerender(<DailyMinisterialProgress language="ar" refreshKey={false} />);
    expect(screen.getByRole("region", { name: "الأسئلة الوزارية اللي حلّيتها اليوم" })).toHaveTextContent("٧");
  });
  it("distinguishes empty and unavailable; refreshes after a successful recorded answer", async () => {
    mock.count.mockResolvedValueOnce({total:0,good:0,needs_review:0}).mockResolvedValueOnce({total:2,good:1,needs_review:1}).mockResolvedValueOnce(null);
    const view = render(<DailyMinisterialProgress language="en" refreshKey={false} />);
    expect(await screen.findByText("0")).toBeVisible();
    fireEvent(window, new Event("app:progress-updated"));
    expect(await screen.findByText("2")).toBeVisible();
    view.rerender(<DailyMinisterialProgress language="en" refreshKey />);
    expect(await screen.findByText("Could not load the count right now.")).toBeVisible();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });
  it("does not show a previous user's count after account changes", async () => {
    mock.count.mockResolvedValueOnce({total:99,good:70,needs_review:29});
    const view = render(<DailyMinisterialProgress language="en" refreshKey={false} />);
    expect(await screen.findByText("99")).toBeVisible();
    mock.userId = "other";
    mock.count.mockResolvedValueOnce({total:3,good:2,needs_review:1});
    view.rerender(<DailyMinisterialProgress language="en" refreshKey={false} />);
    expect(screen.queryByText("99")).not.toBeInTheDocument();
    expect(await screen.findByText("3")).toBeVisible();
    mock.userId = null;
    view.rerender(<DailyMinisterialProgress language="en" refreshKey={false} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
