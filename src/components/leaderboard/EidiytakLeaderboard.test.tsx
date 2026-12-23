import { render, screen, within, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { EidiytakState } from "@/lib/eidiytak";
import { EidiytakLeaderboard } from "./EidiytakLeaderboard";

vi.mock("@/components/CharacterAvatar", () => ({
  CharacterAvatar: () => <span data-testid="student-character" />,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const data: EidiytakState = {
  phase: "open", startsAt: "", endsAt: "", joined: true, seconds: 3600,
  place: 4, entrantCount: 40, tiedFirst: false,
  leaders: [
    { place: 1, name: "First", seconds: 36610, mine: false, gender: "male" },
    { place: 2, name: "Second", seconds: 20000, mine: false },
    { place: 3, name: "Third", seconds: 10000, mine: false },
    { place: 4, name: "Me", seconds: 3600, mine: true },
  ],
};

describe("EidiytakLeaderboard", () => {
  it("renders earned medals, actual study time, initials and remaining places", () => {
    const onRefresh = vi.fn();
    render(<EidiytakLeaderboard language="en" data={data} refreshing={false} onRefresh={onRefresh} />);
    const podium = screen.getByRole("list", { name: "Top three students" });
    expect(within(podium).getAllByRole("listitem").map(item => item.getAttribute("data-place"))).toEqual(["1", "2", "3"]);
    expect(within(podium).getByText("10:10:10")).toBeTruthy();
    expect(within(podium).getByText("F")).toBeTruthy();
    expect(within(podium).getByText("S")).toBeTruthy();
    expect(within(podium).getByText("T")).toBeTruthy();
    expect(screen.queryByTestId("student-character")).toBeNull();
    const standings = screen.getByRole("list", { name: "Standings" });
    expect(within(standings).getByText("Me")).toBeTruthy();
    expect(within(standings).getByText("M")).toBeTruthy();
    expect(within(standings).getByRole("listitem").getAttribute("aria-current")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Refresh leaderboard" }));
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it("shows the first letter in the original language and handles missing names", () => {
    const leaders = [
      { place: 1, name: "  زهراء أحمد  ", seconds: 3600, mine: false, gender: "female" as const },
      { place: 2, name: "  ", seconds: 1800, mine: false },
      { place: 3, name: null, seconds: 60, mine: false },
    ];
    render(<EidiytakLeaderboard language="ar" data={{...data, leaders}} refreshing={false} onRefresh={() => {}} />);
    const podium = screen.getByRole("list", { name: "الطلاب الثلاثة الأوائل" });
    expect(within(podium).getByText("ز")).toBeTruthy();
    expect(within(podium).getAllByText("ط")).toHaveLength(2);
    expect(screen.queryByTestId("student-character")).toBeNull();
  });

  it("keeps physical podium LTR while the Arabic board is RTL", () => {
    render(<EidiytakLeaderboard language="ar" data={data} refreshing={false} onRefresh={() => {}} />);
    expect(screen.getByRole("region", { name: "المتصدرون" }).getAttribute("dir")).toBe("rtl");
    expect(screen.getByRole("list", { name: "الطلاب الثلاثة الأوائل" }).getAttribute("dir")).toBe("ltr");
  });

  it("shows tied ranks without singling out a winner, and the empty state", () => {
    const { rerender } = render(<EidiytakLeaderboard language="en" data={{ ...data, tiedFirst: true }} refreshing={false} onRefresh={() => {}} />);
    expect(screen.queryByRole("list", { name: "Top three students" })).toBeNull();
    expect(within(screen.getByRole("list", { name: "Standings" })).getAllByRole("listitem")).toHaveLength(4);
    rerender(<EidiytakLeaderboard language="en" data={{ ...data, leaders: [] }} refreshing={true} onRefresh={() => {}} />);
    expect(screen.getByText("No study time has been scored yet.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Refresh leaderboard" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
