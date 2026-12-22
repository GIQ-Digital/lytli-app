"use server"

import { db } from "@/lib/db"
import { careRecipient } from "@/lib/db/schema"
import { desc, eq } from "drizzle-orm"
import { getActiveUserId } from "@/lib/auth-helpers"

export async function getRecipient() {
  const userId = await getActiveUserId()
  const [row] = await db
    .select()
    .from(careRecipient)
    .where(eq(careRecipient.userId, userId))
    .orderBy(desc(careRecipient.isPrimary), desc(careRecipient.createdAt))
    .limit(1)
  return row ?? null
}
