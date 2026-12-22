import type { subscriptions } from "@/lib/db/schema"

export type SubscriptionRow = typeof subscriptions.$inferSelect

export const FAMILY_SEATS = 6

const DAY_MS = 24 * 60 * 60 * 1000

/** End of the current period in Unix seconds. trial_end stays set after the trial, so it only counts while trialing. */
export function subscriptionPeriodEnd(sub: {
  status: string
  trial_end: number | null
  items?: { data?: { current_period_end?: number }[] }
}) {
  const periodEnd = sub.items?.data?.[0]?.current_period_end ?? null
  return sub.status === "trialing" ? (sub.trial_end ?? periodEnd) : periodEnd
}

/** The trial that starts by itself at sign-up. No card is on file, so there is no Stripe subscription behind it. */
export function isSignupTrial(sub: Pick<SubscriptionRow, "status" | "stripeSubscriptionId">) {
  return sub.status === "trialing" && !sub.stripeSubscriptionId
}

/** Whether the user has subscribed through Stripe, including while the rest of their trial runs. */
export function isSubscribed(sub: Pick<SubscriptionRow, "plan" | "status" | "stripeSubscriptionId">) {
  // past_due keeps access while Stripe retries the card, matching the webhook.
  return sub.plan === "pro" && ["active", "trialing", "past_due"].includes(sub.status) && !isSignupTrial(sub)
}

export function hasAccess(
  sub: Pick<SubscriptionRow, "plan" | "status" | "stripeSubscriptionId" | "currentPeriodEnd">,
  now = new Date(),
) {
  if (isSignupTrial(sub)) return sub.currentPeriodEnd !== null && sub.currentPeriodEnd > now
  return isSubscribed(sub)
}

/** Days left in any trial, rounded up; null when the user is not in one. */
export function trialDaysLeft(sub: Pick<SubscriptionRow, "status" | "currentPeriodEnd">, now = new Date()) {
  if (sub.status !== "trialing" || !sub.currentPeriodEnd) return null
  return Math.max(0, Math.ceil((sub.currentPeriodEnd.getTime() - now.getTime()) / DAY_MS))
}
