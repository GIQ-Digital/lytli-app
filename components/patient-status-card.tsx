"use client"

import { useState, useTransition } from "react"
import { useLanguage } from "@/components/language-provider"
import { setPatientStatus, type PatientStatusValue } from "@/app/actions/patient-status"
import { useTimeZone } from "@/components/time-zone-provider"
import { localDateKey } from "@/lib/timezone"
import { cn } from "@/lib/utils"

const OPTIONS: { value: PatientStatusValue; key: "statusWell" | "statusSoso" | "statusUnwell"; active: string }[] = [
  { value: "well", key: "statusWell", active: "border-primary bg-primary text-primary-foreground" },
  { value: "soso", key: "statusSoso", active: "border-amber-border bg-amber-border text-amber-title" },
  { value: "unwell", key: "statusUnwell", active: "border-destructive bg-destructive text-primary-foreground" },
]

export function PatientStatusCard({
  careProfileId,
  recipientName,
  initialStatus,
  updatedAt,
}: {
  careProfileId: number
  recipientName: string
  initialStatus: PatientStatusValue | null
  updatedAt: string | null
}) {
  const { t, lang } = useLanguage()
  const timeZone = useTimeZone()
  const [status, setStatus] = useState(initialStatus)
  const [lastUpdate, setLastUpdate] = useState(updatedAt)
  const [error, setError] = useState(false)
  const [pending, startTransition] = useTransition()

  const updatedToday =
    lastUpdate !== null && localDateKey(new Date(lastUpdate), timeZone) === localDateKey(new Date(), timeZone)

  function choose(next: PatientStatusValue) {
    if (pending || next === status) return
    const previous = status
    setStatus(next)
    setError(false)
    startTransition(async () => {
      try {
        await setPatientStatus(careProfileId, next)
        setLastUpdate(new Date().toISOString())
      } catch {
        setStatus(previous)
        setError(true)
      }
    })
  }

  return (
    <section aria-labelledby="patient-status-title" className="mt-5">
      <h2 id="patient-status-title" className="text-lg font-bold tracking-tight text-foreground">
        {t("patientStatusQuestion").replace("{name}", recipientName)}
      </h2>
      <div
        role="radiogroup"
        aria-labelledby="patient-status-title"
        className="mt-2.5 grid grid-cols-[0.7fr_1.25fr_1.15fr] gap-2"
      >
        {OPTIONS.map((opt) => {
          const selected = status === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={pending}
              onClick={() => choose(opt.value)}
              className={cn(
                "min-h-12 rounded-[14px] border-[1.5px] px-1 text-[15px] font-semibold leading-tight transition-colors cursor-pointer disabled:cursor-wait",
                selected ? opt.active : "border-border bg-card text-foreground hover:bg-secondary",
              )}
            >
              {t(opt.key)}
            </button>
          )
        })}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-[14px] text-destructive">
          {t("patientStatusFailed")}
        </p>
      )}
      <p className="mt-2 text-[13px] leading-snug text-muted-foreground">
        {t("patientStatusHint")}
        {lastUpdate && (
          <>
            {" "}
            {new Date(lastUpdate).toLocaleString(lang, {
              ...(updatedToday ? {} : { day: "numeric" as const, month: "short" as const }),
              hour: "2-digit",
              minute: "2-digit",
              timeZone,
            })}
          </>
        )}
      </p>
    </section>
  )
}
