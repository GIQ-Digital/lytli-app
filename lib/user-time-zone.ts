import "server-only"

import { cache } from "react"
import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { notificationPrefs } from "@/lib/db/schema"
import { resolveTimeZone } from "@/lib/timezone"

/** The user's saved time zone. The server runs in UTC, so "today" must always be computed with this. */
export const getUserTimeZone = cache(async (userId: string) => {
  const [pref] = await db
    .select({ timeZone: notificationPrefs.timeZone })
    .from(notificationPrefs)
    .where(eq(notificationPrefs.userId, userId))
    .limit(1)
  return resolveTimeZone(pref?.timeZone)
})
