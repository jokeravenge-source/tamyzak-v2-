type LabelAnchor = { ax: number; ay: number; lx: number; ly: number; lw?: number };

/** Keep the label clear of its structure, then connect to the nearest edge. */
export function diagramLabelGeometry(part: LabelAnchor) {
  const width = part.lw ?? 17;
  const height = 4.5;
  let left = part.lx;
  let top = part.ly * 0.75;
  const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
  const endpoint = () => ({ x: clamp(part.ax, left, left + width), y: clamp(part.ay, top, top + height) });
  const first = endpoint();
  if (Math.hypot(first.x - part.ax, first.y - part.ay) < 2) {
    const candidates = [
      { left, top: part.ay + 3 }, { left, top: part.ay - height - 3 },
      { left: part.ax + 3, top }, { left: part.ax - width - 3, top },
    ].filter(p => p.left >= 0 && p.left + width <= 100 && p.top >= 0 && p.top + height <= 75);
    candidates.sort((a, b) => Math.hypot(a.left - left, a.top - top) - Math.hypot(b.left - left, b.top - top));
    const next = candidates[0];
    if (next) { left = next.left; top = next.top; }
  }
  return { left, top: top / 0.75, width, endpoint: endpoint() };
}