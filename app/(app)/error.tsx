"use client"

import { useEffect } from "react"
import { useLanguage } from "@/components/language-provider"

export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const { t } = useLanguage()

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div role="alert" className="rounded-2xl border border-border bg-card p-6 text-center">
      <h1 className="text-base font-semibold text-foreground">{t("errorTitle")}</h1>
      <p className="mb-4 mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{t("errorBody")}</p>
      <button
        type="button"
        onClick={() => retry()}
        className="w-full rounded-full bg-coral py-4.5 text-[16px] font-bold text-coral-foreground cursor-pointer"
      >
        {t("tryAgain")}
      </button>
    </div>
  )
}
