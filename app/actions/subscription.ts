"use server"

import { db } from "@/lib/db"
import { subscriptions } from "@/lib/db/schema"
import { getUserId } from "@/lib/auth-helpers"
import type { SubscriptionRow } from "@/lib/subscription"
import { eq } from "drizzle-orm"

export async function getSubscription(): Promise<SubscriptionRow> {
  const userId = await getUserId()
  const rows = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1)
  if (rows[0]) return rows[0]
  const [created] = await db
    .insert(subscriptions)
    .values({ userId, plan: "free", status: "inactive" })
    .onConflictDoNothing({ target: subscriptions.userId })
    .returning()
  if (created) return created
  // A parallel request created the row first.
  const [existing] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1)
  return existing
}
