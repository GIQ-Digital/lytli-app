"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useLanguage } from "@/components/language-provider"

export function TrialBanner({ daysLeft }: { daysLeft: number }) {
  const { t } = useLanguage()
  // Both screens already show the trial and the way to subscribe.
  const pathname = usePathname()
  if (pathname === "/billing" || pathname === "/account") return null

  return (
    <Link
      href="/billing"
      className="flex shrink-0 items-center justify-between gap-3 bg-muted px-5 pb-1 pt-[max(0.25rem,env(safe-area-inset-top))] text-[15px] text-foreground"
    >
      <span>{daysLeft === 1 ? t("trialOneDayLeft") : t("trialDaysLeft").replace("{n}", String(daysLeft))}</span>
      <span className="flex h-11 shrink-0 items-center font-bold underline">{t("subscribeNow")}</span>
    </Link>
  )
}
