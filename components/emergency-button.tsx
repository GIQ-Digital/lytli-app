"use client"

import { useState, useSyncExternalStore } from "react"
import { Phone } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { SheetModal } from "@/components/sheet-modal"
import { useTimeZone } from "@/components/time-zone-provider"
import type { TKey } from "@/lib/i18n"

const NUMBERS: { number: string; label: TKey }[] = [
  { number: "192", label: "emergencyBr" },
  { number: "911", label: "emergencyUs" },
  { number: "112", label: "emergencyEu" },
]

const BRAZIL_TIME_ZONES =
  /^(America\/(Araguaina|Bahia|Belem|Boa_Vista|Campo_Grande|Cuiaba|Eirunepe|Fortaleza|Maceio|Manaus|Noronha|Porto_Velho|Recife|Rio_Branco|Santarem|Sao_Paulo)|Brazil\/.+)$/

const pillClass =
  "flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-card px-3.5 text-[15px] font-bold text-emergency-foreground cursor-pointer"

/** Calls the ambulance directly in Brazil. Elsewhere the right number can't be told for sure, so it lists them. */
export function EmergencyButton() {
  const { t } = useLanguage()
  const savedTimeZone = useTimeZone()
  const timeZone = useSyncExternalStore(
    () => () => {},
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || savedTimeZone,
    () => savedTimeZone,
  )
  const [open, setOpen] = useState(false)

  if (BRAZIL_TIME_ZONES.test(timeZone)) {
    return (
      <a href="tel:192" aria-label={t("emergencyCall").replace("{n}", "192")} className={pillClass}>
        <Phone className="h-4 w-4" aria-hidden="true" />
        192
      </a>
    )
  }

  return (
    <>
      <button type="button" aria-label={t("emergencyTitle")} onClick={() => setOpen(true)} className={pillClass}>
        <Phone className="h-4 w-4" aria-hidden="true" />
        SOS
      </button>
      <SheetModal open={open} onClose={() => setOpen(false)} title={t("emergencyTitle")}>
        <ul className="flex flex-col gap-2.5">
          {NUMBERS.map(({ number, label }) => (
            <li key={number}>
              <a
                href={`tel:${number}`}
                className="flex min-h-14 items-center justify-between rounded-2xl bg-emergency px-4 text-emergency-foreground"
              >
                <span className="text-[16px] font-medium">{t(label)}</span>
                <span className="flex items-center gap-2 text-xl font-bold">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  {number}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </SheetModal>
    </>
  )
}
