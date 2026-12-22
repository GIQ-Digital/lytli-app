"use client"

import { useMemo, useState, useTransition } from "react"
import { Check, MapPin, Plus, Share2, Trash2 } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { useTimeZone } from "@/components/time-zone-provider"
import { ScreenHeader } from "@/components/screen-header"
import { SectionLabel } from "@/components/lytli-ui"
import { SheetModal, Field, inputClass } from "@/components/sheet-modal"
import { addAppointment, deleteAppointment, type AppointmentRow } from "@/app/actions/appointments"
import type { TKey } from "@/lib/i18n"
import { zonedParts } from "@/lib/timezone"
import { cn } from "@/lib/utils"

const REMINDER_KEYS: Record<number, TKey> = { 15: "min15", 60: "hour1", 1440: "day1" }

// 2023-01-01 was a Sunday, the first column of the calendar.
function weekdayLabels(lang: string) {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(2023, 0, 1 + i)).toLocaleDateString(lang, { weekday: "short", timeZone: "UTC" }).replace(".", ""),
  )
}

export function ScheduleClient({ appointments }: { appointments: AppointmentRow[] }) {
  const { t, lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const [copiedId, setCopiedId] = useState<AppointmentRow["id"] | null>(null)
  const [form, setForm] = useState({ title: "", doctor: "", location: "", startsAt: "", reminderMinutes: 60 })

  const timeZone = useTimeZone()
  const now = new Date()
  const today = zonedParts(now, timeZone)
  const [viewYear, viewMonth, todayDay] = [Number(today.year), Number(today.month) - 1, Number(today.day)]
  const weekdays = useMemo(() => weekdayLabels(lang), [lang])

  const apptDays = useMemo(() => {
    const set = new Set<number>()
    for (const a of appointments) {
      const d = zonedParts(new Date(a.startsAt), timeZone)
      if (Number(d.year) === viewYear && Number(d.month) - 1 === viewMonth) set.add(Number(d.day))
    }
    return set
  }, [appointments, viewYear, viewMonth, timeZone])

  const upcoming = appointments.filter((a) => new Date(a.startsAt) >= now)
  const past = appointments.filter((a) => new Date(a.startsAt) < now).reverse()

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay()
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const arr: { day: number | null }[] = []
    for (let i = 0; i < firstDay; i++) arr.push({ day: null })
    for (let d = 1; d <= daysInMonth; d++) arr.push({ day: d })
    return arr
  }, [viewYear, viewMonth])

  const monthLabel = now.toLocaleDateString(lang, { month: "long", year: "numeric", timeZone })

  async function shareAppointment(a: AppointmentRow) {
    const d = new Date(a.startsAt)
    const lines = [
      a.title,
      d.toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone }),
      d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", timeZone }),
    ]
    if (a.location?.trim()) lines.push(a.location.trim())
    const text = lines.join("\n")

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: a.title, text })
        return
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return
      }
    }

    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(a.id)
      setTimeout(() => setCopiedId((id) => (id === a.id ? null : id)), 2000)
    } catch (err) {
      console.error("Failed to copy appointment", err)
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim() || !form.startsAt) return
    startTransition(async () => {
      // The picked time is in the phone's time zone; send the exact instant to the server.
      await addAppointment({ ...form, startsAt: new Date(form.startsAt).toISOString() })
      setForm({ title: "", doctor: "", location: "", startsAt: "", reminderMinutes: 60 })
      setOpen(false)
    })
  }

  function renderAppointment(a: AppointmentRow, isPast = false) {
    const d = new Date(a.startsAt)
    return (
      <div key={a.id} className="mb-2.5 flex items-start gap-3.5 rounded-2xl border border-border bg-card p-4">
        <div className="min-w-[44px] rounded-[10px] bg-primary px-2.5 py-1.5 text-center text-primary-foreground">
          <div className="text-[10px] uppercase text-primary-foreground/80">
            {d.toLocaleDateString(lang, { month: "short", timeZone })}
          </div>
          <div className="text-[22px] font-semibold leading-none">{Number(zonedParts(d, timeZone).day)}</div>
        </div>
        <div className="flex-1">
          <div className="mb-0.5 text-sm font-semibold text-foreground">{a.title}</div>
          <div className="mb-1.5 text-xs text-muted-foreground">
            {d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", timeZone })}
            {a.location ? ` · ${a.location}` : ""}
          </div>
          {!isPast && (
            <span className="inline-block rounded-full bg-mint px-2.5 py-0.5 text-[11px] text-green-darker">
              {t("reminderSet")}
              {REMINDER_KEYS[a.reminderMinutes] ? ` · ${t(REMINDER_KEYS[a.reminderMinutes])}` : ""}
            </span>
          )}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => shareAppointment(a)}
              className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary cursor-pointer"
            >
              {copiedId === a.id ? <Check className="h-3.5 w-3.5 text-primary" /> : <Share2 className="h-3.5 w-3.5" />}
              {copiedId === a.id ? t("copied") : t("shareAppointment")}
            </button>
            {a.location?.trim() ? (
              <a
                href={`https://maps.google.com/?q=${encodeURIComponent(a.location.trim())}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("openInMapsLabel")}
                className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
              >
                <MapPin className="h-3.5 w-3.5" />
                {t("openInMaps")}
              </a>
            ) : null}
          </div>
          <span className="sr-only" aria-live="polite">
            {copiedId === a.id ? t("copied") : ""}
          </span>
        </div>
        <button
          type="button"
          aria-label={t("delete")}
          onClick={() => startTransition(async () => { await deleteAppointment(a.id) })}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-pill-missed hover:text-destructive cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    )
  }

  return (
    <div>
      <ScreenHeader title={t("schedule")} sub={monthLabel} />

      <div className="mb-3.5 rounded-2xl border border-border bg-card p-4">
        <div className="grid grid-cols-7 gap-1">
          {weekdays.map((w) => (
            <div key={w} className="py-1.5 text-center text-[11px] font-semibold text-muted-foreground">
              {w}
            </div>
          ))}
          {cells.map((c, i) => {
            const isToday = c.day === todayDay
            const hasApt = c.day != null && apptDays.has(c.day)
            return (
              <div
                key={i}
                className={cn(
                  "relative flex flex-col items-center justify-center rounded-lg py-1.5 text-xs",
                  c.day == null && "text-transparent",
                  c.day != null && "text-foreground",
                  isToday && "rounded-full bg-primary font-semibold text-primary-foreground",
                )}
              >
                {c.day ?? "."}
                {hasApt && !isToday && <span className="mt-0.5 h-1 w-1 rounded-full bg-primary" />}
              </div>
            )
          })}
        </div>
      </div>

      <SectionLabel>{t("upcoming")}</SectionLabel>

      {upcoming.length === 0 ? (
        <p className="mb-3 rounded-2xl border border-border bg-card p-4 text-[13px] text-muted-foreground">
          {t("noAppointments")}
        </p>
      ) : (
        upcoming.map((a) => renderAppointment(a))
      )}

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-primary bg-card py-3 text-[13px] font-medium text-primary transition-colors hover:bg-secondary cursor-pointer"
      >
        <Plus className="h-4 w-4" />
        {t("addAppointment")}
      </button>

      {past.length > 0 && (
        <div className="mt-5">
          <SectionLabel>{t("pastAppointments")}</SectionLabel>
          {past.map((a) => renderAppointment(a, true))}
        </div>
      )}

      <SheetModal open={open} onClose={() => setOpen(false)} title={t("addAppointment")}>
        <form onSubmit={submit}>
          <Field label={t("aptTitle")}>
            <input autoFocus className={inputClass} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </Field>
          <Field label={`${t("aptDoctor")} (${t("optional")})`}>
            <input className={inputClass} value={form.doctor} onChange={(e) => setForm((f) => ({ ...f, doctor: e.target.value }))} />
          </Field>
          <Field label={`${t("aptLocation")} (${t("optional")})`}>
            <input className={inputClass} value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} />
          </Field>
          <Field label={t("aptDate")}>
            <input type="datetime-local" className={inputClass} value={form.startsAt} onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))} />
          </Field>
          <Field label={t("aptReminder")}>
            <select
              className={inputClass}
              value={form.reminderMinutes}
              onChange={(e) => setForm((f) => ({ ...f, reminderMinutes: Number(e.target.value) }))}
            >
              <option value={15}>{t("min15")}</option>
              <option value={60}>{t("hour1")}</option>
              <option value={1440}>{t("day1")}</option>
            </select>
          </Field>
          <button
            type="submit"
            disabled={pending || !form.title.trim() || !form.startsAt}
            className="mt-2 w-full rounded-full bg-primary py-3.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-[#1f7a52] disabled:opacity-50 cursor-pointer"
          >
            {pending ? t("saving") : t("save")}
          </button>
        </form>
      </SheetModal>
    </div>
  )
}
