import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { JoinedLounge, LOUNGE_THEMES } from "./StudyLounge";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it("switches all six themes without replacing the room participants", () => {
  const { container } = render(<JoinedLounge language="en" userId="student" roomId="room"><p>Existing participant</p></JoinedLounge>);
  const participant = screen.getByText("Existing participant");
  fireEvent.click(screen.getByRole("button", { name: /Room theme/ }));
  const choices = within(screen.getByRole("group", { name: "Choose room theme" }));
  expect(choices.getAllByRole("button")).toHaveLength(6);
  for (const theme of LOUNGE_THEMES) {
    const option = choices.getByRole("button", { name: theme.en });
    fireEvent.click(option);
    expect(option).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".tmz-lounge")).toHaveAttribute("data-room-theme", theme.id);
    expect(container.querySelector(".tmz-architectural-backdrop svg")).toHaveAttribute("data-room-scene", theme.id);
    expect(option.querySelector("svg[data-room-scene]")).toHaveAttribute("data-room-scene", theme.id);
    expect(screen.getByText("Existing participant")).toBe(participant);
  }
});

it("remembers the atmosphere for each user and room independently", () => {
  const props = { language: "en" as const, userId: "student", roomId: "room" };
  const view = render(<JoinedLounge {...props}>Participants</JoinedLounge>);
  fireEvent.click(screen.getByRole("button", { name: /Room theme/ }));
  fireEvent.click(screen.getByRole("button", { name: "Rainy day" }));
  const scene = () => view.container.querySelector(".tmz-lounge");
  expect(scene()).toHaveAttribute("data-room-theme", "rain");
  view.rerender(<JoinedLounge {...props} roomId="different">Participants</JoinedLounge>);
  expect(scene()).toHaveAttribute("data-room-theme", "sunset");
  view.rerender(<JoinedLounge {...props} userId="other">Participants</JoinedLounge>);
  expect(scene()).toHaveAttribute("data-room-theme", "sunset");
  view.rerender(<JoinedLounge {...props}>Participants</JoinedLounge>);
  expect(scene()).toHaveAttribute("data-room-theme", "rain");
});

it("falls back safely for invalid saved themes and localizes the picker", () => {
  localStorage.setItem("tmz:joined-lounge-theme:v1:student:room", "invalid");
  const { container } = render(<JoinedLounge language="ar" userId="student" roomId="room">طلاب</JoinedLounge>);
  expect(container.querySelector(".tmz-lounge")).toHaveAttribute("data-room-theme", "sunset");
  fireEvent.click(screen.getByRole("button", { name: /ثيم الغرفة/ }));
  fireEvent.click(screen.getByRole("button", { name: "إطلالة بحرية" }));
  expect(container.querySelector(".tmz-lounge")).toHaveAttribute("data-room-theme", "ocean");
});

it("renders six structurally distinct scenes, rather than one recolored backdrop", () => {
  const { container } = render(<JoinedLounge language="en" userId="student" roomId="room">Participants</JoinedLounge>);
  fireEvent.click(screen.getByRole("button", { name: /Room theme/ }));
  const scenes = Array.from(container.querySelectorAll(".tmz-theme-swatch svg[data-room-scene]"));
  expect(scenes).toHaveLength(6);
  const structures = scenes.map(scene => Array.from(scene.querySelectorAll("*")).map(node => node.tagName).join(","));
  expect(new Set(structures).size).toBe(6);
});
