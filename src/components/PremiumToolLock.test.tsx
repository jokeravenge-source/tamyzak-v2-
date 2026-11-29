import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PremiumToolLock from "./PremiumToolLock";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

beforeEach(() => rpc.mockReset());
afterEach(cleanup);
describe("Premium lock screen", () => {
  it.each(["en", "ar"] as const)("links the %s unlock action directly to Instagram", (language) => {
    const onBack = vi.fn();
    render(<PremiumToolLock language={language} loading={false} onBack={onBack} />);
    expect(screen.getByRole("main")).toHaveAttribute("dir", language === "ar" ? "rtl" : "ltr");
    expect(screen.getByRole("link")).toHaveAttribute("href", "https://www.instagram.com/s_o_v_e0/");
    expect(screen.getByRole("link")).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("@s_o_v_e0")).toHaveAttribute("dir", "ltr");
    fireEvent.click(screen.getByRole("button", { name: language === "ar" ? "رجوع" : "Back" }));
    expect(onBack).toHaveBeenCalledOnce();
  });
  it("takes a student from a locked tool to the available plans", () => {
    const onPlans = vi.fn();
    render(<PremiumToolLock language="ar" loading={false} onBack={vi.fn()} onPlans={onPlans} />);
    fireEvent.click(screen.getByRole("button", { name: "شوف باقات بريميوم" }));
    expect(onPlans).toHaveBeenCalledOnce();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
  it("does not show an upgrade action until membership has been checked", () => {
    render(<PremiumToolLock language="en" loading onBack={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking your membership");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
  it("shows the campaign-code field in the English interface", () => {
    render(<PremiumToolLock language="en" loading={false} onBack={vi.fn()} />);
    expect(screen.getByLabelText("Campaign code")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unlock all tools" })).toBeInTheDocument();
  });
  it("offers points redemption directly from a locked tool", async () => {
    rpc.mockResolvedValue({ data: 1000, error: null });
    render(<PremiumToolLock language="en" loading={false} userId="student" onBack={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Redeem 1,000 points" })).toBeEnabled());
    expect(rpc).toHaveBeenCalledExactlyOnceWith("points_balance");
  });
  it("redeems the Arabic campaign word and refreshes access", async () => {
    rpc.mockResolvedValue({ data: { ok: true, expires_at: "2026-11-08T07:00:00Z" }, error: null });
    const onUnlocked = vi.fn();
    render(<PremiumToolLock language="ar" loading={false} onBack={vi.fn()} onUnlocked={onUnlocked} />);
    fireEvent.change(screen.getByLabelText("كلمة الحملة"), { target: { value: "  المستقبل  " } });
    fireEvent.click(screen.getByRole("button", { name: "افتح كل الأدوات" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("redeem_premium_promo", { _code: "المستقبل" }));
    expect(onUnlocked).toHaveBeenCalledOnce();
  });
  it("shows a useful error for an invalid campaign word", async () => {
    rpc.mockResolvedValue({ data: { ok: false, reason: "invalid_code" }, error: null });
    render(<PremiumToolLock language="ar" loading={false} onBack={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("كلمة الحملة"), { target: { value: "خطأ" } });
    fireEvent.click(screen.getByRole("button", { name: "افتح كل الأدوات" }));
    expect(await screen.findByRole("status")).toHaveTextContent("الكلمة غير صحيحة");
  });
});
