import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GalaxyShop } from "./GalaxyShop";
import type { GalaxyWorld } from "./repository";

const world: GalaxyWorld = {
  biome: "azure", seed: 1, studySeconds: 0, studyDays: 0, items: [], placements: {},
};

describe("Galaxy decoration placement", () => {
  it("spends credits only when the player confirms a decoration preview", () => {
    const onPreviewDecor = vi.fn();
    const onAction = vi.fn();
    const props = {
      state: { lifetime: 100, balance: 100, spent: 0, revision: 4, upgrades: {}, decor: {} },
      world, language: "en" as const, busy: false, selectedSlot: 2,
      onPreviewDecor, onAction, onSelectSlot: vi.fn(),
    };
    const view = render(<GalaxyShop {...props} previewDecor={null} />);
    fireEvent.click(screen.getByRole("button", { name: /Copper lantern/ }));
    expect(onPreviewDecor).toHaveBeenCalledWith("lamp");
    expect(onAction).not.toHaveBeenCalled();

    view.rerender(<GalaxyShop {...props} previewDecor="lamp" />);
    fireEvent.click(screen.getByRole("button", { name: /Buy & place/ }));
    expect(onAction).toHaveBeenCalledWith({ action: "decorate", item: "lamp", slot: 2, revision: 4 });

    view.rerender(<GalaxyShop {...props} previewDecor="plaza" />);
    expect(screen.getByRole("button", { name: /Buy & place/ })).toBeDisabled();
  });

  it("previews a selected map spot before moving an existing decoration", () => {
    const onAction = vi.fn();
    const { container } = render(<GalaxyShop
      state={{ lifetime: 200, balance: 110, spent: 90, revision: 7, upgrades: {}, decor: { 2: { item: "lamp", rotation: 1 } } }}
      world={world} language="en" busy={false} selectedSlot={2} onSelectSlot={vi.fn()}
      previewDecor={null} onPreviewDecor={vi.fn()} onAction={onAction} />);
    fireEvent.click(screen.getByRole("button", { name: "Move" }));
    expect(screen.getByRole("button", { name: "Confirm move" })).toBeDisabled();

    const map = screen.getByRole("img", { name: "Decoration site map" });
    vi.spyOn(map, "getBoundingClientRect").mockReturnValue({
      x: 0, y: 0, top: 0, left: 0, right: 350, bottom: 280, width: 350, height: 280, toJSON: () => ({}),
    });
    // Site 24 is at (11, -4) in island coordinates.
    fireEvent.click(map, { clientX: 252, clientY: 112 });
    expect(screen.getByRole("combobox", { name: "Move destination" })).toHaveValue("24");
    expect(container.querySelector('[data-decor-site="24"]')).toHaveAttribute("data-state", "preview");
    expect(container.querySelector('[data-decor-site="2"]')).toHaveAttribute("data-state", "placed");
    expect(onAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Confirm move" }));
    expect(onAction).toHaveBeenCalledWith({ action: "move", slot: 2, target: 24, revision: 7 });
  });
});
