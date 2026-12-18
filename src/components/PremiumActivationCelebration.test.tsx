import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import PremiumActivationCelebration from "./PremiumActivationCelebration";

vi.mock("framer-motion", async () => {
  const React = await import("react");
  const component = (tag: "div" | "section" | "span") =>
    ({ initial, animate, transition, ...props }: Record<string, unknown>) => React.createElement(tag, props);
  return { motion: { div: component("div"), section: component("section"), span: component("span") }, useReducedMotion: () => true };
});
afterEach(cleanup);
const base = { language: "en" as const, userId: "celebration-ui-1", isPremium: false, confirmed: false, loading: false, expiresAt: "2026-12-07T10:00:00Z", subscriptionId: "sub-1" };
describe("Premium activation celebration", () => {
  it("waits for server confirmation, opens on activation, and does not replay on rerender", async () => {
    const view = render(<PremiumActivationCelebration {...base} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    view.rerender(<PremiumActivationCelebration {...base} isPremium />);
    expect(screen.queryByRole("dialog")).toBeNull();
    view.rerender(<PremiumActivationCelebration {...base} isPremium confirmed />);
    expect(await screen.findByRole("dialog", { name: "New tools unlocked!" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Let's get started" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    view.rerender(<PremiumActivationCelebration {...base} isPremium confirmed language="ar" />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("celebrates an already activated subscription on first visit and never shows admin-only access", async () => {
    const view = render(<PremiumActivationCelebration {...base} userId="celebration-ui-admin" isPremium confirmed expiresAt={null} subscriptionId={null} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    view.rerender(<PremiumActivationCelebration {...base} userId="celebration-ui-new" isPremium confirmed language="ar" />);
    expect(await screen.findByRole("dialog", { name: "انفتحت لك أدوات جديدة!" })).toBeInTheDocument();
  });
});
