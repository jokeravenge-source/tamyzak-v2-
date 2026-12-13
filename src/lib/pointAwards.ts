import type { PointSource } from "./points";
import type { UnlockAction } from "./unlocks";

export const POINT_AWARD = "app:point-award";
export const POINTS_TOTAL = "app:points-total";
export const CHEER_MS = 3800;

type Source = PointSource | UnlockAction | "session" | "live_battle" | "flight" | "race" | "cheer";
type Receipt = { userId?: string | null; total?: number };
export type PointAward = Receipt & { source: Source; points: number };

/** UI only. Call after the server confirms a new credit, never on a practice attempt. */
export function showAward(source: Source, points: number, receipt: Receipt = {}) {
  if (!Number.isSafeInteger(points) || points <= 0) return;
  window.dispatchEvent(new CustomEvent<PointAward>(POINT_AWARD, {
    detail: { source, points, ...receipt },
  }));
}
