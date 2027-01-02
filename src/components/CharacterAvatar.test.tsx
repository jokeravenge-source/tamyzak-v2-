import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CharacterAvatar, FEMALE_VARIANTS, MALE_VARIANTS, getSelectableCharacterOptions } from "./CharacterAvatar";
import koki from "@/assets/character-koki.png";
import samar from "@/assets/character-samar.webp";
import { SPACE_CROWN_VARIANT, spaceCrownArt } from "@/lib/spaceCrownCharacter";

afterEach(cleanup);

it.each(["male", "female"] as const)("renders Mustafa for %s only with the saved entitlement", (gender) => {
  const { rerender } = render(<CharacterAvatar gender={gender} traits={{ variant: SPACE_CROWN_VARIANT }} />);
  expect(screen.queryByRole("img", { name: "Mustafa" })).not.toBeInTheDocument();
  expect(getSelectableCharacterOptions(gender).map(({ variant }) => variant)).not.toContain(SPACE_CROWN_VARIANT);
  rerender(<CharacterAvatar gender={gender} traits={{ variant: SPACE_CROWN_VARIANT, spaceCrownUnlocked: true }} />);
  expect(screen.getByRole("img", { name: "Mustafa" })).toHaveAttribute("src", spaceCrownArt);
});

it("renders the saved Koki image across shared avatar consumers, outside the free catalog", () => {
  render(<CharacterAvatar gender="female" traits={{ variant: 16 }} />);
  expect(screen.getByRole("img")).toHaveAttribute("src", koki);
  expect(FEMALE_VARIANTS).not.toContain(koki);
  expect(MALE_VARIANTS).not.toContain(koki);
});

it("preserves existing female variants", () => {
  render(<CharacterAvatar gender="female" traits={{ variant: 15 }} />);
  expect(screen.getByRole("img")).toHaveAttribute("src", FEMALE_VARIANTS[14]);
});

it("uses the updated Samar artwork and aligns accessories to the saved variant", () => {
  const traits = {
    variant: 17,
    accessory: "glasses",
    accessoryFits: { "male:17": { glasses: { x: 2, y: -1, scale: 100, rotation: 0 } } },
  } as const;
  const { container } = render(<CharacterAvatar gender="male" traits={traits} reading />);
  expect(screen.getByRole("img", { name: "Samar character avatar" })).toHaveAttribute("src", samar);
  expect(MALE_VARIANTS).not.toContain(samar);
  expect(container.querySelector('[data-avatar-accessory="glasses"]')).toHaveStyle({ left: "55%", top: "28%", width: "24%" });
  expect(container.querySelector(".character-avatar__book")).toBeInTheDocument();
});

it("fits rectangular art, compact faces, and Koki independently at all display sizes", () => {
  const traits = {
    accessory: "glasses", hat: "red-cap",
    accessoryFits: { "female:16": { glasses: { x: 3, y: -2, scale: 120, rotation: 10 } } },
  } as const;
  const { container, rerender } = render(<CharacterAvatar gender="female" traits={{ ...traits, variant: 16 }} size={42} />);
  const glasses = () => container.querySelector('[data-avatar-accessory="glasses"]');
  expect(glasses()).toHaveStyle({ left: "53%", top: "40%", width: "36%", transform: "translate(-50%, -60%) rotate(10deg)" });
  rerender(<CharacterAvatar gender="female" traits={{ ...traits, variant: 16 }} size={218} />);
  expect(glasses()).toHaveStyle({ left: "53%", top: "40%", width: "36%" });
  rerender(<CharacterAvatar gender="female" traits={{ ...traits, variant: 15 }} />);
  expect(glasses()).toHaveStyle({ left: "50%", top: "20%", width: "24%" });
  rerender(<CharacterAvatar gender="male" traits={{ ...traits, variant: 8 }} />);
  expect(glasses()).toHaveStyle({ top: "23%", width: "23%" });
});

it("keeps original covered hands in front of all fitted feminine dresses", () => {
  const { container, rerender } = render(<CharacterAvatar gender="female" />);
  for (const winterOutfit of ["brown-dress", "black-midi-dress", "long-brown-dress"] as const) {
    for (const size of [34, 218]) {
      for (let index = 0; index < 16; index++) {
        const variant = (index + 1) as NonNullable<Parameters<typeof CharacterAvatar>[0]["traits"]>["variant"];
        rerender(<CharacterAvatar gender="female" size={size} traits={{ variant, winterOutfit, hat: "santa" }} reading />);
        const hands = [...container.querySelectorAll<HTMLImageElement>(".character-avatar__dress-hand")];
        const outfit = container.querySelector(".character-outfit-layer--fitted")!;
        const hat = container.querySelector('[data-avatar-accessory="santa"]')!;
        const sprite = screen.getByRole("img");
        fireEvent.load(sprite);
        fireEvent.load(outfit.querySelector("img")!);
        expect(container.querySelector(".character-avatar__dress-limbs")).toBeInTheDocument();
        expect(hands).toHaveLength(variant === 11 ? 1 : 2);
        for (const hand of hands) {
          expect(hand.getAttribute("src")).toBe(sprite.getAttribute("src"));
          expect(hand.style.clipPath).toMatch(/^polygon\(/);
          expect(outfit.compareDocumentPosition(hand) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
          expect(hand.compareDocumentPosition(hat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        }
      }
    }
  }
});

it("does not layer hands over regular clothes, winter outfits, or men's outfits", () => {
  const { container, rerender } = render(<CharacterAvatar gender="female" traits={{ winterOutfit: "regular" }} />);
  const handLayers = () => container.querySelectorAll(".character-avatar__dress-hand").length;
  expect(handLayers()).toBe(0);
  rerender(<CharacterAvatar gender="female" traits={{ winterOutfit: "elf" }} />);
  expect(handLayers()).toBe(0);
  rerender(<CharacterAvatar gender="male" traits={{ winterOutfit: "black-midi-dress" }} />);
  expect(handLayers()).toBe(0);
});

it("waits for each mounted dress and restores the original body on an image failure", () => {
  const { container, rerender } = render(<CharacterAvatar gender="female" traits={{ winterOutfit: "brown-dress" }} />);
  const dress = () => container.querySelector(".character-outfit-layer--fitted img")!;
  const dressed = () => container.querySelector(".character-avatar__dress-limbs");
  const change = (winterOutfit: "brown-dress" | "black-midi-dress" | "regular") =>
    rerender(<CharacterAvatar gender="female" traits={{ winterOutfit }} />);
  expect(dressed()).not.toBeInTheDocument();
  fireEvent.load(dress());
  expect(dressed()).not.toBeInTheDocument();
  fireEvent.load(screen.getByRole("img"));
  expect(dressed()).toBeInTheDocument();
  change("regular");
  expect(dressed()).not.toBeInTheDocument();
  change("brown-dress");
  expect(dressed()).not.toBeInTheDocument();
  fireEvent.load(dress());
  expect(dressed()).toBeInTheDocument();
  change("black-midi-dress");
  expect(dressed()).not.toBeInTheDocument();
  change("brown-dress");
  expect(dressed()).not.toBeInTheDocument();
  fireEvent.load(dress());
  expect(dressed()).toBeInTheDocument();
  fireEvent.error(dress());
  expect(dressed()).not.toBeInTheDocument();
  fireEvent.load(dress());
  expect(dressed()).toBeInTheDocument();
  fireEvent.error(screen.getByRole("img"));
  expect(dressed()).not.toBeInTheDocument();
});

it("tailors the midi neckline and tapered arms without obscuring the reading book", () => {
  const { container } = render(<CharacterAvatar gender="female" size={218}
    traits={{ variant: 1, winterOutfit: "black-midi-dress" }} reading />);
  const dress = container.querySelector<HTMLImageElement>(".character-outfit-layer--fitted img")!;
  fireEvent.load(screen.getByRole("img"));
  fireEvent.load(dress);
  expect(dress.style.clipPath).toMatch(/^polygon\(/);
  expect(container.querySelectorAll(".character-avatar__dress-arms polygon")).toHaveLength(2);
  expect(container.querySelector(".character-avatar__book")).toBeInTheDocument();
  expect(container.querySelector(".character-avatar__dress-limbs")).toBeInTheDocument();
});

it("opens just the short brown neckline after both layers load and preserves the fallback", () => {
  const { container, rerender } = render(<CharacterAvatar gender="female"
    traits={{ variant: 1, winterOutfit: "brown-dress" }} />);
  const neck = () => container.querySelector(".character-avatar__open-dress-neck");
  const dress = () => container.querySelector(".character-outfit-layer--fitted img")!;
  for (const variant of [1, 3, 9, 16] as const) {
    rerender(<CharacterAvatar gender="female" size={218} traits={{ variant, winterOutfit: "brown-dress" }} reading />);
    expect(neck()).not.toBeInTheDocument();
    fireEvent.load(screen.getByRole("img"));
    expect(neck()).not.toBeInTheDocument();
    fireEvent.load(dress());
    expect(neck()).toBeInTheDocument();
    expect(container.querySelector(".character-avatar__open-dress-neck-shadow")).toBeInTheDocument();
    expect(container.querySelector(".character-avatar__book")).toBeInTheDocument();
    fireEvent.error(dress());
    expect(neck()).not.toBeInTheDocument();
  }
  for (const winterOutfit of ["black-midi-dress", "long-brown-dress"] as const) {
    rerender(<CharacterAvatar gender="female" size={34} traits={{ variant: 1, winterOutfit }} />);
    fireEvent.load(screen.getByRole("img"));
    fireEvent.load(dress());
    expect(neck()).not.toBeInTheDocument();
    expect(container.querySelector(".character-avatar__dress-neck")).toBeInTheDocument();
  }
});

vi.mock("@/lib/champagneGownArt", () => ({ champagneGownArt: "/test/champagne-gown.webp" }));

it("renders the champagne gown only with entitlement without renumbering other avatars", () => {
  expect(getSelectableCharacterOptions("female").filter(option => option.variant < 19).map(option => option.variant))
    .toEqual(Array.from({ length: 15 }, (_, index) => index + 1));
  expect(getSelectableCharacterOptions("male").filter(option => option.variant < 19).map(option => option.variant))
    .toEqual(Array.from({ length: 11 }, (_, index) => index + 1));
  const { container, rerender } = render(<CharacterAvatar gender="female" traits={{ variant: 18 }} />);
  expect(screen.queryByRole("img", { name: "Champagne gown character" })).not.toBeInTheDocument();
  expect(screen.getByRole("img")).toHaveAttribute("src", FEMALE_VARIANTS[0]);
  rerender(<CharacterAvatar gender="female" size={218}
    traits={{ variant: 18, champagneGownUnlocked: true, winterOutfit: "brown-dress", hat: "santa", skin: "#a17c6a" }} reading />);
  expect(screen.getByRole("img", { name: "Champagne gown character" })).toHaveAttribute("src", "/test/champagne-gown.webp");
  expect(container.querySelector("[data-winter-outfit]")).not.toBeInTheDocument();
  expect(container.querySelector(".character-avatar__dress-hand")).not.toBeInTheDocument();
  expect(container.querySelector('[data-avatar-accessory="santa"]')).toHaveStyle({ left: "49.5%", top: "14%" });
  expect(container.querySelector(".character-avatar__book")).toHaveStyle({ left: "49.5%", top: "50.5%", width: "27%" });
  rerender(<CharacterAvatar gender="female" traits={{ variant: 1, winterOutfit: "brown-dress" }} />);
  expect(container.querySelector('[data-winter-outfit="brown-dress"]')).toBeInTheDocument();
});

it("keeps the ten imported styles selectable and renders their saved IDs with outfits", () => {
  const { container, rerender } = render(<CharacterAvatar gender="female" />);
  const selected = new Set<number>();
  for (const gender of ["female", "male"] as const) {
    const options = getSelectableCharacterOptions(gender).filter(({ variant }) => variant >= 19);
    expect(options).toHaveLength(5);
    for (const { variant, src } of options) {
      selected.add(variant);
      for (const winterOutfit of ["santa", "long-brown-dress"] as const) {
        rerender(<CharacterAvatar gender={gender} traits={{ variant, winterOutfit, accessory: "glasses" }} reading />);
        expect(screen.getByRole("img")).toHaveAttribute("src", src);
        expect(container.querySelector(`[data-winter-outfit="${winterOutfit}"]`)).toBeInTheDocument();
        expect(container.querySelector('[data-avatar-accessory="glasses"]')).toBeInTheDocument();
        expect(container.querySelector(".character-avatar__book")).toBeInTheDocument();
      }
    }
  }
  expect([...selected].sort((a, b) => a - b)).toEqual([19, 20, 21, 22, 23, 24, 25, 26, 27, 28]);
});

it("tailors each imported dress to its own hands, hair and shoes after loading", () => {
  const view = render(<CharacterAvatar gender="female" />);
  for (const variant of [19, 24, 26, 27, 28] as const) {
    for (const winterOutfit of ["brown-dress", "black-midi-dress", "long-brown-dress"] as const) {
      view.rerender(<CharacterAvatar gender="female" traits={{ variant, winterOutfit }} />);
      const avatar = screen.getByRole("img");
      fireEvent.load(avatar);
      expect(view.container.querySelector(".character-avatar__dress-limbs")).toBeNull();
      fireEvent.load(view.container.querySelector(".character-outfit__dress")!);
      expect(view.container.querySelectorAll(".character-avatar__dress-arms polygon")).toHaveLength(2);
      expect(view.container.querySelectorAll(".character-avatar__dress-hand")).toHaveLength(2);
      expect(view.container.querySelector(".character-avatar__dress-shoes")).toHaveAttribute("src", avatar.getAttribute("src"));
    }
  }
});

it("changes the accessory and dress anchors together when the selected image fails", () => {
  const { container } = render(<CharacterAvatar gender="female" size={218}
    traits={{ variant: 26, accessory: "glasses", winterOutfit: "brown-dress" }} />);
  const glasses = () => container.querySelector('[data-avatar-accessory="glasses"]');
  expect(glasses()).toHaveStyle({ top: "46%" });
  fireEvent.error(screen.getByRole("img"));
  expect(screen.getByRole("img")).toHaveAttribute("src", FEMALE_VARIANTS[0]);
  expect(glasses()).toHaveStyle({ top: "45%" });
  expect(container.querySelector(".character-outfit-layer")).toHaveStyle({ top: "51%" });
});
