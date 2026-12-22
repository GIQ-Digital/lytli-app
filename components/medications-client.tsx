"use client"

import { useOptimistic, useState, useTransition } from "react"
import { Pencil, Trash2 } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { ScreenHeader } from "@/components/screen-header"
import { useTimeZone } from "@/components/time-zone-provider"
import { primaryButtonClass, SectionLabel } from "@/components/lytli-ui"
import { SheetModal, Field, inputClass } from "@/components/sheet-modal"
import {
  addMedication,
  updateMedication,
  deleteMedication,
  setDoseStatus,
  type MedRow,
  type Dose,
  type DoseStatus,
  type WeekDay,
} from "@/app/actions/medications"
import { dayPartFor, hasInvalidTimes, parseTimes, type DayPart } from "@/lib/schedule"
import { localDateKey } from "@/lib/timezone"
import { COMMON_MEDICATIONS } from "@/lib/common-medications"
import { cn } from "@/lib/utils"

const EMPTY_FORM = { name: "", dosage: "", times: "", frequency: "", notes: "" }

const DAY_PARTS: DayPart[] = ["morning", "afternoon", "evening"]

export function MedicationsClient({ meds, doses: savedDoses, week }: { meds: MedRow[]; doses: Dose[]; week: WeekDay[] }) {
  const { t, lang } = useLanguage()
  const timeZone = useTimeZone()
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [pending, startTransition] = useTransition()
  const [form, setForm] = useState(EMPTY_FORM)
  const [timesError, setTimesError] = useState(false)
  // Marks show at once, before the server answers.
  const [doses, showStatus] = useOptimistic(
    savedDoses,
    (current, change: { medicationId: number; time: string; status: DoseStatus }) =>
      current.map((d) => (d.medicationId === change.medicationId && d.time === change.time ? { ...d, ...change } : d)),
  )

  const nextDose = doses.find((d) => d.status === "pending")
  const todayLabel = new Date().toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long", timeZone })

  function setStatus(dose: Dose, status: DoseStatus) {
    startTransition(async () => {
      showStatus({ medicationId: dose.medicationId, time: dose.time, status })
      await setDoseStatus(dose.medicationId, dose.time, status)
    })
  }

  function openAdd() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setOpen(true)
  }

  function openEdit(m: MedRow) {
    setEditingId(m.id)
    setForm({
      name: m.name,
      dosage: m.dosage ?? "",
      times: parseTimes(m.times).join(", "),
      frequency: m.frequency ?? "",
      notes: m.notes ?? "",
    })
    setOpen(true)
  }

  function close() {
    setOpen(false)
    setEditingId(null)
    setForm(EMPTY_FORM)
    setTimesError(false)
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return
    if (hasInvalidTimes(form.times)) return setTimesError(true)
    startTransition(async () => {
      if (editingId !== null) await updateMedication(editingId, form)
      else await addMedication(form)
      close()
    })
  }

  return (
    <div>
      <ScreenHeader
        title={t("medsTitle")}
        sub={todayLabel}
        action={{ label: t("addMedication"), onClick: openAdd }}
      />

      {doses.length > 0 && <WeekStrip week={week} />}

      {meds.length === 0 && (
        <div className="rounded-3xl bg-muted p-5">
          <p className="text-[16px] leading-relaxed text-body">{t("noMeds")}</p>
          <button type="button" onClick={openAdd} className={cn(primaryButtonClass, "mt-4")}>
            {t("addMedication")}
          </button>
        </div>
      )}

      {DAY_PARTS.map((part) => {
        const partDoses = doses.filter((d) => dayPartFor(d.time) === part)
        if (partDoses.length === 0) return null
        return (
          <section key={part}>
            <SectionLabel>{t(part)}</SectionLabel>
            {partDoses.map((d) => {
              const isNext = d === nextDose
              const taken = d.status === "taken"
              return (
                <div
                  key={`${d.medicationId}-${d.time}`}
                  className={cn(
                    "mb-2.5 flex items-center gap-3 rounded-[18px] border-[1.5px] py-3 pl-4 pr-3",
                    isNext ? "border-coral" : "border-border",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[17px] font-bold leading-snug text-foreground">
                      {[d.name, d.dosage].filter(Boolean).join(" ")}
                    </p>
                    <p className="text-[14px] text-muted-foreground">
                      {d.time}
                      {d.note ? ` · ${d.note}` : ""}
                    </p>
                    {!taken && (
                      <button
                        type="button"
                        aria-pressed={d.status === "missed"}
                        onClick={() => setStatus(d, d.status === "missed" ? "pending" : "missed")}
                        className={cn(
                          "-my-1 min-h-9 text-[14px] font-medium cursor-pointer",
                          d.status === "missed" ? "font-bold text-destructive" : "text-muted-foreground underline",
                        )}
                      >
                        {d.status === "missed" ? t("missed") : t("markMissed")}
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-pressed={taken}
                    aria-label={`${taken ? t("markNotTaken") : t("markTaken")}: ${d.name}, ${d.time}`}
                    onClick={() => setStatus(d, taken ? "pending" : "taken")}
                    className={cn(
                      "h-11 shrink-0 rounded-full px-4 text-[15px] font-bold transition-colors cursor-pointer",
                      taken
                        ? "bg-secondary text-secondary-foreground"
                        : isNext
                          ? "bg-coral text-coral-foreground"
                          : "bg-muted text-foreground",
                    )}
                  >
                    {taken ? t("taken") : t("mark")}
                  </button>
                </div>
              )
            })}
          </section>
        )
      })}

      {meds.length > 0 && <SectionLabel>{t("yourMeds")}</SectionLabel>}

      {meds.map((m) => (
        <div key={m.id} className="flex items-center border-b border-border py-2">
          <div className="min-w-0 flex-1">
            <p className="break-words text-[16px] font-semibold leading-snug text-foreground">{m.name}</p>
            <p className="text-[14px] text-muted-foreground">
              {[m.dosage, parseTimes(m.times).join(", ") || t("noTimes")].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button
            type="button"
            aria-label={`${t("edit")} ${m.name}`}
            onClick={() => openEdit(m)}
            className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-primary cursor-pointer"
          >
            <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={`${t("delete")} ${m.name}`}
            onClick={() => {
              if (confirm(t("deleteMedConfirm"))) startTransition(async () => { await deleteMedication(m.id) })
            }}
            className="-mr-2.5 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-pill-missed hover:text-destructive cursor-pointer"
          >
            <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      ))}

      <SheetModal open={open} onClose={close} title={editingId !== null ? t("editMedication") : t("addMedication")}>
        <form onSubmit={submit}>
          <Field label={t("medName")}>
            <input
              autoFocus
              list="common-medications"
              autoComplete="off"
              className={inputClass}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <datalist id="common-medications">
              {COMMON_MEDICATIONS.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </Field>
          <Field label={t("medDosage")}>
            <input
              className={inputClass}
              placeholder="10mg"
              value={form.dosage}
              onChange={(e) => setForm((f) => ({ ...f, dosage: e.target.value }))}
            />
          </Field>
          <Field label={t("medTimes")}>
            <input
              className={inputClass}
              placeholder="08:00, 20:00"
              value={form.times}
              aria-invalid={timesError}
              onChange={(e) => {
                setTimesError(false)
                setForm((f) => ({ ...f, times: e.target.value }))
              }}
            />
            {timesError && (
              <span role="alert" className="mt-1.5 block text-[13px] text-destructive">
                {t("invalidTimes")}
              </span>
            )}
          </Field>
          <Field label={`${t("medNotes")} (${t("optional")})`}>
            <input
              className={inputClass}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </Field>
          <button
            type="submit"
            disabled={pending || !form.name.trim()}
            className={cn(primaryButtonClass, "mt-2")}
          >
            {pending ? t("saving") : t("save")}
          </button>
        </form>
      </SheetModal>
    </div>
  )
}

function WeekStrip({ week }: { week: WeekDay[] }) {
  const { t, lang } = useLanguage()
  const today = localDateKey(new Date(), useTimeZone())
  const pastDays = week.filter((d) => d.date !== today)
  const open = pastDays.reduce((sum, d) => sum + d.expected - d.taken, 0)
  const hasHistory = pastDays.some((d) => d.expected > 0)

  return (
    <section className="rounded-[22px] bg-muted p-4">
      <ul className="grid grid-cols-7 gap-0.5">
        {week.map((d) => {
          const date = new Date(`${d.date}T00:00:00Z`)
          const isToday = d.date === today
          return (
            <li key={d.date} aria-current={isToday ? "date" : undefined} className="flex flex-col items-center gap-1.5">
              <span className="text-[13px] uppercase text-muted-foreground" aria-hidden="true">
                {date.toLocaleDateString(lang, { weekday: "narrow", timeZone: "UTC" })}
              </span>
              <span
                className={cn(
                  "flex aspect-square w-full max-w-10 items-center justify-center rounded-full text-[15px] font-bold",
                  isToday
                    ? "bg-primary text-primary-foreground"
                    : d.expected === 0
                      ? "text-muted-foreground"
                      : d.taken < d.expected
                        ? "bg-amber-border text-amber-title"
                        : "bg-secondary text-foreground",
                )}
              >
                {date.getUTCDate()}
              </span>
            </li>
          )
        })}
      </ul>
      {hasHistory && (
        <p className="mt-3 text-[14px] leading-snug text-body">
          {open === 0
            ? t("weekAllTaken")
            : open === 1
              ? t("weekOneOpen")
              : t("weekSomeOpen").replace("{n}", String(open))}
        </p>
      )}
    </section>
  )
}
