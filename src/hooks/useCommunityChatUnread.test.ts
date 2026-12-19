import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { isNewCommunityActivity, useCommunityChatUnread } from "./useCommunityChatUnread";

const fake = vi.hoisted(() => ({
  rows: new Map<string, { author_id: string; created_at: string }[]>(),
  reads: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => ({ select: (fields: string) => ({
    neq: (column: string, viewer: string) => ({ order: () => ({ limit: async () => {
      fake.reads(table, fields, column, viewer);
      return { data: (fake.rows.get(table) ?? []).filter(row => row.author_id !== viewer)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 1), error: null };
    } }) }),
  }) }) },
}));

it("does not treat an unknown marker or equal timestamp as new", () => {
  expect(isNewCommunityActivity(10, null)).toBe(false);
  expect(isNewCommunityActivity(10, 10)).toBe(false);
  expect(isNewCommunityActivity(10, 0)).toBe(true);
});

it("baselines old rows, then shows only non-self activity and clears when chat opens", async () => {
  localStorage.clear();
  const old = "2026-12-01T12:00:00Z", own = "2026-12-01T12:01:00Z", fresh = "2026-12-01T12:02:00Z";
  fake.rows.set("community_posts", [{ author_id: "another", created_at: old }]);
  const { result, rerender, unmount } = renderHook(
    ({ destination }: { destination: string }) => useCommunityChatUnread("mine", destination),
    { initialProps: { destination: "basics" } },
  );
  const key = "tamayzak:community-read:v1:mine";
  await waitFor(() => expect(localStorage.getItem(key)).toBe(String(Date.parse(old))));
  expect(result.current).toBe(false);

  fake.rows.set("community_comments", [{ author_id: "mine", created_at: own }]);
  await act(async () => { rerender({ destination: "community" }); });
  expect(result.current).toBe(false);

  fake.rows.set("community_comments", [{ author_id: "another", created_at: fresh }]);
  await act(async () => { rerender({ destination: "basics" }); });
  await act(async () => { rerender({ destination: "community" }); });
  await waitFor(() => expect(result.current).toBe(true));
  expect(fake.reads).toHaveBeenCalledWith("community_comments", "created_at", "author_id", "mine");
  await act(async () => { rerender({ destination: "communityChat" }); });
  expect(result.current).toBe(false);
  await waitFor(() => expect(localStorage.getItem(key)).toBe(String(Date.parse(fresh))));
  unmount();
});
