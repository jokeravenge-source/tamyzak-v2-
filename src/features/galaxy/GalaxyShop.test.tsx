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
});
