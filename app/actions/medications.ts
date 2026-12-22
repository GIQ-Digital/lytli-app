"use server"

import { db } from "@/lib/db"
import { medications, medLogs } from "@/lib/db/schema"
import { getActiveUserId } from "@/lib/auth-helpers"
import { and, eq, gte } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { hasInvalidTimes, normalizeTime, parseTimes } from "@/lib/schedule"
import { localDateKey, zonedParts } from "@/lib/timezone"
import { getUserTimeZone } from "@/lib/user-time-zone"
import { after } from "next/server"
import { notifyFamily } from "@/lib/family-notify"
import { queueUpcomingForUser } from "@/lib/notification-queue"

function notifyFamilyOfDose(userId: string, medName: string, status: "taken" | "missed") {
  after(() =>
    notifyFamily(
      userId,
      { pt: "Atualização de medicamento", en: "Medication update", es: "Actualización de medicamento" },
      status === "taken"
        ? {
            pt: `${medName} foi marcado como tomado`,
            en: `${medName} was marked as done`,
            es: `${medName} fue marcado como tomado`,
          }
        : {
            pt: `${medName} foi marcado como perdido`,
            en: `${medName} was marked as missed`,
            es: `${medName} fue marcado como omitido`,
          },
    ),
  )
}

/** Today's date where the user lives, not on the server. */
async function userTodayKey(userId: string) {
  return localDateKey(new Date(), await getUserTimeZone(userId))
}

function cleanTimes(times: string | undefined) {
  if (!times?.trim()) return null
  if (hasInvalidTimes(times)) throw new Error("Invalid time")
  return parseTimes(times).join(",") || null
}

export type MedRow = typeof medications.$inferSelect

export async function getMedications(): Promise<MedRow[]> {
  const userId = await getActiveUserId()
  return db
    .select()
    .from(medications)
    .where(and(eq(medications.userId, userId), eq(medications.active, true)))
    .orderBy(medications.createdAt)
}

export async function addMedication(input: {
  name: string
  dosage?: string
  frequency?: string
  times?: string
  notes?: string
}) {
  const userId = await getActiveUserId()
  if (!input.name?.trim()) throw new Error("Name required")
  await db.insert(medications).values({
    userId,
    name: input.name.trim(),
    dosage: input.dosage?.trim() || null,
    frequency: input.frequency?.trim() || null,
    times: cleanTimes(input.times),
    notes: input.notes?.trim() || null,
  })
  after(() => queueUpcomingForUser(userId).catch((err) => console.error("[medications] Queue failed:", err)))
  revalidatePath("/medications")
  revalidatePath("/home")
  revalidatePath("/schedule")
  return { ok: true }
}

export async function deleteMedication(id: number) {
  const userId = await getActiveUserId()
  await db.update(medications).set({ active: false }).where(and(eq(medications.id, id), eq(medications.userId, userId)))
  revalidatePath("/medications")
  revalidatePath("/home")
  return { ok: true }
}

export async function updateMedication(
  id: number,
  input: { name: string; dosage?: string; frequency?: string; times?: string; notes?: string },
) {
  const userId = await getActiveUserId()
  if (!Number.isInteger(id) || id <= 0) throw new Error("Invalid id")
  if (!input.name?.trim()) throw new Error("Name required")
  await db
    .update(medications)
    .set({
      name: input.name.trim().slice(0, 120),
      dosage: input.dosage?.trim().slice(0, 60) || null,
      frequency: input.frequency?.trim().slice(0, 60) || null,
      times: cleanTimes(input.times),
      notes: input.notes?.trim().slice(0, 500) || null,
    })
    .where(and(eq(medications.id, id), eq(medications.userId, userId)))
  after(() => queueUpcomingForUser(userId).catch((err) => console.error("[medications] Queue failed:", err)))
  revalidatePath("/medications")
  revalidatePath("/home")
  revalidatePath("/schedule")
  return { ok: true }
}

export type DoseStatus = "pending" | "taken" | "missed"

/** Set today's status for one dose. "pending" removes the log row. */
export async function setDoseStatus(medicationId: number, time: string, status: DoseStatus) {
  const userId = await getActiveUserId()
  if (!["pending", "taken", "missed"].includes(status)) throw new Error("Invalid status")
  if (normalizeTime(time) !== time) throw new Error("Invalid time")

  const [med] = await db
    .select({ id: medications.id, name: medications.name })
    .from(medications)
    .where(and(eq(medications.id, medicationId), eq(medications.userId, userId)))
    .limit(1)
  if (!med) throw new Error("Not found")

  const scheduledFor = `${await userTodayKey(userId)} ${time}`
  const match = and(
    eq(medLogs.userId, userId),
    eq(medLogs.medicationId, medicationId),
    eq(medLogs.scheduledFor, scheduledFor),
  )
  const existing = await db.select().from(medLogs).where(match).limit(1)

  if (status === "pending") {
    if (existing.length > 0) await db.delete(medLogs).where(match)
  } else if (existing.length > 0) {
    await db.update(medLogs).set({ status }).where(eq(medLogs.id, existing[0].id))
  } else {
    await db.insert(medLogs).values({ userId, medicationId, scheduledFor, status })
  }
  if (status !== "pending" && existing[0]?.status !== status) notifyFamilyOfDose(userId, med.name, status)
  revalidatePath("/medications")
  revalidatePath("/home")
  return { ok: true }
}

/** Toggle a specific dose (medication at a given "HH:mm") as taken for today. */
export async function toggleDose(medicationId: number, time: string) {
  const userId = await getActiveUserId()
  if (normalizeTime(time) !== time) throw new Error("Invalid time")
  const scheduledFor = `${await userTodayKey(userId)} ${time}`
  const existing = await db
    .select()
    .from(medLogs)
    .where(
      and(
        eq(medLogs.userId, userId),
        eq(medLogs.medicationId, medicationId),
        eq(medLogs.scheduledFor, scheduledFor),
      ),
    )
    .limit(1)

  const becameTaken = existing.length === 0 || existing[0].status !== "taken"
  if (existing.length > 0 && existing[0].status !== "taken") {
    await db.update(medLogs).set({ status: "taken" }).where(eq(medLogs.id, existing[0].id))
  } else if (existing.length > 0) {
    await db.delete(medLogs).where(eq(medLogs.id, existing[0].id))
  } else {
    await db.insert(medLogs).values({ userId, medicationId, scheduledFor, status: "taken" })
  }
  if (becameTaken) {
    const [med] = await db
      .select({ name: medications.name })
      .from(medications)
      .where(and(eq(medications.id, medicationId), eq(medications.userId, userId)))
      .limit(1)
    if (med) notifyFamilyOfDose(userId, med.name, "taken")
  }
  revalidatePath("/medications")
  revalidatePath("/home")
  return { ok: true }
}

export type Dose = {
  medicationId: number
  name: string
  dosage: string | null
  note: string | null
  time: string
  taken: boolean
  status: DoseStatus
}

/** Build today's dose list from the user's medications + today's logs. */
export async function getTodaySchedule(): Promise<Dose[]> {
  const userId = await getActiveUserId()
  const meds = await getMedications()
  const day = await userTodayKey(userId)

  const logs = await db
    .select()
    .from(medLogs)
    .where(and(eq(medLogs.userId, userId), gte(medLogs.scheduledFor, `${day} `)))

  const statusMap = new Map<string, DoseStatus>()
  for (const l of logs) {
    if (!l.scheduledFor.startsWith(day)) continue
    statusMap.set(`${l.medicationId}@${l.scheduledFor.split(" ")[1]}`, l.status === "missed" ? "missed" : "taken")
  }

  const doses: Dose[] = []
  for (const m of meds) {
    for (const time of parseTimes(m.times)) {
      const status = statusMap.get(`${m.id}@${time}`) ?? "pending"
      doses.push({
        medicationId: m.id,
        name: m.name,
        dosage: m.dosage,
        note: m.notes,
        time,
        taken: status === "taken",
        status,
      })
    }
  }
  doses.sort((a, b) => a.time.localeCompare(b.time))
  return doses
}

export type WeekDay = { date: string; expected: number; taken: number }

/** The last 7 days, oldest first, with how many doses were due and how many were marked as taken. */
export async function getWeekDoses(): Promise<WeekDay[]> {
  const userId = await getActiveUserId()
  const [meds, timeZone] = await Promise.all([getMedications(), getUserTimeZone(userId)])
  const todayUtc = Date.parse(`${localDateKey(new Date(), timeZone)}T00:00:00Z`)
  const dates = Array.from({ length: 7 }, (_, i) => new Date(todayUtc - (6 - i) * 86_400_000).toISOString().slice(0, 10))

  const logs = await db
    .select()
    .from(medLogs)
    .where(and(eq(medLogs.userId, userId), eq(medLogs.status, "taken"), gte(medLogs.scheduledFor, `${dates[0]} `)))
  const taken = new Set(logs.map((l) => `${l.medicationId}@${l.scheduledFor}`))

  return dates.map((date) => {
    let expected = 0
    let done = 0
    for (const m of meds) {
      const added = zonedParts(m.createdAt, timeZone)
      const addedAt = `${added.year}-${added.month}-${added.day} ${added.hour}:${added.minute}`
      for (const time of parseTimes(m.times)) {
        const slot = `${date} ${time}`
        const isTaken = taken.has(`${m.id}@${slot}`)
        // Doses from before the medication was added were never due.
        if (!isTaken && slot < addedAt) continue
        expected++
        if (isTaken) done++
      }
    }
    return { date, expected, taken: done }
  })
}
