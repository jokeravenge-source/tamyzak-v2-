import { describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import PhysicsBookDiagram from "./PhysicsBookDiagram";
import { BOOK_DIAGRAMS } from "../data/interactivePhysicsBook";
describe("interactive physics textbook figures", () => {
  for (const figure of BOOK_DIAGRAMS) {
    it("renders and reacts to controls: figure " + figure.id, () => {
      try {
        const { container, getByRole, queryAllByRole } = render(<PhysicsBookDiagram figure={figure} language="en" />);
        expect(getByRole("img").getAttribute("aria-label")).toBe(figure.en);
        const before = container.innerHTML;
        const sliders = queryAllByRole("slider") as HTMLInputElement[];
        if (sliders.length) {
          const input = sliders[0];
          fireEvent.change(input, { target: { value: input.value === input.max ? input.min : input.max } });
        } else {
          const buttons = queryAllByRole("button");
          expect(buttons.length).toBeGreaterThan(0);
          fireEvent.click(buttons.find(b => b.getAttribute("aria-pressed") === "false") ?? buttons[0]);
        }
        expect(container.innerHTML).not.toEqual(before);
      } finally { cleanup(); }
    });
  }
});
