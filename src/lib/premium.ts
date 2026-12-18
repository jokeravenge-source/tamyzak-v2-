export const PREMIUM_INSTAGRAM_URL = "https://www.instagram.com/s_o_v_e0/";
// Manual activations are live subscriptions, independent of Paddle test mode.
export const PREMIUM_ENVIRONMENT = "live";
export const PREMIUM_ACCESS_CHANGED_EVENT = "app:premium-access-changed";
// Keep the offer in sync with redeem_premium_with_points.
export const PREMIUM_POINTS_COST = 1000;
export const PREMIUM_POINTS_OFFER = {
  ar: `كل ${PREMIUM_POINTS_COST.toLocaleString("ar-IQ")} نقطة تفتح لك ٣ أيام بريميوم.`,
  en: `Every ${PREMIUM_POINTS_COST.toLocaleString("en")} points gives you 3 days of Premium.`,
} as const;

export { FREE_DAY_ENDS_AT, isPremiumTool, isStudentToolVisible } from "../../supabase/functions/_shared/studentToolAccess";

// "المستقبل" campaign: Sunday, Nov 8 2026 at 10:00 AM Baghdad (UTC+3).
// The database remains the authority; this timestamp only schedules a timely
// entitlement refresh for students who leave the app open across the deadline.
export const PREMIUM_PROMO_ENDS_AT = Date.parse("2026-11-08T07:00:00Z");

export function openPremiumInstagram() {
  // Same-tab navigation also works in mobile in-app browsers with popup blocking.
  window.location.assign(PREMIUM_INSTAGRAM_URL);
}

export type PremiumSubscription = {
  status: string;
  current_period_end: string | null;
  environment: string;
};

export function hasActivePremiumSubscription(
  subscription: PremiumSubscription | null,
  environment: string,
  now = Date.now(),
): boolean {
  // Match the existing has_active_premium SQL policy, including billing grace.
  if (!subscription || subscription.environment !== environment ||
    !["active", "trialing", "past_due"].includes(subscription.status)) return false;
  return subscription.current_period_end === null ||
    new Date(subscription.current_period_end).getTime() > now;
}
