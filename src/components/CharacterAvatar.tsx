import HouseScarf from "./HouseScarf";
import type { House } from "@/lib/houseColors";
import React from "react";
import boy1 from "@/assets/character-boy-1.png";
import boy2 from "@/assets/character-boy-2.png";
import boy3 from "@/assets/character-boy-3.png";
import boy4 from "@/assets/character-boy-4.png";
import boy5 from "@/assets/character-boy-5.png";
import boy6 from "@/assets/character-boy-6.png";
import boy7 from "@/assets/character-boy-7.png";
import boy8 from "@/assets/character-boy-8.png";
import boy9 from "@/assets/character-boy-9.png";
import boy10 from "@/assets/character-boy-10.png";
import boy11 from "@/assets/character-boy-11.png";
import girl1 from "@/assets/character-girl-1.png";
import girl2 from "@/assets/character-girl-2.png";
import girl3 from "@/assets/character-girl-3.png";
import girl4 from "@/assets/character-girl-4.png";
import girl5 from "@/assets/character-girl-5.png";
import girl6 from "@/assets/character-girl-6.png";
import girl7 from "@/assets/character-girl-7.png";
import girl8 from "@/assets/character-girl-8.png.asset.json";
import girl9 from "@/assets/character-girl-9.png.asset.json";
import girl10 from "@/assets/character-girl-10.png";
import girl11 from "@/assets/character-girl-11.png";
import girl12 from "@/assets/character-girl-12.png";
import girl13 from "@/assets/character-girl-13.png";
import girl14 from "@/assets/character-girl-14.png";
import girl15 from "@/assets/character-girl-15.webp.asset.json";
import koki from "@/assets/character-koki.png";
import samar from "@/assets/character-samar.webp";
import pixelSunglasses from "@/assets/pixel-sunglasses.png.asset.json";
import goldChain from "@/assets/gold-chain.png.asset.json";
import { characterHats, type CharacterHat } from "@/lib/characterHats";
import type { PetKind } from "@/lib/pets";
import { getAccessoryPlacement, getCharacterBookPlacement, getDisplayedVariant, getWornAccessories, type CharacterAccessoryFits } from "@/lib/characterAccessoryFit";
import { CharacterOutfitLayer, type WinterOutfitPreference } from "./CharacterWinterOutfit";
import { getCharacterDressHandClips, isFeminineDress } from "@/lib/characterDressHands";
import { getCharacterDressBodyFit } from "@/lib/characterDressBodyFit";
import { CharacterDressBody } from "./CharacterDressBody";
import { champagneGownArt } from "@/lib/champagneGownArt";
import { CHAMPAGNE_GOWN_NAME, isChampagneGown } from "@/lib/champagneGownCharacter";
import { getPixelCharacter, getPixelCharacterOptions, type PixelCharacterVariant } from "@/lib/pixelCharacters";
import { SPACE_CROWN_NAME, SPACE_CROWN_VARIANT, spaceCrownArt } from "@/lib/spaceCrownCharacter";
import "./CharacterAvatar.css";

export type Gender = "male" | "female";

export const MALE_VARIANTS = [boy1, boy2, boy3, boy4, boy5, boy6, boy7, boy8, boy9, boy10, boy11] as const;
export const FEMALE_VARIANTS = [girl1, girl2, girl3, girl4, girl5, girl6, girl7, girl8.url, girl9.url, girl10, girl11, girl12, girl13, girl14, girl15.url] as const;
export type CharacterVariant = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | typeof SPACE_CROWN_VARIANT | PixelCharacterVariant;

export function getSelectableCharacterOptions(gender: Gender) {
  const entries = (gender === "female" ? FEMALE_VARIANTS : MALE_VARIANTS).map((src, i) => ({
    src, variant: (i + 1) as CharacterVariant,
  }));
  return entries.concat(getPixelCharacterOptions(gender));
}

// Kept for API compatibility with AccountCenter / Leaderboard.
export const SKIN_COLORS = ["#fff6f1", "#feede6", "#ffe6d5", "#f1cfc5", "#d2b0a2", "#a17c6a"] as const;
export const HAIR_COLORS = ["#1a1410", "#2a1e16", "#4a2a18", "#7a4a22", "#b8742a", "#d9a441", "#6b3a8a"] as const;
export const SHIRT_COLORS = ["#161616", "#1f1f1f", "#3b3b3b", "#4f46e5", "#0ea5e9", "#10b981", "#ef4444", "#ec4899", "#a855f7"] as const;
export const MALE_HAIRSTYLES = ["short", "buzz", "spiky", "curly", "fade", "messy"] as const;
export const FEMALE_HAIRSTYLES = ["long", "bun", "ponytail", "bob", "curly_long", "braids"] as const;
export const LIPSTICK_COLORS = ["#dc2626", "#e11d48", "#be185d", "#9d174d", "#f43f5e", "#c026d3"] as const;
export const EYESHADOW_COLORS = ["#a855f7", "#ec4899", "#06b6d4", "#10b981", "#f59e0b", "#6366f1"] as const;
export const HEADBAND_COLORS = ["#ef4444", "#3b82f6", "#10b981", "#1a1a1a", "#ffffff", "#f59e0b"] as const;
export type NecklaceKind = "gold" | "pearl" | null;
export type HatKind = CharacterHat | null;
export type ChainKind = "gold" | null;

export type CharacterTraits = {
  skin: string;
  hairColor: string;
  shirt: string;
  hair: string;
  accessory: "glasses" | "crown" | null;
  blush: boolean;
  lipstick?: string | null;
  eyeshadow?: string | null;
  muscle?: boolean;
  headband?: string | null;
  necklace?: NecklaceKind;
  hat?: HatKind;
  winterOutfit?: WinterOutfitPreference;
  chain?: ChainKind;
  accessoryFits?: CharacterAccessoryFits;
  /** Legacy single-pet value; kept so existing profiles migrate automatically. */
  pet?: PetKind | null;
  pets?: PetKind[];
  showPets?: boolean;
  variant?: CharacterVariant;
  /** Projected by the profile trigger; never used to authorize writes. */
  champagneGownUnlocked?: boolean;
  spaceCrownUnlocked?: boolean;
};

export function getAvatarStyle(_seed: string, gender: Gender): CharacterTraits {
  return {
    skin: SKIN_COLORS[0],
    hairColor: HAIR_COLORS[0],
    shirt: SHIRT_COLORS[0],
    hair: gender === "male" ? "messy" : "long",
    accessory: null,
    blush: gender === "female",
    lipstick: null,
    eyeshadow: null,
    muscle: false,
    headband: null,
    necklace: null,
    hat: null,
    chain: null,
    pet: null,
    pets: [],
    showPets: true,
    variant: 1,
  };
}

const accessoryArt = {
  glasses: { src: pixelSunglasses.url, layer: 4 },
  "gold-chain": { src: goldChain.url, layer: 5 },
} as const;

function CharacterAvatarComponent({
  gender,
  size = 96,
  className = "",
  traits,
  reading = false,
  scarf,
}: {
  seed?: string;
  gender: Gender | null | undefined;
  size?: number;
  className?: string;
  traits?: Partial<CharacterTraits> | null;
  reading?: boolean;
  scarf?: House;
}) {
  const g: Gender = gender ?? "male";
  const variants = g === "female" ? FEMALE_VARIANTS : MALE_VARIANTS;
  const appearance = traits ?? {};
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const selected = getDisplayedVariant(g, appearance);
  const selectedSrc = getPixelCharacter(selected)?.src ?? (selected === SPACE_CROWN_VARIANT ? spaceCrownArt
    : isChampagneGown(g, selected) ? champagneGownArt
    : g === "female" && selected === 16 ? koki
    : g === "male" && selected === 17 ? samar : variants[selected - 1]);
  const variant = !selectedSrc || failedSrc === selectedSrc ? 1 : selected;
  const isSpaceCrown = variant === SPACE_CROWN_VARIANT;
  const fallbackSrc = variants[0];
  const isSamar = g === "male" && variant === 17;
  const prefersChampagneGown = isChampagneGown(g, variant);
  const champagne = prefersChampagneGown && champagneGownArt;
  const outfitPreference = prefersChampagneGown || isSpaceCrown ? "regular" : appearance.winterOutfit;
  const src = variant === 1 ? fallbackSrc : selectedSrc ?? fallbackSrc;
  const resolved = { ...appearance, variant: variant as CharacterVariant };
  const skin = traits?.skin ?? SKIN_COLORS[0];
  // Skin detection would also recolor this illustration's pale gown. Preserve
  // the original illustration and restore the saved skin on other characters.
  const tinted = useSkinTinted(src, skin, size, !prefersChampagneGown && !isSpaceCrown);
  const [failedTint, setFailedTint] = React.useState<string | null>(null);
  const avatarSrc = tinted && tinted !== failedTint ? tinted : src;
  const dress = g === "female" && isFeminineDress(outfitPreference) ? outfitPreference : null;
  const dressKey = dress ? `${variant}:${dress}` : null;
  const [previousDressKey, setPreviousDressKey] = React.useState(dressKey);
  const [previousAvatarSrc, setPreviousAvatarSrc] = React.useState(avatarSrc);
  const [loadedDress, setLoadedDress] = React.useState<string | null>(null);
  const [loadedAvatar, setLoadedAvatar] = React.useState<string | null>(null);
  // Adjust during render so a reselected outfit never reuses readiness from
  // an earlier mount of the same dress, even before effects run.
  if (previousDressKey !== dressKey) {
    setPreviousDressKey(dressKey);
    setLoadedDress(null);
  }
  if (previousAvatarSrc !== avatarSrc) {
    setPreviousAvatarSrc(avatarSrc);
    setLoadedAvatar(null);
  }
  const dressedBody = previousDressKey === dressKey && previousAvatarSrc === avatarSrc && dressKey && loadedDress === dressKey && loadedAvatar === avatarSrc
    ? getCharacterDressBodyFit(variant) : undefined;

  return (
    <div
      className={className}
      data-character-reading={reading || undefined}
      data-character-champagne-gown={champagne ? true : undefined}
      data-character-tailored-dress={dressedBody ? true : undefined}
      style={{
        width: size,
        maxWidth: "100%",
        aspectRatio: "1 / 1",
        flexShrink: 0,
        containerType: "inline-size",
        minHeight: 0,
        alignSelf: "center",
        isolation: "isolate",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
      }}
    >
      <img
        key={avatarSrc}
        src={avatarSrc}
        alt={isSpaceCrown ? SPACE_CROWN_NAME.en : champagne ? CHAMPAGNE_GOWN_NAME.en : isSamar ? "Samar character avatar" : g === "female" ? "Female student character avatar" : "Male student character avatar"}
        className={isSamar ? "character-avatar__samar" : g === "male" && variant === 11 ? "character-avatar__boy11" : undefined}
        width={size}
        height={size}
        style={{
          width: "100%",
          height: "100%",
          position: "absolute",
          inset: 0,
          objectFit: "contain",
          imageRendering: "auto",
          ...(dressedBody && { zIndex: 1, clipPath: `polygon(${dressedBody.head})` }),
        }}
        decoding="async"
        onLoad={(event) => setLoadedAvatar(event.currentTarget.getAttribute("src"))}
        onError={() => {
          setLoadedAvatar(null);
          // Change every layer together, including the clipped hands and shoes.
          if (avatarSrc !== src) setFailedTint(avatarSrc);
          else if (src !== fallbackSrc) setFailedSrc(src);
        }}
        draggable={false}
      />
      {dressedBody && dress && <CharacterDressBody variant={variant} src={avatarSrc} skin={skin} dress={dress} />}
      <CharacterOutfitLayer key={dressKey ?? "regular-body"} gender={g} variant={variant} preference={outfitPreference}
        onDressLoad={dressKey ? () => setLoadedDress(dressKey) : undefined}
        onDressError={dressKey ? () => setLoadedDress(null) : undefined} />
      {g === "female" && isFeminineDress(outfitPreference) &&
        getCharacterDressHandClips(variant).map((clip, index) => {
          const hand = index === 0 ? dressedBody?.leftHand : dressedBody?.rightHand;
          const palmTop = hand && hand[1] - 1;
          return (
          <img key={index}
            src={avatarSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            decoding="async"
            className="character-avatar__dress-hand"
            style={{
              clipPath: `polygon(${clip})`,
              // Keep fingertips without replaying the original shirt cuff.
              ...(palmTop && { maskImage: `linear-gradient(transparent ${palmTop}%, black ${palmTop}%)` }),
            }}
          />
          );
        })}
      {scarf && (() => {
        const collar = getAccessoryPlacement(g, { ...resolved, accessoryFits: undefined }, "gold-chain");
        return <HouseScarf house={scarf} style={{ position: "absolute", zIndex: 4,
          left: collar.left, top: collar.top, width: collar.width * 1.36 + "%", transform: "translate(-50%, -10%)" }} />;
      })()}
      {!isSpaceCrown && getWornAccessories(appearance).map(accessory => {
        const { width, ...placement } = getAccessoryPlacement(g, resolved, accessory);
        const style = { position: "absolute", pointerEvents: "none", ...placement } as const;
        if (accessory === "crown") {
          return <span key={accessory} data-avatar-accessory={accessory} aria-hidden
            style={{ ...style, zIndex: 3, fontSize: `calc(${width} * var(--avatar-unit, ${size / 100}px))`, lineHeight: 1 }}>
            👑
          </span>;
        }

        const art = accessory === "glasses" || accessory === "gold-chain"
          ? accessoryArt[accessory]
          : { src: characterHats[accessory].src, layer: 3 };
        return <img key={accessory} data-avatar-accessory={accessory} src={art.src} alt="" aria-hidden draggable={false}
          style={{ ...style, zIndex: art.layer, width: `${width}%`, height: "auto", maxWidth: "none", imageRendering: "pixelated",
            filter: `drop-shadow(0 ${size / 100}px ${size / 100}px rgb(0 0 0 / 28%))` }} />;
      })}
      {reading && !isSpaceCrown && (
        <span aria-hidden="true" className="character-avatar__book"
          style={{ fontSize: `calc(100 * var(--avatar-unit, ${size / 100}px))`, ...getCharacterBookPlacement(g, variant), "--character-avatar-hand": skin } as React.CSSProperties}>
          <span className="character-avatar__page character-avatar__page--left" />
          <span className="character-avatar__page character-avatar__page--right" />
          <span className="character-avatar__page character-avatar__page--turning" />
        </span>
      )}
    </div>
  );
}

// Session timers update once per second. Keep those timer ticks from rebuilding
// every character image when the avatar inputs themselves have not changed.
export const CharacterAvatar = React.memo(CharacterAvatarComponent);
CharacterAvatar.displayName = "CharacterAvatar";

export default CharacterAvatar;

/* ------------------------------------------------------------------ */
/* Skin recoloring                                                     */
/* ------------------------------------------------------------------ */

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

// Reference skin tone present in the source PNGs (pale peach).
const REF_SKIN: [number, number, number] = [254, 235, 228];

function tintSkin(img: HTMLImageElement, targetHex: string, maxDimension: number): string {
  const c = document.createElement("canvas");
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.max(1, Math.round(img.naturalWidth * scale));
  c.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = c.getContext("2d");
  if (!ctx) return img.src;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  const [tr, tg, tb] = hexToRgb(targetHex);
  const total = c.width * c.height;
  const seed = new Uint8Array(total);
  const allowed = new Uint8Array(total);
  const skinMask = new Uint8Array(total);

  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3];
    const p = i / 4;
    seed[p] = isCoreSkinPixel(r, g, b, a) ? 1 : 0;
    allowed[p] = isNearbySkinPixel(r, g, b, a) ? 1 : 0;
  }

  // Female reference art has soft pink/white cheek and ear highlights that are
  // not strictly peach. Grow the mask from confirmed skin pixels so those
  // connected highlights recolor, while disconnected hair/clothes stay intact.
  for (let p = 0; p < total; p++) {
    if (!seed[p] || skinMask[p]) continue;
    const stack = [p];
    skinMask[p] = 1;
    while (stack.length) {
      const cur = stack.pop()!;
      const x = cur % c.width;
      const y = Math.floor(cur / c.width);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= c.width || ny < 0 || ny >= c.height) continue;
          const next = ny * c.width + nx;
          if (!allowed[next] || skinMask[next]) continue;
          skinMask[next] = 1;
          stack.push(next);
        }
      }
    }
  }

  for (let i = 0; i < px.length; i += 4) {
    if (!skinMask[i / 4]) continue;
    const r = px[i], g = px[i + 1], b = px[i + 2];
    // Ratio-preserve shading.
    const nr = (r / REF_SKIN[0]) * tr;
    const ng = (g / REF_SKIN[1]) * tg;
    const nb = (b / REF_SKIN[2]) * tb;
    px[i] = clamp(nr);
    px[i + 1] = clamp(ng);
    px[i + 2] = clamp(nb);
  }
  ctx.putImageData(data, 0, 0);
  const result = c.toDataURL("image/png");
  return result === "data:," ? img.src : result;
}

function isCoreSkinPixel(r: number, g: number, b: number, a: number): boolean {
  if (a < 32) return false;
  const sum = r + g + b;
  return r >= g && g >= b && r - b >= 8 && r - b <= 80 && sum >= 380 && sum <= 755;
}

function isNearbySkinPixel(r: number, g: number, b: number, a: number): boolean {
  if (a < 32) return false;
  const sum = r + g + b;
  return r >= 120 && sum >= 300 && sum <= 765 && r >= g - 12 && r >= b - 8 && r - Math.min(g, b) >= 2 && g - b >= -45;
}

function clamp(v: number) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function tintRenderSize(displaySize: number): number {
  const ratio = typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  const needed = displaySize * ratio;
  if (needed <= 128) return 128;
  if (needed <= 192) return 192;
  if (needed <= 256) return 256;
  if (needed <= 384) return 384;
  return 640;
}

function loadCharacterImage(src: string): Promise<HTMLImageElement> {
  const existing = imageLoadCache.get(src);
  if (existing) return existing;

  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Unable to load character image: ${src}`));
    img.src = src;
  });
  imageLoadCache.set(src, pending);
  pending.catch(() => imageLoadCache.delete(src));
  return pending;
}

function renderTintedSkin(src: string, skinHex: string, maxDimension: number): Promise<string> {
  const cacheKey = `${src}|${skinHex}|${maxDimension}`;
  const cached = tintCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const existing = tintPromiseCache.get(cacheKey);
  if (existing) return existing;

  const pending = loadCharacterImage(src).then((img) => {
    const url = tintSkin(img, skinHex, maxDimension);
    tintCache.set(cacheKey, url);
    tintPromiseCache.delete(cacheKey);
    return url;
  }).catch((error) => {
    tintPromiseCache.delete(cacheKey);
    throw error;
  });
  tintPromiseCache.set(cacheKey, pending);
  return pending;
}

function useSkinTinted(src: string, skinHex: string, displaySize: number, enabled = true): string | null {
  const [out, setOut] = React.useState<{ source: string; url: string } | null>(null);
  React.useEffect(() => {
    if (!enabled) {
      setOut(null);
      return;
    }
    let cancelled = false;
    const maxDimension = tintRenderSize(displaySize);
    const cacheKey = `${src}|${skinHex}|${maxDimension}`;
    if (tintCache.has(cacheKey)) {
      setOut({ source: src, url: tintCache.get(cacheKey)! });
      return;
    }

    setOut(null);
    void renderTintedSkin(src, skinHex, maxDimension)
      .then((url) => { if (!cancelled) setOut({ source: src, url }); })
      .catch(() => { if (!cancelled) setOut(null); });
    return () => { cancelled = true; };
  }, [src, skinHex, displaySize, enabled]);
  return enabled && out?.source === src ? out.url : null;
}

const tintCache = new Map<string, string>();
const tintPromiseCache = new Map<string, Promise<string>>();
const imageLoadCache = new Map<string, Promise<HTMLImageElement>>();
