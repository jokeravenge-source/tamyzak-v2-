import { describe, expect, it } from "vitest";
import type { CharacterTraits, CharacterVariant } from "@/components/CharacterAvatar";
import { getAccessoryPlacement, getCabinReaderFit, getHouseStageFit, getCharacterPenGrip, getCharacterSighPosition } from "./characterAccessoryFit";
import { characterHats, type CharacterHat } from "./characterHats";
import { getPixelCharacterOptions } from "./pixelCharacters";

describe("airplane character fitting", () => {
  for (const gender of ["male", "female"] as const) {
    it(`centers each ${gender} reader at the collar above the book, including tall hats`, () => {
      const regular = Array.from({ length: gender === "male" ? 11 : 16 }, (_, i) => i + 1);
      const variants = [...regular, gender === "male" ? 17 : 18, ...getPixelCharacterOptions(gender).map(p => p.variant), 29];
      for (const id of variants) {
        for (const hat of [null, ...Object.keys(characterHats) as CharacterHat[]]) {
          const traits: Partial<CharacterTraits> = {
            variant: id as CharacterVariant, hat, champagneGownUnlocked: true, spaceCrownUnlocked: true,
          };
          const { x, y, size } = getCabinReaderFit(gender, traits);
          const collar = getAccessoryPlacement(gender, traits, "gold-chain");
          expect(size).toBeGreaterThan(100);
          expect(x + parseFloat(collar.left) * size / 100).toBeCloseTo(95);
          expect(y + parseFloat(collar.top) * size / 100).toBeCloseTo(94);
        }
      }
    });
  }

  it("reserves clearance above and beside a raised, rotated hat without mutating its saved fit", () => {
    const elf = { x: -20, y: -20, scale: 150, rotation: 30 };
    const traits = { variant: 6, hat: "elf", accessoryFits: { "female:6": { elf } } } as const;
    const frame = getCabinReaderFit("female", traits);
    const item = getAccessoryPlacement("female", traits, "elf");
    const w = item.width * frame.size / 100;
    const h = w * 252 / 320;
    const top = frame.y + parseFloat(item.top) * frame.size / 100;
    expect(top - h * .81 * Math.cos(Math.PI / 6) - w / 4).toBeGreaterThan(-21);
    expect(frame.size).toBeLessThan(getCabinReaderFit("female", { variant: 6 }).size);
    expect(elf).toEqual({ x: -20, y: -20, scale: 150, rotation: 30 });
  });

  it("uses the visible fallback and supplies landmarks for Mustafa's study poses", () => {
    expect(getCabinReaderFit("female", { variant: 18 })).toEqual(getCabinReaderFit("female"));
    expect(getCabinReaderFit("male", { variant: 29 })).toEqual(getCabinReaderFit("male"));
    expect(getCharacterSighPosition("female", 29).top).toBe("54%");
    expect(getCharacterPenGrip("male", 29).top).toBe("66.5%");
  });
});

describe("House Cup stage", () => {
  it("fits the visible portrait to the platform instead of aligning its transparent margin", () => {
    const full = getHouseStageFit("male", { variant: 1 });
    const short = getHouseStageFit("female", { variant: 12 });
    expect(full.feet).toBe(100);
    expect(short.feet).toBe(86.3);
    expect(short.width).toBeGreaterThan(full.width);
    expect(short.width * (short.feet - 13) / 100).toBeCloseTo(55);
    expect(getHouseStageFit("male", { variant: 29 })).toEqual(full);
    expect(getHouseStageFit("male", { variant: 29, spaceCrownUnlocked: true }).feet).toBe(90);
  });

  it("keeps the hat below the crest even at the landing overshoot", () => {
    const traits = { variant: 6, hat: "elf", accessoryFits: {
      "female:6": { elf: { x: 12, y: -16, scale: 135, rotation: 30 } },
    } } as const;
    const hat = getAccessoryPlacement("female", traits, "elf");
    const frame = getHouseStageFit("female", traits);
    const rise = hat.width * (252 / 320 * .81 * Math.cos(Math.PI / 6) + .25);
    const height = frame.width * (frame.feet - parseFloat(hat.top) + rise) / 100;
    expect(83.1 - height * 1.04).toBeGreaterThan(24);
    expect(frame.width).toBeLessThan(getHouseStageFit("female", { variant: 6 }).width);
  });
});
