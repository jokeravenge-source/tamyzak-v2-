import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Auth from "./Auth";

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), oauth: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signInWithPassword: mocks.signIn } } }));
vi.mock("@/integrations/lovable", () => ({ lovable: { auth: { signInWithOAuth: mocks.oauth } } }));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn(), getSignupSource: vi.fn() }));
beforeEach(() => { localStorage.clear(); mocks.signIn.mockReset(); mocks.oauth.mockReset(); });
afterEach(() => { vi.useRealTimers(); cleanup(); });

describe("bilingual sign-in", () => {
  it("defaults to Arabic and changes language without losing the entered details", () => {
    render(<Auth onAuthed={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("بريد Gmail"), { target: { value: "student@gmail.com" } });
    fireEvent.change(screen.getByLabelText("كلمة المرور"), { target: { value: "example-password" } });
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByLabelText("Gmail address")).toHaveValue("student@gmail.com");
    expect(screen.getByLabelText("Password")).toHaveValue("example-password");
    expect(screen.getByRole("main")).toHaveAttribute("dir", "ltr");
    expect(localStorage.getItem("app_language_v1")).toBe("en");
  });

  it.each([
    { language: "ar", signIn: "تسجيل الدخول", signUp: "إنشاء حساب", email: "بريد Gmail", password: "كلمة المرور", show: "إظهار كلمة المرور" },
    { language: "en", signIn: "Sign in", signUp: "Create account", email: "Gmail address", password: "Password", show: "Show password" },
  ])("preserves provider, guest, booklet and form controls in the $language layout", ({ language, signIn, signUp, email, password, show }) => {
    localStorage.setItem("app_language_v1", language);
    const onGuest = vi.fn();
    render(<Auth onAuthed={vi.fn()} onGuest={onGuest} />);

    expect(screen.getByRole("main")).toHaveClass("tmz-auth");
    expect(screen.getByRole("link", { name: /ملازم السادس|Browse Sixth Scientific/ })).toHaveAttribute("href", "/malazam/");
    expect(screen.getByRole("button", { name: "Google" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Apple" })).toBeEnabled();
    expect(screen.getByRole("button", { name: signIn })).toBeDisabled();
    const emailInput = screen.getByLabelText(email);
    expect(emailInput).toHaveAttribute("dir", "ltr");
    expect(emailInput.parentElement).toHaveAttribute("dir", "ltr");
    fireEvent.change(emailInput, { target: { value: "student@gmail.com" } });
    const passwordInput = screen.getByLabelText(password);
    fireEvent.change(passwordInput, { target: { value: "example-password" } });
    expect(screen.getByRole("button", { name: signIn })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: show }));
    expect(passwordInput).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("tab", { name: signUp }));
    expect(screen.getByRole("tab", { name: signUp })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText(password)).toHaveAttribute("type", "password");
    expect(screen.getByLabelText(password)).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: /Continue as guest/ }));
    expect(onGuest).toHaveBeenCalledTimes(1);
  });

  it("explains an invalid address next to the form without submitting it", () => {
    render(<Auth onAuthed={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("بريد Gmail"), { target: { value: "student@example.com" } });
    fireEvent.change(screen.getByLabelText("كلمة المرور"), { target: { value: "example-password" } });
    fireEvent.click(screen.getByRole("button", { name: "تسجيل الدخول" }));
    expect(screen.getByRole("alert")).toHaveTextContent("gmail.com");
    expect(screen.getByLabelText("بريد Gmail")).toHaveAttribute("aria-invalid", "true");
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("re-enables social sign-in instead of loading forever when OAuth stalls", async () => {
    vi.useFakeTimers();
    mocks.oauth.mockReturnValue(new Promise(() => {}));
    render(<Auth onAuthed={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Google" }));
    expect(screen.getByRole("button", { name: "Google" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Google" })).toHaveAttribute("aria-busy", "true");

    await act(async () => { await vi.advanceTimersByTimeAsync(15000); });

    expect(screen.getByRole("button", { name: "Google" })).toBeEnabled();
    expect(screen.getByRole("alert")).toHaveTextContent("وقتًا أطول");
  });

  it("clears the social loading state when the provider returns an error", async () => {
    mocks.oauth.mockResolvedValue({ error: new Error("Popup was blocked") });
    render(<Auth onAuthed={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Apple" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Apple" })).toBeEnabled());
    expect(screen.getByRole("alert")).toHaveTextContent("Popup was blocked");
  });
});
