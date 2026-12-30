import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { safeLocalStorage } from "@/lib/safeStorage";
import { playCue } from "@/lib/gameSfx";
import { useGameSfx } from "./useGameSfx";

vi.mock("@/lib/gameSfx", () => ({ playCue: vi.fn() }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  safeLocalStorage.removeItem("tmz:race:sound");
  safeLocalStorage.removeItem("tmz:boss:sound");
});

it("persists mute separately and silences callbacks captured before the toggle", () => {
  const close = vi.fn().mockResolvedValue(undefined);
  const Audio = vi.fn(function () { return { state: "running", close }; });
  vi.stubGlobal("AudioContext", Audio);
  const race = renderHook(() => useGameSfx("race"));
  const { play } = race.result.current;
  expect(Audio).not.toHaveBeenCalled();
  play("jump");
  play("land");
  expect(Audio).toHaveBeenCalledTimes(1);
  act(() => race.result.current.toggle());
  play("star");
  expect(playCue).toHaveBeenCalledTimes(2);
  expect(close).toHaveBeenCalledTimes(1);
  race.unmount();
  const again = renderHook(() => useGameSfx("race"));
  const space = renderHook(() => useGameSfx("space"));
  expect(again.result.current.enabled).toBe(false);
  expect(space.result.current.enabled).toBe(true);
  act(() => again.result.current.toggle());
  expect(playCue).toHaveBeenLastCalledWith(expect.anything(), "enabled");
  again.unmount();
  space.unmount();
});

it("discards pending audio on hide and ignores grades after leaving", async () => {
  const ctx = { state: "suspended", close: vi.fn().mockResolvedValue(undefined), resume: vi.fn().mockResolvedValue(undefined) };
  vi.stubGlobal("AudioContext", vi.fn(function () { return ctx; }));
  const battle = renderHook(() => useGameSfx("boss"));
  const { prime, play } = battle.result.current;
  prime();
  play("flame");
  expect(ctx.resume).toHaveBeenCalledTimes(1);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(ctx.close).toHaveBeenCalledOnce();
  ctx.state = "running";
  hidden.mockReturnValue(false);
  battle.unmount();
  play("crown");
  await Promise.resolve();
  expect(playCue).not.toHaveBeenCalled();
  expect(window.AudioContext).toHaveBeenCalledOnce();
});

it("honors the previous boss preference and tolerates blocked web audio", () => {
  safeLocalStorage.setItem("tmz:boss:sound", "off");
  vi.stubGlobal("AudioContext", vi.fn(function () { throw new Error("Audio unavailable"); }));
  const battle = renderHook(() => useGameSfx("boss"));
  expect(battle.result.current.enabled).toBe(false);
  act(() => battle.result.current.toggle());
  expect(() => battle.result.current.play("spell")).not.toThrow();
  expect(playCue).not.toHaveBeenCalled();
  battle.unmount();
});
