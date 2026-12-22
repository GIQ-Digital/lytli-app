import "server-only"

import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { careRecipient } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { hasAccess } from "@/lib/subscription"
import { ensureSubscription } from "@/lib/subscription-store"

export async function getSession() {
  return auth.api.getSession({ headers: await headers() })
}

export async function getCurrentUser() {
  const session = await getSession()
  return session?.user ?? null
}

export async function getUserId() {
  const user = await getCurrentUser()
  if (!user) throw new Error("Unauthorized")
  return user.id
}

/**
 * The user's id, only while they are in the trial or subscribed; otherwise sends them to the
 * subscription screen. Every page and action that is part of the paid app must use this one,
 * because the layout does not run again on in-app navigation.
 */
export async function getActiveUserId() {
  const userId = await getUserId()
  if (!hasAccess(await ensureSubscription(userId))) redirect("/billing")
  return userId
}

export async function getPrimaryRecipient(userId: string) {
  const rows = await db
    .select()
    .from(careRecipient)
    .where(eq(careRecipient.userId, userId))
    .limit(1)
  return rows[0] ?? null
}
