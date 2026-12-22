import type { subscriptions } from "@/lib/db/schema"

export type SubscriptionRow = typeof subscriptions.$inferSelect

export const FREE_SESSION_LIMIT = 5
export const FREE_FAMILY_SEATS = 2
export const PRO_FAMILY_SEATS = 6

/** End of the current period in Unix seconds. trial_end stays set after the trial, so it only counts while trialing. */
export function subscriptionPeriodEnd(sub: {
  status: string
  trial_end: number | null
  items?: { data?: { current_period_end?: number }[] }
}) {
  const periodEnd = sub.items?.data?.[0]?.current_period_end ?? null
  return sub.status === "trialing" ? (sub.trial_end ?? periodEnd) : periodEnd
}

export function isPro(sub: Pick<SubscriptionRow, "plan" | "status">) {
  // past_due keeps access while Stripe retries the card, matching the webhook.
  return sub.plan === "pro" && ["active", "trialing", "past_due"].includes(sub.status)
}
