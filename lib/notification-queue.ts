import { and, eq, gte, isNull, lt } from "drizzle-orm"
import { start } from "workflow/api"
import { db } from "@/lib/db"
import { appointments, medications, notificationPrefs, notificationQueue, subscriptions } from "@/lib/db/schema"
import { isSignupTrial } from "@/lib/subscription"
import { findSubscription, userHasAccess } from "@/lib/subscription-store"
import { parseTimes } from "@/lib/schedule"
import { localDateKey, resolveTimeZone, zonedTimeToUtc } from "@/lib/timezone"
import { deliverScheduledNotification } from "@/workflows/scheduled-notification"

const DAY_MS = 24 * 60 * 60_000
const MINUTE_MS = 60_000
// Longest reminder the app offers (1 day before the appointment).
const MAX_APPOINTMENT_LEAD_MS = DAY_MS
// A reminder queued a few seconds late is still delivered instead of dropped.
const GRACE_MS = 2 * 60_000

export type MedicationPayload = { medicationId: number; time: string; localDate: string }
export type AppointmentPayload = { appointmentId: number; startsAt: string }
export type TrialPayload = { trialEndsAt: string }

type QueueRow = typeof notificationQueue.$inferInsert

async function buildUserReminders(userId: string, now: Date): Promise<QueueRow[]> {
  const [pref] = await db
    .select({ timeZone: notificationPrefs.timeZone })
    .from(notificationPrefs)
    .where(eq(notificationPrefs.userId, userId))
    .limit(1)
  const timeZone = resolveTimeZone(pref?.timeZone)
  const from = now.getTime() - GRACE_MS
  const until = now.getTime() + DAY_MS
  const rows: QueueRow[] = []

  const meds = await db
    .select({ id: medications.id, times: medications.times })
    .from(medications)
    .where(and(eq(medications.userId, userId), eq(medications.active, true)))

  const dates = [...new Set([localDateKey(now, timeZone), localDateKey(new Date(until), timeZone)])]
  for (const med of meds) {
    for (const localDate of dates) {
      for (const time of parseTimes(med.times)) {
        const at = zonedTimeToUtc(localDate, time, timeZone)
        if (at.getTime() < from || at.getTime() >= until) continue
        const payload: MedicationPayload = { medicationId: med.id, time, localDate }
        rows.push({
          userId,
          type: "medication",
          dedupeKey: `med:${med.id}:${localDate}:${time}`,
          scheduledAt: at,
          payload,
        })
      }
    }
  }

  const appts = await db
    .select({ id: appointments.id, startsAt: appointments.startsAt, reminderMinutes: appointments.reminderMinutes })
    .from(appointments)
    .where(
      and(
        eq(appointments.userId, userId),
        gte(appointments.startsAt, new Date(from)),
        lt(appointments.startsAt, new Date(until + MAX_APPOINTMENT_LEAD_MS)),
      ),
    )

  for (const appt of appts) {
    const remindAt = appt.startsAt.getTime() - appt.reminderMinutes * MINUTE_MS
    if (remindAt < from || remindAt >= until) continue
    const payload: AppointmentPayload = { appointmentId: appt.id, startsAt: appt.startsAt.toISOString() }
    rows.push({
      userId,
      type: "appointment",
      dedupeKey: `appt:${appt.id}:${appt.startsAt.toISOString()}`,
      scheduledAt: new Date(remindAt),
      payload,
    })
  }

  // One day before the trial ends, because reminders stop with it.
  const sub = await findSubscription(userId)
  if (sub?.currentPeriodEnd && isSignupTrial(sub)) {
    const noticeAt = sub.currentPeriodEnd.getTime() - DAY_MS
    if (noticeAt >= from && noticeAt < until) {
      const payload: TrialPayload = { trialEndsAt: sub.currentPeriodEnd.toISOString() }
      rows.push({
        userId,
        type: "trial",
        dedupeKey: `trial:${userId}`,
        scheduledAt: new Date(noticeAt),
        payload,
      })
    }
  }

  return rows
}

/** Starts a delivery workflow for every queued reminder that does not have one yet. */
async function startPendingDeliveries(userId: string, now: Date) {
  const pending = await db
    .select({ id: notificationQueue.id, scheduledAt: notificationQueue.scheduledAt })
    .from(notificationQueue)
    .where(
      and(
        eq(notificationQueue.userId, userId),
        eq(notificationQueue.sent, false),
        isNull(notificationQueue.runId),
        gte(notificationQueue.scheduledAt, new Date(now.getTime() - GRACE_MS)),
      ),
    )

  let started = 0
  for (const row of pending) {
    try {
      const run = await start(deliverScheduledNotification, [row.id, row.scheduledAt.toISOString()])
      await db.update(notificationQueue).set({ runId: run.runId }).where(eq(notificationQueue.id, row.id))
      started++
    } catch (err) {
      console.error("[notification-queue] Failed to start delivery:", row.id, err)
    }
  }
  return started
}

/** Queues the user's medication, appointment and trial reminders for the next 24 hours. Safe to call repeatedly. */
export async function queueUpcomingForUser(userId: string, now = new Date()) {
  if (!(await userHasAccess(userId))) return { reminders: 0, scheduled: 0 }
  const rows = await buildUserReminders(userId, now)
  if (rows.length > 0) {
    await db.insert(notificationQueue).values(rows).onConflictDoNothing({ target: notificationQueue.dedupeKey })
  }
  const scheduled = await startPendingDeliveries(userId, now)
  return { reminders: rows.length, scheduled }
}

export async function queueUpcomingForAllUsers(now = new Date()) {
  const [medUsers, apptUsers, trialUsers] = await Promise.all([
    db.selectDistinct({ userId: medications.userId }).from(medications).where(eq(medications.active, true)),
    db
      .selectDistinct({ userId: appointments.userId })
      .from(appointments)
      .where(
        and(
          gte(appointments.startsAt, now),
          lt(appointments.startsAt, new Date(now.getTime() + DAY_MS + MAX_APPOINTMENT_LEAD_MS)),
        ),
      ),
    db
      .select({ userId: subscriptions.userId })
      .from(subscriptions)
      .where(and(eq(subscriptions.status, "trialing"), gte(subscriptions.currentPeriodEnd, now))),
  ])
  const userIds = [...new Set([...medUsers, ...apptUsers, ...trialUsers].map((r) => r.userId))]

  let reminders = 0
  let scheduled = 0
  let failedUsers = 0
  for (const userId of userIds) {
    try {
      const result = await queueUpcomingForUser(userId, now)
      reminders += result.reminders
      scheduled += result.scheduled
    } catch (err) {
      failedUsers++
      console.error("[notification-queue] Failed to queue reminders for user:", userId, err)
    }
  }
  return { users: userIds.length, reminders, scheduled, failedUsers }
}
