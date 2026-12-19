import { describe, expect, it } from "vitest";
import { getFeminineDressFit } from "./feminineDressFit";

describe("feminine avatar dress fit", () => {
  it("adjusts collar height and lateral center to the source sprite", () => {
    expect(getFeminineDressFit(1, "brown-dress")).toEqual({ x: 50, y: 51, width: 27.2, height: 34 });
    expect(getFeminineDressFit(13, "brown-dress").x).toBe(52);
    expect(getFeminineDressFit(16, "long-brown-dress").y).toBe(54.5);
    expect(getFeminineDressFit(15, "long-brown-dress").y).toBe(31.5);
  });

  it("keeps all catalogue hems ordered and inside the canvas", () => {
    for (let variant = 1; variant <= 16; variant++) {
      const [short, midi, long] = [
        getFeminineDressFit(variant, "brown-dress"),
        getFeminineDressFit(variant, "black-midi-dress"),
        getFeminineDressFit(variant, "long-brown-dress"),
      ];
      expect(short.y + short.height).toBeLessThan(midi.y + midi.height);
      expect(midi.y + midi.height).toBeLessThan(long.y + long.height);
      expect(long.y + long.height).toBeLessThan(97);
      expect(long.width).toBeLessThan(42);
    }
  });

  it("uses the first avatar fit for an out-of-range variant", () => {
    expect(getFeminineDressFit(999, "brown-dress")).toEqual(getFeminineDressFit(1, "brown-dress"));
  });
});
