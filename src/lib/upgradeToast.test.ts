import { beforeEach, describe, expect, it, vi } from "vitest";
import { handleAiError } from "./upgradeToast";

const mocks = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
beforeEach(() => vi.clearAllMocks());
describe("AI error actions", () => {
  it("shows a neutral notice without a contact or upgrade action", () => {
    handleAiError({ message: "Premium membership required" });
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith("This tool is currently unavailable.");
  });
  it("does not offer Premium to fix short-term throttling", () => {
    handleAiError({ status: 429, upgrade: true });
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith("Too many requests right now. Please try again shortly.");
  });
});
