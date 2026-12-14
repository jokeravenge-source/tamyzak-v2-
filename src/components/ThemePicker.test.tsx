import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyTheme, getInitialTheme, ThemePicker, THEME_STORAGE_KEY } from "./ThemePicker";
import {
  createCustomSiteTheme,
  CUSTOM_SITE_THEME_STORAGE_KEY,
  hslToThemeColor,
  themeColorToHsl,
} from "@/lib/customSiteTheme";

const palette = { background: "#181334", primary: "#70dcd1", gradient: "#b17aff" } as const;
const readAppliedStyle = () => document.getElementById("app-theme-vars")?.textContent;

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  document.getElementById("app-theme-vars")?.remove();
  document.documentElement.classList.remove("dark", "christmas-night");
  document.body.classList.remove("dark");
});

function openEditor(language: "en" | "ar" = "en") {
  fireEvent.click(screen.getByRole("button", { name: language === "ar" ? "اختر الثيم" : "Choose theme" }));
  const chooser = within(screen.getByRole("dialog"));
  fireEvent.click(chooser.getByRole("button", { name: language === "ar" ? /ثيمي الخاص/ : /My custom theme/ }));
  return chooser;
}

it("restores Snowy Christmas and removes the decorations when a different preset is chosen", () => {
  localStorage.setItem(THEME_STORAGE_KEY, "christmas-night");
  render(<ThemePicker variant="inline" />);
  expect(getInitialTheme()).toBe("christmas-night");
  expect(readAppliedStyle()).toContain("#0c2847");
  expect(document.documentElement).toHaveClass("dark", "christmas-night");
  fireEvent.click(screen.getByRole("button", { name: "Choose theme" }));
  fireEvent.click(screen.getByRole("button", { name: "Notion Light" }));
  expect(document.documentElement).not.toHaveClass("christmas-night");
  expect(getInitialTheme()).toBe("notion-light");
  fireEvent.click(screen.getByRole("button", { name: "Snowy Christmas" }));
  expect(document.documentElement).toHaveClass("christmas-night");
  expect(getInitialTheme()).toBe("christmas-night");
});

describe("custom site themes", () => {
  it("shows the editor above presets and previews, applies and restores all three colors", () => {
    const view = render(<ThemePicker variant="inline" />);
    const chooser = openEditor();
    const custom = chooser.getByRole("button", { name: "My custom theme" });
    const preset = chooser.getByRole("button", { name: "Notion Light" });
    expect(custom.compareDocumentPosition(preset) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const original = readAppliedStyle();

    const edit = (role: string, value: string) => {
      fireEvent.click(chooser.getByRole("button", { name: role }));
      fireEvent.change(chooser.getByRole("textbox", { name: "Color hex code" }), { target: { value } });
    };
    edit("Background", palette.background);
    edit("Primary", palette.primary);
    edit("Gradient", palette.gradient);
    const preview = chooser.getByLabelText("Theme preview");
    const applied = createCustomSiteTheme(palette);
    expect(preview.style.getPropertyValue("--gradient-bg")).toContain(palette.background);
    expect(preview.style.getPropertyValue("--gradient-primary")).toBe(applied.vars["--gradient-primary"]);
    expect(readAppliedStyle()).toBe(original);

    fireEvent.click(chooser.getByRole("button", { name: "Save and apply" }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("custom");
    expect(JSON.parse(localStorage.getItem(CUSTOM_SITE_THEME_STORAGE_KEY)!)).toEqual(palette);
    expect(getInitialTheme()).toBe("custom");
    expect(document.documentElement).toHaveClass("dark");
    expect(readAppliedStyle()).toContain(palette.background);
    expect(readAppliedStyle()).toContain(applied.vars["--gradient-primary"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    view.unmount();

    render(<ThemePicker variant="inline" />);
    expect(screen.getByRole("button", { name: "Choose theme" })).toHaveTextContent("My custom theme");
    fireEvent.click(screen.getByRole("button", { name: "Choose theme" }));
    fireEvent.click(screen.getByRole("button", { name: "Notion Light" }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("notion-light");
    expect(document.documentElement).not.toHaveClass("dark");
    expect(JSON.parse(localStorage.getItem(CUSTOM_SITE_THEME_STORAGE_KEY)!)).toEqual(palette);
  });

  it("lets students adjust the spectrum and discards changes when the Arabic editor is canceled", () => {
    render(<ThemePicker language="ar" variant="inline" />);
    const chooser = openEditor("ar");
    expect(screen.getByRole("dialog")).toHaveAttribute("dir", "rtl");
    const hex = chooser.getByRole("textbox", { name: "كود اللون" });
    const initial = hex.getAttribute("value");
    fireEvent.change(chooser.getByRole("slider", { name: "درجة اللون" }), { target: { value: "160" } });
    expect(hex).not.toHaveValue(initial);
    fireEvent.change(chooser.getByRole("slider", { name: "التشبّع" }), { target: { value: "0" } });
    fireEvent.change(chooser.getByRole("slider", { name: "السطوع" }), { target: { value: "0" } });
    expect(hex).toHaveValue("#000000");
    fireEvent.change(chooser.getByRole("slider", { name: "السطوع" }), { target: { value: "100" } });
    expect(hex).toHaveValue("#ffffff");
    fireEvent.change(hex, { target: { value: "invalid" } });
    expect(chooser.getByRole("button", { name: "حفظ وتطبيق" })).toBeDisabled();
    fireEvent.click(chooser.getByRole("button", { name: "إلغاء" }));
    expect(localStorage.getItem(CUSTOM_SITE_THEME_STORAGE_KEY)).toBeNull();
    expect(chooser.queryByRole("textbox", { name: "كود اللون" })).not.toBeInTheDocument();
    fireEvent.click(chooser.getByRole("button", { name: "ثيمي الخاص" }));
    expect(chooser.getByRole("textbox", { name: "كود اللون" })).toHaveValue(initial);
  });

  it("keeps known presets and falls back safely when a saved custom palette is malformed", () => {
    localStorage.setItem("app_theme_light_default_v1", "1");
    localStorage.setItem(THEME_STORAGE_KEY, "forest");
    expect(getInitialTheme()).toBe("forest");
    localStorage.setItem(THEME_STORAGE_KEY, "custom");
    localStorage.setItem(CUSTOM_SITE_THEME_STORAGE_KEY, '{"background":"red; color: black","primary":"#000000","gradient":"#ffffff"}');
    expect(getInitialTheme()).toBe("notion-light");
    applyTheme("custom");
    expect(readAppliedStyle()).not.toContain("red; color: black");
    expect(document.documentElement).not.toHaveClass("dark");
  });

  it("round-trips extreme shades and keeps readable foregrounds for very light or very dark colors", () => {
    const samples = ["#000000", "#ffffff", "#ff00ff", "#08f381", "#009dfe", "#767676"] as const;
    for (const shade of samples) expect(hslToThemeColor(themeColorToHsl(shade))).toBe(shade);
    const dark = createCustomSiteTheme({ background: "#000000", primary: "#000000", gradient: "#101010" });
    const light = createCustomSiteTheme({ background: "#ffffff", primary: "#ffffff", gradient: "#ffff00" });
    expect(dark).toMatchObject({ mode: "dark", vars: { "--foreground": "0.000 0.000% 100.000%" } });
    expect(light).toMatchObject({ mode: "light", vars: { "--foreground": "0.000 0.000% 0.000%" } });
    expect(dark.vars["--primary"]).not.toBe(dark.vars["--background"]);
    expect(light.vars["--primary"]).not.toBe(light.vars["--background"]);
  });
});
