"use client"

import { useOptimistic, useState, useTransition } from "react"
import Link from "next/link"
import { CalendarDays, Check, Plus, Trash2 } from "lucide-react"
import { EmergencyButton } from "@/components/emergency-button"
import { useLanguage } from "@/components/language-provider"
import { primaryButtonClass, SectionLabel } from "@/components/lytli-ui"
import { PatientStatusCard } from "@/components/patient-status-card"
import { SheetModal, Field, inputClass } from "@/components/sheet-modal"
import { useTimeZone } from "@/components/time-zone-provider"
import type { AppointmentRow } from "@/app/actions/appointments"
import { setDoseStatus, type Dose } from "@/app/actions/medications"
import type { PatientStatusValue } from "@/app/actions/patient-status"
import { addTask, deleteTask, toggleTask, type TaskRow } from "@/app/actions/tasks"
import { localDateKey, zonedParts, zonedTimeToUtc } from "@/lib/timezone"
import { cn } from "@/lib/utils"

type DayItem = {
  key: string
  kind: "dose" | "task" | "appointment"
  time: string | null
  name: string
  detail: string
  done: boolean
  missed: boolean
  /** Saves the item as done or not done. Appointments have nothing to mark. */
  save?: (done: boolean) => Promise<unknown>
  remove?: () => Promise<unknown>
}

export function HomeClient({
  name,
  recipientName,
  doses,
  tasks,
  appointments,
  careProfileId,
  patientStatus,
}: {
  name: string
  recipientName: string
  doses: Dose[]
  tasks: TaskRow[]
  appointments: AppointmentRow[]
  careProfileId: number | null
  patientStatus: { status: PatientStatusValue; updatedAt: string } | null
}) {
  const { t } = useLanguage()
  const timeZone = useTimeZone()
  const [pending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)
  const [taskTitle, setTaskTitle] = useState("")
  const [taskTime, setTaskTime] = useState("")
  // Marks show at once, before the server answers.
  const [marked, setMarked] = useOptimistic<Record<string, boolean>, [string, boolean]>({}, (state, [key, done]) => ({
    ...state,
    [key]: done,
  }))
  // Tasks marked during this visit stay listed, so a wrong tap can be undone.
  const [touched, setTouched] = useState<string[]>([])

  const now = new Date()
  const today = localDateKey(now, timeZone)
  const nowParts = zonedParts(now, timeZone)
  const nowTime = `${nowParts.hour}:${nowParts.minute}`
  const hour = Number(nowParts.hour)
  const greeting = hour < 12 ? t("goodMorning") : hour < 18 ? t("goodAfternoon") : t("goodEvening")

  const timeOfDay = (date: Date) => {
    const p = zonedParts(date, timeZone)
    return `${p.hour}:${p.minute}`
  }

  const items: DayItem[] = [
    ...doses.map((d): DayItem => {
      const key = `dose-${d.medicationId}-${d.time}`
      const done = marked[key] ?? d.taken
      return {
        key,
        kind: "dose",
        time: d.time,
        name: [d.name, d.dosage].filter(Boolean).join(" "),
        detail: d.note || t("medicationKind"),
        done,
        missed: d.status === "missed" && !done,
        save: (next) => setDoseStatus(d.medicationId, d.time, next ? "taken" : "pending"),
      }
    }),
    ...appointments
      .filter((a) => localDateKey(new Date(a.startsAt), timeZone) === today)
      .map(
        (a): DayItem => ({
          key: `appointment-${a.id}`,
          kind: "appointment",
          time: timeOfDay(new Date(a.startsAt)),
          name: a.title,
          detail: [t("appointmentKind"), a.doctor].filter(Boolean).join(" · "),
          done: false,
          missed: false,
        }),
      ),
    ...tasks
      .filter((task) => {
        const day = localDateKey(new Date(task.dueAt ?? task.createdAt), timeZone)
        return !task.completed || day >= today || touched.includes(`task-${task.id}`)
      })
      .map((task): DayItem => {
        const key = `task-${task.id}`
        const dueAt = task.dueAt ? new Date(task.dueAt) : null
        return {
          key,
          kind: "task",
          time: dueAt && localDateKey(dueAt, timeZone) === today ? timeOfDay(dueAt) : null,
          name: task.title,
          detail: t("taskKind"),
          done: marked[key] ?? task.completed,
          missed: false,
          save: (next) => toggleTask(task.id, next),
          remove: () => deleteTask(task.id),
        }
      }),
  ].sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99"))

  const markable = items.filter((i) => i.save)
  const doneCount = markable.filter((i) => i.done).length
  const next = items.find((i) => !i.done && !i.missed)

  function mark(item: DayItem) {
    const { save } = item
    if (!save) return
    if (item.kind === "task") setTouched((keys) => [...keys, item.key])
    startTransition(async () => {
      setMarked([item.key, !item.done])
      await save(!item.done)
    })
  }

  function submitTask(e: React.FormEvent) {
    e.preventDefault()
    if (!taskTitle.trim()) return
    startTransition(async () => {
      await addTask({
        title: taskTitle,
        dueAt: taskTime ? zonedTimeToUtc(today, taskTime, timeZone).toISOString() : undefined,
      })
      setTaskTitle("")
      setTaskTime("")
      setOpen(false)
    })
  }

  return (
    <div>
      <div className="-mx-5 -mt-6 rounded-b-[28px] bg-primary px-5 pb-[22px] pt-[max(1.25rem,env(safe-area-inset-top))] text-primary-foreground">
        <div className="flex items-center gap-3">
          <Link
            href="/account"
            aria-label={t("openAccount")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-coral text-lg font-extrabold text-coral-foreground"
          >
            {name.slice(0, 1).toUpperCase()}
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[21px] font-bold leading-tight">
              {greeting}, {name}
            </h1>
            <p className="truncate text-[14px] text-on-primary-muted">
              {t("caringFor")} {recipientName}
            </p>
          </div>
          <EmergencyButton />
        </div>

        <div className="mt-5" aria-live="polite">
          {next ? (
            <>
              <p className="text-[14px] text-on-primary-muted">
                {next.time
                  ? t(next.time < nowTime ? "overdueAt" : "upNextAt").replace("{time}", next.time)
                  : t("upNext")}
              </p>
              <p className="mt-0.5 break-words text-[28px] font-extrabold leading-[1.1] tracking-tight">{next.name}</p>
              <p className="mt-1 text-[15px] text-on-primary-muted">{next.detail}</p>
              {next.save ? (
                <button type="button" onClick={() => mark(next)} className={cn(primaryButtonClass, "mt-4")}>
                  <Check className="h-[22px] w-[22px]" strokeWidth={2.6} aria-hidden="true" />
                  {next.kind === "dose" ? t("markTaken") : t("markDone")}
                </button>
              ) : (
                <Link href="/schedule" className={cn(primaryButtonClass, "mt-4")}>
                  <CalendarDays className="h-[22px] w-[22px]" aria-hidden="true" />
                  {t("seeInSchedule")}
                </Link>
              )}
            </>
          ) : (
            <>
              <p className="text-[28px] font-extrabold leading-[1.1] tracking-tight">
                {items.length > 0 ? t("dayDoneTitle") : t("dayEmptyTitle")}
              </p>
              <p className="mt-1.5 text-[15px] text-on-primary-muted">
                {items.length > 0 ? t("dayDoneBody") : t("dayEmptyBody")}
              </p>
              {items.length === 0 && (
                <Link href="/medications" className={cn(primaryButtonClass, "mt-4")}>
                  <Plus className="h-[22px] w-[22px]" strokeWidth={2.6} aria-hidden="true" />
                  {t("addMedication")}
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      {careProfileId !== null && (
        <PatientStatusCard
          careProfileId={careProfileId}
          recipientName={recipientName}
          initialStatus={patientStatus?.status ?? null}
          updatedAt={patientStatus?.updatedAt ?? null}
        />
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        <SectionLabel className="my-0">{t("dayList")}</SectionLabel>
        {markable.length > 0 && (
          <span className="text-[14px] font-semibold text-muted-foreground">
            {t("dayProgress").replace("{done}", String(doneCount)).replace("{total}", String(markable.length))}
          </span>
        )}
      </div>

      {markable.length > 0 && (
        <div aria-hidden="true" className="mt-2.5 flex gap-1">
          {markable.map((item, i) => (
            <span
              key={item.key}
              className={cn("h-1.5 flex-1 rounded-full transition-colors", i < doneCount ? "bg-primary" : "bg-border")}
            />
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-muted p-4 text-[15px] leading-relaxed text-muted-foreground">
          {t("dayListEmpty")}
        </p>
      ) : (
        <ul className="mt-1.5">
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-1 border-b border-border">
              {item.save ? (
                <button
                  type="button"
                  aria-pressed={item.done}
                  onClick={() => mark(item)}
                  className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2 text-left cursor-pointer"
                >
                  <ItemText item={item} missedLabel={t("missed")} />
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                      item.done ? "border-primary bg-primary text-primary-foreground" : "border-input text-transparent",
                    )}
                  >
                    <Check className="h-[18px] w-[18px]" strokeWidth={2.8} />
                  </span>
                </button>
              ) : (
                <Link href="/schedule" className="flex min-h-[60px] min-w-0 flex-1 items-center gap-3 py-2">
                  <ItemText item={item} missedLabel={t("missed")} />
                  <CalendarDays className="mx-1 h-[22px] w-[22px] shrink-0 text-primary" aria-hidden="true" />
                </Link>
              )}
              {item.remove && (
                <button
                  type="button"
                  aria-label={`${t("delete")} ${item.name}`}
                  disabled={pending}
                  onClick={() => startTransition(async () => void (await item.remove?.()))}
                  className="-mr-2.5 flex h-11 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-destructive cursor-pointer"
                >
                  <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 flex min-h-12 items-center gap-2 text-[16px] font-bold text-primary cursor-pointer"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        {t("addTask")}
      </button>

      <SheetModal open={open} onClose={() => setOpen(false)} title={t("addTask")}>
        <form onSubmit={submitTask}>
          <Field label={t("taskTitle")}>
            <input autoFocus className={inputClass} value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} />
          </Field>
          <Field label={`${t("taskTime")} (${t("optional")})`}>
            <input type="time" className={inputClass} value={taskTime} onChange={(e) => setTaskTime(e.target.value)} />
          </Field>
          <button type="submit" disabled={pending || !taskTitle.trim()} className={cn(primaryButtonClass, "mt-2")}>
            {pending ? t("saving") : t("save")}
          </button>
        </form>
      </SheetModal>
    </div>
  )
}

function ItemText({ item, missedLabel }: { item: DayItem; missedLabel: string }) {
  return (
    <>
      <span className="w-[46px] shrink-0 text-[15px] font-semibold tabular-nums text-muted-foreground">
        {item.time ?? "–"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-[16px] font-semibold leading-snug text-foreground">{item.name}</span>
        <span className={cn("block text-[14px]", item.missed ? "font-semibold text-destructive" : "text-muted-foreground")}>
          {item.missed ? missedLabel : item.detail}
        </span>
      </span>
    </>
  )
}
