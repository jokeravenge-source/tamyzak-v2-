import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import YearRecapWelcome from "./YearRecapWelcome";

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("year recap welcome", () => {
  it("automatically opens on the student's first Home visit and stays dismissed after remount", () => {
    const onOpen = vi.fn();
    const welcome = <YearRecapWelcome userId="first" language="ar" onOpen={onOpen} />;
    const firstVisit = render(welcome);

    expect(screen.getByRole("dialog").getAttribute("dir")).toBe("rtl");
    expect(document.activeElement).toBe(screen.getByRole("heading"));
    fireEvent.click(screen.getByRole("button", { name: "بعدين" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    firstVisit.unmount();

    render(welcome);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /رحلتك مع تميّزك/ }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it("opens independently for another account and starts its recap from the primary action", () => {
    const onOpen = vi.fn();
    const first = render(<YearRecapWelcome userId="first" language="ar" onOpen={onOpen} />);
    first.unmount();

    render(<YearRecapWelcome userId="second" language="en" onOpen={onOpen} />);
    expect(screen.getByRole("dialog").getAttribute("dir")).toBe("ltr");
    fireEvent.click(screen.getByRole("button", { name: "See my year" }));
    expect(onOpen).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
