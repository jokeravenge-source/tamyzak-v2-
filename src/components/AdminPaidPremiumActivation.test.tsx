import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminPaidPremiumActivation from "./AdminPaidPremiumActivation";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
beforeEach(() => invoke.mockReset());
afterEach(cleanup);

function fill(plan: "weekly" | "monthly", amount: number) {
  const onActivated = vi.fn();
  render(<AdminPaidPremiumActivation studentId="student" name="Test Student" onActivated={onActivated} />);
  fireEvent.click(screen.getByRole("button", { name: "Record paid plan" }));
  fireEvent.change(screen.getByLabelText("Plan"), { target: { value: plan } });
  fireEvent.change(screen.getByLabelText("Amount received (IQD)"), { target: { value: String(amount) } });
  fireEvent.change(screen.getByLabelText("Payment reference"), { target: { value: "wallet:test123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm received payment and activate" }));
  return onActivated;
}
describe("Admin paid Premium activation", () => {
  it.each([["weekly", 2000], ["monthly", 6000]] as const)("records a confirmed %s transfer", async (plan, amount) => {
    invoke.mockResolvedValue({ data: { ok: true, expires_at: "2026-12-30T10:00:00Z" }, error: null });
    const onActivated = fill(plan, amount);
    await waitFor(() => expect(onActivated).toHaveBeenCalledExactlyOnceWith("2026-12-30T10:00:00Z", false));
    expect(invoke).toHaveBeenCalledExactlyOnceWith("admin-manage-users", { body: {
      action: "activate_paid_premium", user_id: "student", plan, amount_iqd: amount, payment_reference: "wallet:test123456",
    }});
  });
  it("does not submit an underpayment", async () => {
    const onActivated = fill("monthly", 2000);
    expect(await screen.findByRole("alert")).toHaveTextContent("does not match");
    expect(invoke).not.toHaveBeenCalled();
    expect(onActivated).not.toHaveBeenCalled();
  });
  it("keeps the reference on a failed activation and does not claim access", async () => {
    invoke.mockResolvedValue({ data: { ok: false, error: "payment_reference_already_used" }, error: null });
    const onActivated = fill("weekly", 2000);
    expect(await screen.findByRole("alert")).toHaveTextContent("already been used");
    expect(screen.getByLabelText("Payment reference")).toHaveValue("wallet:test123456");
    expect(onActivated).not.toHaveBeenCalled();
  });
});
