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
      className="flex items-center justify-between gap-3 border-b border-mint-border bg-mint px-4 py-2 text-xs text-green-darker"
    >
      <span>{daysLeft === 1 ? t("trialOneDayLeft") : t("trialDaysLeft").replace("{n}", String(daysLeft))}</span>
      <span className="shrink-0 font-semibold underline">{t("subscribeNow")}</span>
    </Link>
  )
}
