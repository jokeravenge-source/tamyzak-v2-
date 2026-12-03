import { beforeEach, describe, expect, it, vi } from "vitest";
import { awardPoints } from "./points";

const api = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: "student" } } }) },
  rpc: api.rpc,
} }));
vi.mock("@/lib/analytics", () => ({ trackPointsEarned: vi.fn() }));

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe("MCQ bank point awards", () => {
  it("awards five points using a stable question reference", async () => {
    api.rpc.mockResolvedValue({ data: "receipt-1", error: null });
    expect(await awardPoints("mcq", "mcq-bank:builtin-biology-2-01")).toBe(5);
    expect(api.rpc).toHaveBeenCalledWith("award_points_safe", {
      _source: "mcq", _points: 5, _ref_id: "mcq-bank:builtin-biology-2-01",
    });
  });
  it("does not report points again when the server deduplicates a question", async () => {
    api.rpc.mockResolvedValueOnce({ data: "receipt-1", error: null })
      .mockResolvedValueOnce({ data: null, error: null });
    expect(await awardPoints("mcq", "mcq-bank:builtin-biology-2-01")).toBe(5);
    expect(await awardPoints("mcq", "mcq-bank:builtin-biology-2-01")).toBe(0);
  });
});