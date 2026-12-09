import { safeLocalStorage } from "./safeStorage";

export const CUSTOM_SITE_THEME_STORAGE_KEY = "app_custom_theme_v1";

type HexColor = `#${string}`;
export type SiteThemePalette = { background: HexColor; primary: HexColor; gradient: HexColor };
export type HslColor = { hue: number; saturation: number; lightness: number };

export const DEFAULT_CUSTOM_SITE_THEME: SiteThemePalette = {
  background: "#f4f6fc",
  primary: "#315ad2",
  gradient: "#743fc5",
};

export function normalizeThemeColor(value: unknown): HexColor | null {
  if (typeof value !== "string") return null;
  const hex = value.trim().replace(/^#/, "").toLowerCase();
  return /^[0-9a-f]{6}$/.test(hex) ? `#${hex}` : null;
}

export function readCustomSiteTheme(): SiteThemePalette | null {
  const saved = safeLocalStorage.getItem(CUSTOM_SITE_THEME_STORAGE_KEY);
  if (!saved) return null;
  try {
    const palette = JSON.parse(saved) as Partial<SiteThemePalette> | null;
    const background = normalizeThemeColor(palette?.background);
    const primary = normalizeThemeColor(palette?.primary);
    const gradient = normalizeThemeColor(palette?.gradient);
    return background && primary && gradient ? { background, primary, gradient } : null;
  } catch {
    return null;
  }
}

const channels = (color: HexColor) => [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255);
const fromChannels = (rgb: number[]): HexColor =>
  `#${rgb.map(channel => Math.round(channel * 255).toString(16).padStart(2, "0")).join("")}`;

export function themeColorToHsl(color: HexColor): HslColor {
  const [red, green, blue] = channels(color);
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const chroma = max - min;
  const lightness = (max + min) / 2;
  if (chroma === 0) return { hue: 0, saturation: 0, lightness: lightness * 100 };
  const sector = max === red ? (green - blue) / chroma
    : max === green ? (blue - red) / chroma + 2 : (red - green) / chroma + 4;
  return {
    hue: (sector * 60 + 360) % 360,
    saturation: (chroma / (1 - Math.abs(2 * lightness - 1))) * 100,
    lightness: lightness * 100,
  };
}

export function hslToThemeColor({ hue, saturation, lightness }: HslColor): HexColor {
  const sector = (hue % 360) / 60;
  const level = lightness / 100;
  const chroma = (1 - Math.abs(2 * level - 1)) * (saturation / 100);
  const side = chroma * (1 - Math.abs(sector % 2 - 1));
  const rgb = [
    [chroma, side, 0], [side, chroma, 0], [0, chroma, side],
    [0, side, chroma], [side, 0, chroma], [chroma, 0, side],
  ][Math.floor(sector)];
  return fromChannels(rgb.map(channel => channel + level - chroma / 2));
}

function mix(from: HexColor, to: HexColor, weight: number): HexColor {
  const end = channels(to);
  return fromChannels(channels(from).map((channel, index) => channel + (end[index] - channel) * weight));
}

function luminance(color: HexColor) {
  const [red, green, blue] = channels(color).map(channel =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrast(a: HexColor, b: HexColor) {
  const first = luminance(a) + 0.05;
  const second = luminance(b) + 0.05;
  return Math.max(first, second) / Math.min(first, second);
}

function readableShade(color: HexColor, toward: HexColor, surfaces: HexColor[]): HexColor {
  const readable = (shade: HexColor) => surfaces.every(surface => contrast(shade, surface) >= 4.5);
  if (readable(color)) return color;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i += 1) {
    const middle = (low + high) / 2;
    if (readable(mix(color, toward, middle))) high = middle;
    else low = middle;
  }
  return mix(color, toward, high);
}

function hslToken(color: HexColor): string {
  const { hue, saturation, lightness } = themeColorToHsl(color);
  return `${hue.toFixed(3)} ${saturation.toFixed(3)}% ${lightness.toFixed(3)}%`;
}

// Presets and the custom theme share the same application tokens.
export const siteThemeTokens = (
  background: string,
  foreground: string,
  card: string,
  cardFg: string,
  cardFrontFg: string,
  cardBackFg: string,
  primary: string,
  primaryFg: string,
  primaryGlow: string,
  secondary: string,
  secondaryFg: string,
  muted: string,
  mutedFg: string,
  border: string,
  ring: string,
  gradBg: string,
  gradCardFront: string,
  gradCardBack: string,
  shadowCard: string,
  shadowGlow: string,
): Record<string, string> => ({
  "--background": background,
  "--foreground": foreground,
  "--card": card,
  "--card-foreground": cardFg,
  "--card-front-fg": cardFrontFg,
  "--card-back-fg": cardBackFg,
  "--popover": card,
  "--popover-foreground": cardFg,
  "--primary": primary,
  "--primary-foreground": primaryFg,
  "--primary-glow": primaryGlow,
  "--secondary": secondary,
  "--secondary-foreground": secondaryFg,
  "--muted": muted,
  "--muted-foreground": mutedFg,
  "--accent": primary,
  "--accent-foreground": primaryFg,
  "--destructive": "0 72% 51%",
  "--destructive-foreground": "0 0% 100%",
  "--border": border,
  "--input": border,
  "--ring": ring,
  "--radius": "0.625rem",
  "--gradient-bg": gradBg,
  "--gradient-card-front": gradCardFront,
  "--gradient-card-back": gradCardBack,
  "--gradient-primary": `linear-gradient(135deg, hsl(${primary}), hsl(${primaryGlow}))`,
  "--shadow-card": shadowCard,
  "--shadow-glow": shadowGlow,
});

export function createCustomSiteTheme(palette: SiteThemePalette) {
  const white = "#ffffff";
  const black = "#000000";
  const { background } = palette;
  const dark = contrast(background, white) > contrast(background, black);
  const foreground = dark ? white : black;
  const buttonText = dark ? black : white;
  const card = mix(background, dark ? "#192231" : white, dark ? 0.6 : 0.8);
  const secondary = mix(card, foreground, 0.06);
  const muted = mix(card, foreground, 0.1);
  const pageEnd = mix(background, card, 0.55);
  const surfaces = [background, pageEnd, card, secondary, muted];
  const supportingText = readableShade(mix(foreground, card, 0.32), foreground, surfaces);
  const accentsAgainst: HexColor[] = [...surfaces, buttonText];
  const main = readableShade(palette.primary, foreground, accentsAgainst);
  const highlight = readableShade(palette.gradient, foreground, accentsAgainst);
  const blend = [0, 0.25, 0.5, 0.75, 1].map(weight =>
    readableShade(mix(main, highlight, weight), foreground, accentsAgainst));
  const gradient = `linear-gradient(135deg, ${blend.join(", ")})`;
  const ink = hslToken(foreground);
  const buttonInk = hslToken(buttonText);
  const accent = hslToken(highlight);
  const vars = siteThemeTokens(
    hslToken(background), ink, hslToken(card), ink, ink, buttonInk,
    hslToken(main), buttonInk, accent, hslToken(secondary), ink,
    hslToken(muted), hslToken(supportingText), hslToken(mix(card, foreground, 0.2)), hslToken(main),
    `linear-gradient(155deg, ${background}, ${pageEnd})`, `linear-gradient(145deg, ${card}, ${secondary})`, gradient,
    "0 1px 3px #00000014, 0 14px 32px -18px #00000046",
    `0 10px 26px -12px ${main}70`,
  );
  return {
    mode: dark ? "dark" as const : "light" as const,
    swatch: [background, palette.primary, palette.gradient] as [string, string, string],
    vars: { ...vars, "--accent": accent, "--gradient-primary": gradient },
  };
}
