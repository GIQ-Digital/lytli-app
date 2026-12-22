import { and, eq, inArray } from "drizzle-orm"
import { db } from "@/lib/db"
import { appointments, medLogs, medications, notificationPrefs, notificationQueue } from "@/lib/db/schema"
import { sendNotification, type LocalizedText } from "@/lib/notify"
import { asLang, type NotifyLang } from "@/lib/family-notify"
import { normalizeTime, parseTimes } from "@/lib/schedule"
import { isSignupTrial } from "@/lib/subscription"
import { findSubscription, userHasAccess } from "@/lib/subscription-store"
import { resolveTimeZone } from "@/lib/timezone"
import { type AppointmentPayload, type MedicationPayload, type TrialPayload } from "@/lib/notification-queue"

const APPOINTMENT_TITLES: Record<number, LocalizedText> = {
  15: { pt: "Consulta em 15 minutos", en: "Appointment in 15 minutes", es: "Cita en 15 minutos" },
  60: { pt: "Consulta em 1 hora", en: "Appointment in 1 hour", es: "Cita en 1 hora" },
  1440: { pt: "Consulta amanhã", en: "Appointment tomorrow", es: "Cita mañana" },
}
const DEFAULT_APPOINTMENT_TITLE: LocalizedText = {
  pt: "Lembrete de consulta",
  en: "Appointment reminder",
  es: "Recordatorio de cita",
}

type Message = { title: LocalizedText; body: LocalizedText; url: string }
type QueueEntry = typeof notificationQueue.$inferSelect

async function medicationMessage(entry: QueueEntry): Promise<Message | null> {
  const { medicationId, time: queuedTime, localDate } = entry.payload as MedicationPayload
  const time = normalizeTime(queuedTime) ?? queuedTime
  const [med] = await db
    .select()
    .from(medications)
    .where(and(eq(medications.id, medicationId), eq(medications.userId, entry.userId)))
    .limit(1)
  if (!med || !med.active || !parseTimes(med.times).includes(time)) return null

  const keys = [...new Set([`${localDate} ${time}`, `${entry.scheduledAt.toISOString().slice(0, 10)} ${time}`])]
  const taken = await db
    .select({ id: medLogs.id })
    .from(medLogs)
    .where(
      and(
        eq(medLogs.userId, entry.userId),
        eq(medLogs.medicationId, med.id),
        inArray(medLogs.scheduledFor, keys),
        eq(medLogs.status, "taken"),
      ),
    )
    .limit(1)
  if (taken.length > 0) return null

  const detail = `${med.name}${med.dosage ? ` (${med.dosage})` : ""} — ${time}`
  return {
    title: { pt: "Hora do remédio", en: "Medication time", es: "Hora del medicamento" },
    body: { pt: detail, en: detail, es: detail },
    url: "/medications",
  }
}

async function appointmentMessage(entry: QueueEntry, lang: NotifyLang, timeZone: string): Promise<Message | null> {
  const { appointmentId, startsAt } = entry.payload as AppointmentPayload
  const [appt] = await db
    .select()
    .from(appointments)
    .where(and(eq(appointments.id, appointmentId), eq(appointments.userId, entry.userId)))
    .limit(1)
  if (!appt || appt.startsAt.toISOString() !== startsAt) return null

  const locale = lang === "pt" ? "pt-BR" : lang === "es" ? "es" : "en-US"
  const time = appt.startsAt.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone })
  const detail = [appt.title, time, appt.location].filter(Boolean).join(" · ")
  return {
    title: APPOINTMENT_TITLES[appt.reminderMinutes] ?? DEFAULT_APPOINTMENT_TITLE,
    body: { pt: detail, en: detail, es: detail },
    url: "/schedule",
  }
}

async function trialMessage(entry: QueueEntry): Promise<Message | null> {
  const { trialEndsAt } = entry.payload as TrialPayload
  const sub = await findSubscription(entry.userId)
  // Skipped when they have already subscribed.
  if (!sub || !isSignupTrial(sub) || sub.currentPeriodEnd?.toISOString() !== trialEndsAt) return null
  return {
    title: {
      pt: "Seu teste grátis termina amanhã",
      en: "Your free trial ends tomorrow",
      es: "Tu prueba gratis termina mañana",
    },
    body: {
      pt: "Assine para continuar usando o Lytli e recebendo os lembretes de remédios e consultas.",
      en: "Subscribe to keep using Lytli and getting medication and appointment reminders.",
      es: "Suscríbete para seguir usando Lytli y recibiendo los recordatorios de medicamentos y citas.",
    },
    url: "/billing",
  }
}

async function buildMessage(entry: QueueEntry, lang: NotifyLang, timeZone: string): Promise<Message | null> {
  // The trial can end between queueing and delivery.
  if (!(await userHasAccess(entry.userId))) return null
  if (entry.type === "medication") return medicationMessage(entry)
  if (entry.type === "trial") return trialMessage(entry)
  return appointmentMessage(entry, lang, timeZone)
}

/**
 * Sends one queued reminder. Re-checks the medication or appointment first, so a dose
 * already marked as taken, an edited time or a deleted entry is skipped instead of sent.
 */
export async function deliverQueuedNotification(queueId: number) {
  "use step"

  const [entry] = await db.select().from(notificationQueue).where(eq(notificationQueue.id, queueId)).limit(1)
  if (!entry || entry.sent) return { status: "already-handled" as const }

  const [pref] = await db
    .select({ language: notificationPrefs.language, timeZone: notificationPrefs.timeZone })
    .from(notificationPrefs)
    .where(eq(notificationPrefs.userId, entry.userId))
    .limit(1)
  const lang = asLang(pref?.language)
  const timeZone = resolveTimeZone(pref?.timeZone)

  const message = await buildMessage(entry, lang, timeZone)

  // Claim the row before sending so a retried step can never push the same reminder twice.
  const claimed = await db
    .update(notificationQueue)
    .set({ sent: true, sentAt: new Date(), outcome: message ? null : "skipped" })
    .where(and(eq(notificationQueue.id, queueId), eq(notificationQueue.sent, false)))
    .returning({ id: notificationQueue.id })
  if (claimed.length === 0) return { status: "already-handled" as const }
  if (!message) return { status: "skipped" as const }

  const { channel } = await sendNotification({
    userId: entry.userId,
    title: message.title,
    body: message.body,
    userLanguage: lang,
    url: message.url,
  })
  await db.update(notificationQueue).set({ outcome: channel }).where(eq(notificationQueue.id, queueId))
  return { status: "sent" as const, channel }
}
