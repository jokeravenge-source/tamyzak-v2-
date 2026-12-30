/** Pure viewport geometry for Home's floating study companion. Coordinates are
 * CSS pixels; no user preferences or DOM state are mutated here. */
export type CompanionRect = { left: number; top: number; right: number; bottom: number };
export type CompanionPosition = { x: number; y: number };
export type HomeCompanionPlacement = {
  x: number; y: number; size: number; bubble: boolean; bubbleBelow: boolean;
  mode: "floating" | "compact" | "dock";
};
type Size = { width: number; height: number };
type Options = {
  width: number; height: number; size: number; bubble?: Size;
  preferred: CompanionPosition | null; navTop: number; obstacles: CompanionRect[];
};
const EDGE = 8;
const GAP = 8;
const COMPACT_SIZE = 48;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(Math.max(min, max), value));

export function intersectsCompanionRect(a: CompanionRect, b: CompanionRect, margin = 0) {
  return a.left - margin < b.right && a.right + margin > b.left
    && a.top - margin < b.bottom && a.bottom + margin > b.top;
}

export function companionAvatarSize(width: number, height: number) {
  return height <= 480 ? 88 : width >= 768 ? 148 : width <= 380 ? 96 : 112;
}

/** Match the CSS horizontal clamp, keeping the speech readable in either RTL or LTR. */
export function companionBubbleRect(x: number, y: number, size: number, bubble: Size, width: number, below: boolean): CompanionRect {
  const left = clamp(x, EDGE, width - EDGE - bubble.width);
  const top = below ? y + size + 9 : y - 10 - bubble.height;
  return { left, top, right: left + bubble.width, bottom: top + bubble.height };
}

/**
 * Preserve a dragged preference as closely as possible. First seek a full-size
 * avatar + speech, then avatar only, then a smaller floating avatar. If there
 * is no safe surface at all, request the reserved, in-flow header dock.
 */
export function chooseHomeCompanionPlacement(options: Options): HomeCompanionPlacement | null {
  const { width, height, preferred, navTop, obstacles, bubble } = options;
  const visible = obstacles.filter(r => r.right > EDGE && r.bottom > EDGE && r.left < width - EDGE && r.top < height - EDGE && r.right > r.left && r.bottom > r.top);
  const bottom = Math.min(height - EDGE, navTop - GAP);
  const safe = (rect: CompanionRect) => rect.left >= EDGE && rect.top >= EDGE
    && rect.right <= width - EDGE && rect.bottom <= bottom
    && visible.every(r => !intersectsCompanionRect(rect, r, GAP));
  const search = (size: number, withBubble: boolean): HomeCompanionPlacement | null => {
    if (bottom - EDGE < size || width - EDGE * 2 < size) return null;
    const xMax = width - size - EDGE;
    const yMax = bottom - size;
    const px = preferred ? clamp(EDGE + preferred.x * Math.max(1, width - size - 16), EDGE, xMax) : EDGE + 2;
    const py = preferred ? clamp(EDGE + preferred.y * Math.max(1, height - size - 100), EDGE, yMax) : yMax;
    const xs = new Set<number>([px, EDGE, xMax, (EDGE + xMax) / 2]);
    const ys = new Set<number>([py, EDGE, yMax, (EDGE + yMax) / 2]);
    for (const r of visible) {
      const left = r.left - GAP;
      const right = r.right + GAP;
      const top = r.top - GAP;
      const after = r.bottom + GAP;
      for (const x of [left - size, right, ...(withBubble && bubble ? [left - bubble.width] : [])]) xs.add(clamp(x, EDGE, xMax));
      for (const y of [top - size, after, ...(withBubble && bubble ? [top - size - bubble.height - 9, after + bubble.height + 10] : [])]) ys.add(clamp(y, EDGE, yMax));
    }
    let best: HomeCompanionPlacement | null = null;
    let cost = Infinity;
    for (const x of xs) for (const y of ys) {
      const avatar = { left: x, top: y, right: x + size, bottom: y + size };
      const distance = (x - px) ** 2 + (y - py) ** 2;
      if (distance > cost || !safe(avatar)) continue;
      const preferBelow = y < height * .48;
      for (const below of [preferBelow, !preferBelow]) {
        if (withBubble && bubble && !safe(companionBubbleRect(x, y, size, bubble, width, below))) continue;
        const nextCost = distance + (below === preferBelow ? 0 : 0.1);
        if (nextCost < cost) {
          cost = nextCost;
          best = { x, y, size, bubble: withBubble, bubbleBelow: below, mode: size === COMPACT_SIZE ? "compact" : "floating" };
        }
      }
    }
    return best;
  };
  return (bubble ? search(options.size, true) : null)
    ?? search(options.size, false)
    ?? search(COMPACT_SIZE, false);
}
