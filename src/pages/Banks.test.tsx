import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Banks from "./Banks";
afterEach(cleanup);

it.each([
  ["ar", "rtl", "البنوك", "الملازم", "الملخصات"],
  ["en", "ltr", "Banks", "Booklets", "Summaries"],
] as const)("routes only the two existing resources in %s", (language, dir, heading, booklets, summaries) => {
  const onSelect = vi.fn();
  render(<Banks language={language} onBack={vi.fn()} onSelect={onSelect} />);
  expect(screen.getByRole("main")).toHaveAttribute("dir", dir);
  expect(screen.getByRole("heading", { name: heading })).toBeVisible();
  const list = within(screen.getByRole("list"));
  expect(list.getAllByRole("button")).toHaveLength(2);
  fireEvent.click(list.getByRole("button", { name: booklets }));
  fireEvent.click(list.getByRole("button", { name: summaries }));
  expect(onSelect.mock.calls).toEqual([["malazam"], ["summaries"]]);
});
