"use client"

import { useState, useTransition } from "react"
import { Bell, Check, ChevronDown, ChevronLeft, ChevronRight, MapPin, Share2, Trash2 } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { useTimeZone } from "@/components/time-zone-provider"
import { ScreenHeader } from "@/components/screen-header"
import { primaryButtonClass, SectionLabel } from "@/components/lytli-ui"
import { SheetModal, Field, inputClass } from "@/components/sheet-modal"
import { addAppointment, deleteAppointment, type AppointmentRow } from "@/app/actions/appointments"
import type { TKey } from "@/lib/i18n"
import { localDateKey, zonedParts } from "@/lib/timezone"
import { cn } from "@/lib/utils"

const REMINDER_KEYS: Record<number, TKey> = { 15: "min15", 60: "hour1", 1440: "day1" }

const DAY_MS = 86_400_000

const actionClass =
  "flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[15px] font-semibold cursor-pointer"
const weekButtonClass =
  "flex h-10 w-8 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"

export function ScheduleClient({ appointments }: { appointments: AppointmentRow[] }) {
  const { t, lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const [copiedId, setCopiedId] = useState<AppointmentRow["id"] | null>(null)
  const [form, setForm] = useState({ title: "", doctor: "", location: "", startsAt: "", reminderMinutes: 60 })

  const timeZone = useTimeZone()
  const now = new Date()
  const today = localDateKey(now, timeZone)
  const [weekOffset, setWeekOffset] = useState(0)

  // Calendar days are handled as UTC midnights, so no time zone can shift them.
  const todayUtc = Date.parse(`${today}T00:00:00Z`)
  const sunday = todayUtc - new Date(todayUtc).getUTCDay() * DAY_MS + weekOffset * 7 * DAY_MS
  const week = Array.from({ length: 7 }, (_, i) => new Date(sunday + i * DAY_MS))
  const apptDays = new Set(appointments.map((a) => localDateKey(new Date(a.startsAt), timeZone)))

  const upcoming = appointments.filter((a) => new Date(a.startsAt) >= now)
  const past = appointments.filter((a) => new Date(a.startsAt) < now).reverse()
  const [next, ...later] = upcoming

  const monthLabel = week[weekOffset === 0 ? new Date(todayUtc).getUTCDay() : 3].toLocaleDateString(lang, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })

  function whenLabel(a: AppointmentRow) {
    const d = new Date(a.startsAt)
    const day =
      localDateKey(d, timeZone) === today
        ? t("today")
        : d.toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long", timeZone })
    return t("atTime").replace("{day}", day).replace("{time}", timeLabel(a))
  }

  function timeLabel(a: AppointmentRow) {
    return new Date(a.startsAt).toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit", timeZone })
  }

  function remove(a: AppointmentRow) {
    if (confirm(t("deleteApptConfirm"))) startTransition(async () => { await deleteAppointment(a.id) })
  }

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

  function renderActions(a: AppointmentRow, className: string) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {a.location?.trim() && (
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(a.location.trim())}`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(actionClass, className)}
          >
            <MapPin className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            {t("openInMaps")}
          </a>
        )}
        <button type="button" onClick={() => shareAppointment(a)} className={cn(actionClass, className, "flex-[1.35]")}>
          {copiedId === a.id ? (
            <Check className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          ) : (
            <Share2 className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          )}
          <span aria-live="polite">{copiedId === a.id ? t("copied") : t("shareAppointment")}</span>
        </button>
        <button
          type="button"
          aria-label={`${t("delete")} ${a.title}`}
          onClick={() => remove(a)}
          className={cn(actionClass, className, "w-11 flex-none px-0")}
        >
          <Trash2 className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        </button>
      </div>
    )
  }

  function renderRow(a: AppointmentRow) {
    const d = new Date(a.startsAt)
    return (
      <details key={a.id} className="group border-b border-border">
        <summary className="flex min-h-[72px] cursor-pointer list-none items-center gap-4 py-3 [&::-webkit-details-marker]:hidden">
          <span className="w-[52px] shrink-0 text-center">
            <span className="block text-[26px] font-extrabold leading-none text-foreground">
              {Number(zonedParts(d, timeZone).day)}
            </span>
            <span className="mt-1 block text-[14px] text-muted-foreground">
              {d.toLocaleDateString(lang, { month: "short", timeZone }).replace(".", "")}
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block break-words text-[17px] font-bold leading-snug text-foreground">{a.title}</span>
            <span className="block text-[14px] text-muted-foreground first-letter:uppercase">
              {[d.toLocaleDateString(lang, { weekday: "long", timeZone }), timeLabel(a)].join(", ")}
            </span>
          </span>
          <ChevronDown
            className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="pb-4">
          {(a.doctor || a.location) && (
            <p className="mb-3 text-[15px] text-body">{[a.doctor, a.location].filter(Boolean).join(", ")}</p>
          )}
          {renderActions(a, "bg-muted text-foreground")}
        </div>
      </details>
    )
  }

  return (
    <div>
      <ScreenHeader
        title={t("schedule")}
        sub={monthLabel}
        action={{ label: t("addAppointment"), onClick: () => setOpen(true) }}
      />

      <div className="-mx-3 flex items-end">
        <button
          type="button"
          aria-label={t("previousWeek")}
          onClick={() => setWeekOffset((w) => w - 1)}
          className={weekButtonClass}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <ul className="grid min-w-0 flex-1 grid-cols-7">
          {week.map((d) => {
            const key = d.toISOString().slice(0, 10)
            const isToday = key === today
            const hasAppt = apptDays.has(key)
            return (
              <li key={key} aria-current={isToday ? "date" : undefined} className="flex flex-col items-center gap-1.5">
                <span className="text-[13px] uppercase text-muted-foreground" aria-hidden="true">
                  {d.toLocaleDateString(lang, { weekday: "narrow", timeZone: "UTC" })}
                </span>
                <span
                  className={cn(
                    "relative flex h-10 w-10 items-center justify-center rounded-full text-[16px] font-bold",
                    isToday ? "bg-primary text-primary-foreground" : hasAppt && "bg-secondary",
                  )}
                >
                  {d.getUTCDate()}
                  {hasAppt && (
                    <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-coral">
                      <span className="sr-only">{t("hasAppointment")}</span>
                    </span>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
        <button
          type="button"
          aria-label={t("nextWeek")}
          onClick={() => setWeekOffset((w) => w + 1)}
          className={weekButtonClass}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {next ? (
        <section className="mt-5 rounded-3xl bg-primary p-5 text-primary-foreground">
          <p className="text-[15px] text-on-primary-muted first-letter:uppercase">{whenLabel(next)}</p>
          <h2 className="mt-1 break-words text-[28px] font-extrabold leading-[1.1] tracking-tight">{next.title}</h2>
          {(next.doctor || next.location) && (
            <p className="mt-1.5 text-[16px] text-on-primary-muted">
              {[next.doctor, next.location].filter(Boolean).join(", ")}
            </p>
          )}
          {REMINDER_KEYS[next.reminderMinutes] && (
            <p className="mb-4 mt-4 flex items-center gap-2 text-[15px] font-semibold text-[#ffc9b8]">
              <Bell className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              {t("reminderBefore").replace("{time}", t(REMINDER_KEYS[next.reminderMinutes]))}
            </p>
          )}
          {renderActions(next, "bg-white/12 text-primary-foreground")}
        </section>
      ) : (
        <div className="mt-5 rounded-3xl bg-muted p-5">
          <p className="text-[16px] leading-relaxed text-body">{t("noAppointments")}</p>
          <button type="button" onClick={() => setOpen(true)} className={cn(primaryButtonClass, "mt-4")}>
            {t("addAppointment")}
          </button>
        </div>
      )}

      {later.length > 0 && (
        <>
          <SectionLabel className="mb-0">{t("moreAppointments")}</SectionLabel>
          {later.map(renderRow)}
        </>
      )}

      {past.length > 0 && (
        <>
          <SectionLabel className="mb-0">{t("pastAppointments")}</SectionLabel>
          {past.map(renderRow)}
        </>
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
            className={cn(primaryButtonClass, "mt-2")}
          >
            {pending ? t("saving") : t("save")}
          </button>
        </form>
      </SheetModal>
    </div>
  )
}
