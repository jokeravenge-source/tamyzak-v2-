import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import HomeProgressMeter from "./HomeProgressMeter";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("uses the actual confirmed value and updates without replacing the fill element", () => {
  const { rerender } = render(<HomeProgressMeter value={3} max={12} label="Streak stars" valueText="3 of 12" tone="winter" />);
  const meter = screen.getByRole("progressbar", { name: "Streak stars" });
  const fill = meter.firstElementChild as HTMLElement;
  expect(meter).toHaveAttribute("aria-valuenow", "3");
  expect(meter).toHaveAttribute("aria-valuemax", "12");
  expect(meter).toHaveAttribute("aria-valuetext", "3 of 12");
  expect(fill.style.getPropertyValue("--home-progress")).toBe("0.25");
  rerender(<HomeProgressMeter value={9} max={12} label="Streak stars" tone="winter" />);
  expect(meter.firstElementChild).toBe(fill);
  expect(meter).toHaveAttribute("aria-valuenow", "9");
  expect(fill.style.getPropertyValue("--home-progress")).toBe("0.75");
  rerender(<HomeProgressMeter value={99} max={12} label="Streak stars" />);
  expect(meter).toHaveAttribute("aria-valuenow", "12");
  expect(fill.style.getPropertyValue("--home-progress")).toBe("1");
});

it("preserves the accessible value and disables motion immediately on a preference change", () => {
  let reduction = false;
  const listeners = new Set<() => void>();
  vi.spyOn(window, "matchMedia").mockImplementation(query => ({
    matches: reduction, media: query,
    onchange: null, addListener: vi.fn(), removeListener: vi.fn(),
    addEventListener: (_event: string, callback: () => void) => { listeners.add(callback); },
    removeEventListener: (_event: string, callback: () => void) => { listeners.delete(callback); },
    dispatchEvent: vi.fn(),
  } as MediaQueryList));
  render(<div dir="rtl"><HomeProgressMeter value={42} label="التقدّم" /></div>);
  const meter = screen.getByRole("progressbar", { name: "التقدّم" });
  expect(meter).toHaveAttribute("data-motion", "on");
  act(() => { reduction = true; listeners.forEach(listener => listener()); });
  expect(meter).toHaveAttribute("data-motion", "off");
  expect(meter).toHaveAttribute("aria-valuenow", "42");
});
