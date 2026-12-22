import { and, eq, isNull } from "drizzle-orm"
import { db } from "@/lib/db"
import { subscriptions } from "@/lib/db/schema"
import { TRIAL_DAYS } from "@/lib/pricing"
import { hasAccess, type SubscriptionRow } from "@/lib/subscription"

const DAY_MS = 24 * 60 * 60 * 1000

export async function findSubscription(userId: string): Promise<SubscriptionRow | null> {
  const [row] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1)
  return row ?? null
}

/** "inactive" is the status of accounts created before the trial became automatic: they never had one. */
function neverStartedTrial(sub: SubscriptionRow) {
  return sub.status === "inactive" && !sub.stripeSubscriptionId
}

/**
 * Returns the user's subscription, starting the free trial on the first call.
 * A trial starts only once: every later status (ended, subscribed, canceled) is kept.
 */
export async function ensureSubscription(userId: string): Promise<SubscriptionRow> {
  const existing = await findSubscription(userId)
  if (existing && !neverStartedTrial(existing)) return existing

  const trial = {
    plan: "pro",
    status: "trialing",
    currentPeriodEnd: new Date(Date.now() + TRIAL_DAYS * DAY_MS),
    updatedAt: new Date(),
  }
  // The condition makes parallel requests start a single trial.
  const [started] = await db
    .insert(subscriptions)
    .values({ userId, ...trial })
    .onConflictDoUpdate({
      target: subscriptions.userId,
      set: trial,
      setWhere: and(eq(subscriptions.status, "inactive"), isNull(subscriptions.stripeSubscriptionId)),
    })
    .returning()
  return started ?? (await findSubscription(userId))!
}

/** For background jobs: checks access without starting a trial for someone who is not using the app. */
export async function userHasAccess(userId: string) {
  const sub = await findSubscription(userId)
  return !sub || neverStartedTrial(sub) || hasAccess(sub)
}
