"use client"

import { usePathname } from "next/navigation"
import { useLanguage } from "@/components/language-provider"

/** Shown at the end of every app screen. /ask has its own note beside the message field. */
export function MedicalDisclaimerNote() {
  const { t } = useLanguage()
  if (usePathname() === "/ask") return null
  return <p className="px-5 pb-5 text-[13px] leading-snug text-muted-foreground">{t("disclaimerBar")}</p>
}
