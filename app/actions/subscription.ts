"use server"

import { getUserId } from "@/lib/auth-helpers"
import type { SubscriptionRow } from "@/lib/subscription"
import { ensureSubscription } from "@/lib/subscription-store"

export async function getSubscription(): Promise<SubscriptionRow> {
  return ensureSubscription(await getUserId())
}
