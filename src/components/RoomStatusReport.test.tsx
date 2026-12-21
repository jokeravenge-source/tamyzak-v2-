import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RoomStatusReport from "./RoomStatusReport";
import type { RoomStatusRow } from "@/lib/roomStatusReport";

afterEach(cleanup);
const snapshot = { key: "room", updatedAt: Date.now(), failed: false };
const rows: RoomStatusRow[] = [
  { userId: "a", name: "Ali", status: "focus", seconds: 75, subject: "math", mission: "Chapter 2" },
  { userId: "b", name: "Sara", status: "break", seconds: 30 },
  { userId: "c", name: "Zahra", status: "unknown", seconds: null },
];

describe("room status panel", () => {
  it("shows every status count and opens a filtered, searchable report", () => {
    const onProfile = vi.fn();
    render(<RoomStatusReport language="en" rows={rows} fresh snapshot={snapshot} onProfile={onProfile} />);
    expect(screen.getByRole("button", { name: /All members 3/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Focusing 1/ }));
    expect(screen.getByRole("button", { name: /Ali/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sara/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /All members 3/ }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Sara" } });
    expect(screen.getByRole("button", { name: /Sara/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Sara/ }));
    expect(onProfile).toHaveBeenCalledWith("b");
    expect(screen.queryByRole("button", { name: /Ali/ })).not.toBeInTheDocument();
  });
  it("shows Arabic direction, no invented counts during loading, and a failed state", () => {
    const { rerender } = render(<RoomStatusReport language="ar" rows={[]} fresh={false} snapshot={null} onProfile={vi.fn()} />);
    const region = screen.getByRole("region", { name: "تقرير حالة الغرفة" });
    expect(region).toHaveAttribute("dir", "rtl");
    expect(within(region).getByText("جارٍ التحديث…")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /تقرير حالة الغرفة/ }));
    expect(screen.getByText("جارٍ تحميل حالة الأعضاء…")).toBeInTheDocument();
    rerender(<RoomStatusReport language="ar" rows={[]} fresh={false} snapshot={{ key: "room", updatedAt: null, failed: true }} onProfile={vi.fn()} />);
    expect(screen.getByText("تعذر تأكيد حالة الغرفة. بانتظار الاتصال.")).toBeInTheDocument();
  });
  it("counts members beyond the first page and updates the expanded report", () => {
    const roster: RoomStatusRow[] = Array.from({ length: 63 }, (_, i) => ({ userId: String(i), name: "Student " + i, status: "focus", seconds: 20 }));
    const { rerender } = render(<RoomStatusReport language="en" rows={roster} fresh snapshot={snapshot} onProfile={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Focusing 63/ }));
    expect(screen.getAllByRole("listitem")).toHaveLength(30);
    fireEvent.click(screen.getByRole("button", { name: /Show more/ }));
    expect(screen.getAllByRole("listitem")).toHaveLength(60);
    rerender(<RoomStatusReport language="en" rows={roster.map(row => ({ ...row, status: "unknown", seconds: null }))} fresh={false} snapshot={snapshot} onProfile={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Unconfirmed 63/ })).toBeInTheDocument();
    expect(screen.getByText("No matching members.")).toBeInTheDocument();
  });
});
