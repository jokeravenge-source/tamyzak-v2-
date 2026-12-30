import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App";
import { HelmetProvider } from "react-helmet-async";
const renderApp = () => render(<HelmetProvider><App /></HelmetProvider>);
import { LanguageGate, LANGUAGE_STORAGE_KEY } from "./components/LanguageGate";
import { usageIntroAnswered } from "./lib/usageIntro";

const auth = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: {
    getSession: auth.getSession,
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  } },
}));
vi.mock("@/hooks/useFlightStudySync", () => ({ useFlightStudySync: vi.fn() }));
vi.mock("@/hooks/useSubscription", () => ({
  useSubscription: () => ({ isPremium: false, loading: false, userId: null }),
}));
vi.mock("@/components/PointsAwardOverlay", () => ({ default: () => null }));
vi.mock("@/components/FeatureUnlockCelebration", () => ({ default: () => null }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  window.history.replaceState(null, "", "/");
  localStorage.clear();
  sessionStorage.clear();
  auth.getSession.mockReset();
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
});

afterEach(() => {
  cleanup();
  document.documentElement.lang = "en";
  document.documentElement.removeAttribute("dir");
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it.each([
  { language: "en", option: "English", direction: "ltr", signIn: "Welcome back" },
  { language: "ar", option: "العربية", direction: "rtl", signIn: "أهلاً بعودتك" },
])("introduces Tamayzak before sign-in and remembers $language", async ({ language, option, direction, signIn }) => {
  const view = renderApp();
  expect(screen.getByRole("heading", { name: /هلا بيك بتميّزك!/ })).toBeVisible();
  expect(screen.queryByRole("tablist")).toBeNull();
  if (language === "en") fireEvent.click(screen.getByRole("button", { name: "English" }));
  expect(screen.getByRole("heading", { name: language === "en" ? /Welcome to Tamayzak!/ : /هلا بيك بتميّزك!/ })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: language === "en" ? "Next" : "التالي" }));
  expect(screen.getByRole("heading", { name: language === "en" ? /Let’s work it out/ : /خلّ نفهمها سوا/ })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: language === "en" ? "Skip" : "تخطّي" }));
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });

  expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe(language);
  expect(usageIntroAnswered()).toBe(true);
  expect(document.documentElement).toHaveAttribute("lang", language);
  expect(document.documentElement).toHaveAttribute("dir", direction);
  expect(screen.getByRole("heading", { name: signIn })).toBeVisible();

  view.unmount();
  renderApp();
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  expect(screen.queryByRole("heading", { name: /Welcome to Tamayzak|هلا بيك بتميّزك/ })).toBeNull();
  expect(screen.getByRole("heading", { name: signIn })).toBeVisible();
});

it("opens the language choices immediately when changing a preference", () => {
  const onSelect = vi.fn();
  render(<LanguageGate onSelect={onSelect} showWelcome={false} />);
  expect(screen.getByRole("heading", { name: "تحب تستخدم تميّزك بأي لغة؟" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "تخطّي" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "English" }));
  expect(onSelect).toHaveBeenCalledWith("en");
});

it("changes the sign-in language without remounting the form", async () => {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, "ar");
  renderApp();
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  fireEvent.change(screen.getByLabelText("بريد Gmail"), { target: { value: "student@gmail.com" } });
  fireEvent.click(screen.getByRole("button", { name: "English" }));
  expect(screen.getByLabelText("Gmail address")).toHaveValue("student@gmail.com");
  expect(document.documentElement).toHaveAttribute("lang", "en");
  expect(document.documentElement).toHaveAttribute("dir", "ltr");
});
