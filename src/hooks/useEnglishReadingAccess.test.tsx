import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEnglishReadingAccess, useEnglishReadingTrialVisibility } from "./useEnglishReadingAccess";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), trial: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: mocks.rpc, from: mocks.from },
}));

describe("useEnglishReadingAccess", () => {
  beforeEach(() => {
    vi.useRealTimers();
    mocks.rpc.mockReset();
  });

  it("starts and exposes an active three-day trial", async () => {
    mocks.rpc.mockResolvedValue({
      data: {
        access: true,
        premium: false,
        started_at: new Date(Date.now() - 1_000).toISOString(),
        expires_at: new Date(Date.now() + 72 * 60 * 60 * 1_000).toISOString(),
      },
      error: null,
    });
    const { result, unmount } = renderHook(() => useEnglishReadingAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mocks.rpc).toHaveBeenCalledWith("claim_english_reading_access");
    expect(result.current.hasAccess).toBe(true);
    expect(result.current.premium).toBe(false);
    expect(result.current.remainingMs).toBeGreaterThan(71 * 60 * 60 * 1_000);
    unmount();
  });

  it("locks an expired trial", async () => {
    mocks.rpc.mockResolvedValue({
      data: {
        access: false,
        premium: false,
        started_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1_000).toISOString(),
        expires_at: new Date(Date.now() - 24 * 60 * 60 * 1_000).toISOString(),
      },
      error: null,
    });
    const { result, unmount } = renderHook(() => useEnglishReadingAccess());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.hasAccess).toBe(false);
    expect(result.current.remainingMs).toBe(0);
    unmount();
  });

  it("keeps paid members unlocked and can retry a failed lookup", async () => {
    mocks.rpc
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        data: { access: true, premium: true, started_at: null, expires_at: null },
        error: null,
      });
    const { result } = renderHook(() => useEnglishReadingAccess());
    await waitFor(() => expect(result.current.error).toBe(true));
    await act(async () => { await result.current.refresh(); });
    expect(result.current.error).toBe(false);
    expect(result.current.hasAccess).toBe(true);
    expect(result.current.premium).toBe(true);
  });
});

describe("English reading visibility", () => {
  beforeEach(() => {
    mocks.rpc.mockReset();
    mocks.trial.mockReset();
    mocks.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: mocks.trial }) }) });
  });

  it("shows an eligible trial without claiming it", async () => {
    mocks.trial.mockResolvedValue({ data: null, error: null });
    const { result } = renderHook(() => useEnglishReadingTrialVisibility("student"));
    await waitFor(() => expect(result.current).toEqual({ loading: false, available: true }));
    expect(mocks.from).toHaveBeenCalledWith("english_reading_trials");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("hides an active trial as soon as it expires and isolates account changes", async () => {
    vi.useFakeTimers();
    try {
      mocks.trial.mockResolvedValueOnce({ data: { expires_at: new Date(Date.now() + 5000).toISOString() }, error: null })
        .mockResolvedValueOnce({ data: { expires_at: new Date(Date.now() - 5000).toISOString() }, error: null });
      const { result, rerender, unmount } = renderHook(({ id }) => useEnglishReadingTrialVisibility(id), { initialProps: { id: "student" } });
      await act(async () => {});
      expect(result.current.available).toBe(true);
      await act(async () => { await vi.advanceTimersByTimeAsync(5001); });
      expect(result.current.available).toBe(false);
      rerender({ id: "another" });
      await act(async () => {});
      expect(result.current).toEqual({ loading: false, available: false });
      expect(mocks.rpc).not.toHaveBeenCalled();
      unmount();
    } finally { vi.useRealTimers(); }
  });
});
