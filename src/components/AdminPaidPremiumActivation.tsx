import { useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { STUDENT_PREMIUM_PLANS } from "../../supabase/functions/_shared/student-premium-plans";

const errors: Record<string, string> = {
  incorrect_plan_amount: "The received amount does not match the plan.",
  invalid_payment_reference: "Use the transfer reference with a provider prefix, for example wallet:123456.",
  payment_reference_already_used: "This payment reference has already been used.",
  permanent_premium: "This account already has permanent Premium.",
  unknown_student: "This student account no longer exists.",
};

export default function AdminPaidPremiumActivation({ studentId, name, onActivated }: {
  studentId: string;
  name: string;
  onActivated: (expiresAt: string, alreadyRecorded: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [planId, setPlanId] = useState("weekly");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const plan = STUDENT_PREMIUM_PLANS.find(p => p.id === planId)!;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (!amount.trim() || Number(amount) !== plan.amountIqd) return setError(errors.incorrect_plan_amount);
    if (!/^[A-Za-z0-9:_./-]{6,120}$/.test(reference.trim())) return setError(errors.invalid_payment_reference);
    setBusy(true);
    try {
      const result = await supabase.functions.invoke("admin-manage-users", {
        body: { action: "activate_paid_premium", user_id: studentId, plan: plan.id, amount_iqd: Number(amount), payment_reference: reference.trim() },
      });
      if (result.error || !result.data?.ok || !Number.isFinite(Date.parse(result.data?.expires_at))) {
        setError(errors[result.data?.error] ?? "Activation could not be confirmed. If you retry, use the same transfer reference.");
        return;
      }
      onActivated(result.data.expires_at, result.data.already_recorded === true);
      setOpen(false);
      setAmount("");
      setReference("");
    } catch {
      setError("Activation could not be confirmed. If you retry, use the same transfer reference.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { setError(""); setOpen(next); } }}>
      <DialogTrigger asChild><Button variant="outline" size="sm">Record paid plan</Button></DialogTrigger>
      <DialogContent>
        <DialogTitle>Activate paid Premium</DialogTitle>
        <DialogDescription>Verify the transfer outside Tamayzak before granting access to {name}. This does not charge anyone.</DialogDescription>
        <form onSubmit={submit} className="grid gap-3" aria-busy={busy}>
          <label className="grid gap-1 text-sm font-semibold">Plan
            <select value={planId} disabled={busy} onChange={(event) => { setPlanId(event.target.value); setError(""); }} className="min-h-11 rounded-xl border border-border bg-background px-3">
              {STUDENT_PREMIUM_PLANS.map(p => <option key={p.id} value={p.id}>{p.name.en} · {p.amountIqd.toLocaleString("en-GB")} IQD</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Amount received (IQD)
            <input value={amount} disabled={busy} onChange={(event) => setAmount(event.target.value)} type="number" min="1" step="1" required className="min-h-11 rounded-xl border border-border bg-background px-3" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">Payment reference
            <input value={reference} disabled={busy} onChange={(event) => setReference(event.target.value)} required maxLength={120} placeholder="Provider:transfer-ID" autoComplete="off" className="min-h-11 rounded-xl border border-border bg-background px-3" />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy} className="min-h-11">{busy ? "Recording…" : "Confirm received payment and activate"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
