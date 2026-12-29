// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LANGUAGE_STORAGE_KEY, LanguageGate } from "./LanguageGate";
import { safeLocalStorage } from "@/lib/safeStorage";

const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  safeLocalStorage.removeItem(LANGUAGE_STORAGE_KEY);
});

describe("Student first visit", () => {
  it("starts in Arabic, allows skipping and remembers the selected language", () => {
    const select = vi.fn();
    render(<LanguageGate onSelect={select} />);
    expect(screen.getByRole("main").dir).toBe("rtl");
    tap("English");
    expect(screen.getByRole("main").dir).toBe("ltr");
    expect(safeLocalStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
    tap("Skip");
    expect(select).toHaveBeenCalledWith("en");
    expect(safeLocalStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("en");
  });

  it("shows feedback on the practice question and keeps it when going back", () => {
    const select = vi.fn();
    render(<LanguageGate onSelect={select} />);
    tap("التالي");
    tap("التالي");
    tap("يتضاعف");
    expect(screen.getByRole("status").textContent).toContain("عكسياً");
    tap("يقلّ للنصف");
    tap("رجوع");
    tap("التالي");
    expect(screen.getByRole("status").textContent).toContain("عاشت إيدك");
    tap("ابدأ بتميّزك");
    expect(select).toHaveBeenCalledWith("ar");
  });

  it("lets students finish without answering, even if persistent storage is blocked", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    const select = vi.fn();
    render(<LanguageGate onSelect={select} />);
    tap("English");
    tap("Next");
    tap("Next");
    tap("Start studying");
    expect(select).toHaveBeenCalledWith("en");
    expect(safeLocalStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("en");
  });

  it("shows only the language picker when switching languages from settings", () => {
    const select = vi.fn();
    render(<LanguageGate showWelcome={false} onSelect={select} />);
    expect(screen.queryByText("تخطّي")).toBeNull();
    tap("العربية");
    expect(select).toHaveBeenCalledWith("ar");
  });
});
