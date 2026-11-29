export const STUDENT_PREMIUM_PLANS = [
  {
    id: "weekly", amountIqd: 2000,
    name: { ar: "أسبوعي", en: "Weekly" },
    term: { ar: "٧ أيام", en: "7 days" },
  },
  {
    id: "monthly", amountIqd: 6000,
    name: { ar: "شهري", en: "Monthly" },
    term: { ar: "شهر واحد", en: "1 month" },
  },
] as const;

export function findStudentPremiumPlan(id: unknown) {
  return STUDENT_PREMIUM_PLANS.find(plan => plan.id === id);
}
