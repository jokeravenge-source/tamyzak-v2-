import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Banks from "./Banks";
afterEach(cleanup);

it.each([
  ["ar", "rtl", "البنوك", "الملازم", "الملخصات"],
  ["en", "ltr", "Banks", "Booklets", "Summaries"],
] as const)("routes only the two existing resources in %s", (language, dir, heading, booklets, summaries) => {
  const onSelect = vi.fn();
  const onBack = vi.fn();
  render(<Banks language={language} onBack={onBack} onSelect={onSelect} />);
  expect(screen.getByRole("main")).toHaveAttribute("dir", dir);
  expect(screen.getByRole("heading", { name: heading })).toBeVisible();
  const list = within(screen.getByRole("list"));
  expect(list.getAllByRole("button")).toHaveLength(2);
  fireEvent.click(list.getByRole("button", { name: booklets }));
  fireEvent.click(list.getByRole("button", { name: summaries }));
  expect(onSelect.mock.calls).toEqual([["malazam"], ["summaries"]]);
  fireEvent.click(screen.getByRole("button", {name: language === "ar" ? "رجوع" : "Back"}));
  expect(onBack).toHaveBeenCalledTimes(1);
  const resources = list.getAllByRole("button");
  expect(resources.map(button => button.getAttribute("data-home-tone"))).toEqual(["malazam", "continue"]);
  const icons = resources.map(button => button.querySelector("svg[data-bank-art]")!);
  expect(icons.map(icon => icon.getAttribute("data-bank-art"))).toEqual(["malazam", "summaries"]);
  expect(icons.every(icon => icon.getAttribute("aria-hidden") === "true")).toBe(true);
  const ids = icons.flatMap(icon => [...icon.querySelectorAll("[id]")].map(node => node.id));
  expect(ids).toHaveLength(8);
  expect(new Set(ids).size).toBe(ids.length);
});
