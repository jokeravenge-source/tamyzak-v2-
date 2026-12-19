import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import WinterOutfitPicker from "./WinterOutfitPicker";

afterEach(cleanup);

it.each([
  { language: "ar", dir: "rtl", legend: "ملابس الشخصية", dress: "الفستان البني الطويل", winter: "كنزة الثلج" },
  { language: "en", dir: "ltr", legend: "Character outfits", dress: "Long brown dress", winter: "Snow sweater" },
] as const)("keeps the $language dress label outside its decorative art frame and keeps two columns on mobile", ({ language, dir, legend, dress, winter }) => {
  render(<WinterOutfitPicker language={language} value="long-brown-dress" onChange={vi.fn()} />);
  const picker = screen.getByRole("group", { name: legend });
  expect(picker).toHaveAttribute("dir", dir);
  const selected = within(picker).getByRole("button", { name: dress, exact: true });
  expect(selected).toHaveAttribute("aria-pressed", "true");
  expect(selected.parentElement).toHaveClass("grid-cols-2");
  const [preview, label] = Array.from(selected.children);
  expect(preview).toHaveAttribute("aria-hidden", "true");
  expect(preview).toHaveClass("relative", "h-11", "w-12", "shrink-0", "overflow-hidden");
  expect(preview.firstElementChild).toHaveClass("absolute", "inset-0.5");
  expect(preview.querySelector("img")).toHaveAttribute("alt", "");
  expect(label).toBeVisible();
  expect(label).toHaveTextContent(dress);
  expect(label).toHaveClass("break-words");
  expect(preview.contains(label)).toBe(false);
  expect(within(picker).getByRole("button", { name: winter, exact: true })).toBeVisible();
});

it("continues to save actual outfit selections, and prevents duplicate taps during save", async () => {
  let resolveSave: (() => void) | undefined;
  const save = vi.fn(() => new Promise<void>(resolve => { resolveSave = resolve; }));
  const view = render(<WinterOutfitPicker language="en" value={null} onChange={save} />);
  const old = screen.getByRole("button", { name: "Match the theme" });
  const dress = screen.getByRole("button", { name: "Brown dress", exact: true });
  fireEvent.click(old);
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(dress);
  expect(save).toHaveBeenCalledExactlyOnceWith("brown-dress");
  expect(dress).toBeDisabled();
  await act(async () => { resolveSave?.(); });
  expect(dress).toBeEnabled();
  view.rerender(<WinterOutfitPicker language="en" value="brown-dress" onChange={save} />);
  expect(dress).toHaveAttribute("aria-pressed", "true");
});
