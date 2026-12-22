"use server"

import { db } from "@/lib/db"
import { appointments } from "@/lib/db/schema"
import { getActiveUserId } from "@/lib/auth-helpers"
import { and, eq, gte, asc } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { queueUpcomingForUser } from "@/lib/notification-queue"

const REMINDER_MINUTES = [15, 60, 1440]

export type AppointmentRow = typeof appointments.$inferSelect

export async function getAppointments(): Promise<AppointmentRow[]> {
  const userId = await getActiveUserId()
  return db
    .select()
    .from(appointments)
    .where(eq(appointments.userId, userId))
    .orderBy(asc(appointments.startsAt))
}

export async function getUpcomingAppointments(): Promise<AppointmentRow[]> {
  const userId = await getActiveUserId()
  const now = new Date()
  return db
    .select()
    .from(appointments)
    .where(and(eq(appointments.userId, userId), gte(appointments.startsAt, now)))
    .orderBy(asc(appointments.startsAt))
}

export async function addAppointment(input: {
  title: string
  doctor?: string
  location?: string
  startsAt: string // ISO instant with its offset, e.g. from Date.toISOString()
  reminderMinutes?: number
  notes?: string
}) {
  const userId = await getActiveUserId()
  if (!input.title?.trim()) throw new Error("Title required")
  // A date without an offset would be read in the server's time zone and saved hours off.
  const startsAt = /(?:Z|[+-]\d{2}:\d{2})$/.test(input.startsAt ?? "") ? new Date(input.startsAt) : null
  if (!startsAt || Number.isNaN(startsAt.getTime())) throw new Error("Date required")
  const reminderMinutes = REMINDER_MINUTES.includes(input.reminderMinutes ?? 60) ? (input.reminderMinutes ?? 60) : 60
  await db.insert(appointments).values({
    userId,
    title: input.title.trim(),
    doctor: input.doctor?.trim() || null,
    location: input.location?.trim() || null,
    startsAt,
    reminderMinutes,
    notes: input.notes?.trim() || null,
  })
  after(() => queueUpcomingForUser(userId).catch((err) => console.error("[appointments] Queue failed:", err)))
  revalidatePath("/schedule")
  revalidatePath("/home")
  return { ok: true }
}

export async function deleteAppointment(id: number) {
  const userId = await getActiveUserId()
  await db.delete(appointments).where(and(eq(appointments.id, id), eq(appointments.userId, userId)))
  revalidatePath("/schedule")
  revalidatePath("/home")
  return { ok: true }
}
