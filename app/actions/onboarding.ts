"use server"

import { db } from "@/lib/db"
import { careRecipient } from "@/lib/db/schema"
import { getUserId, getPrimaryRecipient } from "@/lib/auth-helpers"
import { eq } from "drizzle-orm"

export async function completeOnboarding(input: {
  name: string
  age?: string
  relationship?: string
  challenges?: string[]
}) {
  const userId = await getUserId()

  const challenges = Array.isArray(input.challenges)
    ? input.challenges
        .filter((c): c is string => typeof c === "string")
        .map((c) => c.trim().slice(0, 100))
        .filter(Boolean)
        .slice(0, 3)
    : []
  const challengeNotes = challenges.length > 0 ? challenges.join(", ") : null

  const existing = await getPrimaryRecipient(userId)
  if (existing) {
    await db
      .update(careRecipient)
      .set({
        name: input.name.trim(),
        age: input.age ? Number(input.age) : null,
        relationship: input.relationship ?? null,
        notes: challengeNotes,
      })
      .where(eq(careRecipient.id, existing.id))
  } else {
    await db.insert(careRecipient).values({
      userId,
      name: input.name.trim(),
      age: input.age ? Number(input.age) : null,
      relationship: input.relationship ?? null,
      notes: challengeNotes,
      isPrimary: true,
    })
  }

  return { ok: true }
}
