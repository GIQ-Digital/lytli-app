"use client"

import { useEffect, useState } from "react"
import { ChevronRight, Smartphone } from "lucide-react"
import { InstallSteps } from "@/components/install-steps"
import { useLanguage } from "@/components/language-provider"
import { SheetModal } from "@/components/sheet-modal"
import { finishInvite, getInstallTarget, promptInstall, type InstallTarget } from "@/lib/install"

/** Permanent way to install, for whoever closed the card on the home screen. */
export function InstallAppRow() {
  const { t } = useLanguage()
  const [target, setTarget] = useState<InstallTarget | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => setTarget(getInstallTarget()), [])

  if (!target) return null

  async function install() {
    if ((await promptInstall()) === "unavailable") setOpen(true)
  }

  function close() {
    setOpen(false)
  }

  function done() {
    if (target === "ios" || target === "android") finishInvite()
    close()
  }

  return (
    <>
      <button
        type="button"
        onClick={install}
        className="mb-3.5 flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left text-[13px] font-medium text-foreground cursor-pointer"
      >
        <Smartphone className="h-4 w-4 shrink-0 text-green-dark" aria-hidden="true" />
        <span className="flex-1">{t("installTitle")}</span>
        <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </button>
      <SheetModal open={open} onClose={close} title={t("installTitle")}>
        <InstallSteps target={target} />
        <button
          type="button"
          onClick={done}
          className="mt-4 w-full rounded-full bg-primary py-3.5 text-sm font-medium text-primary-foreground cursor-pointer"
        >
          {t("installGotIt")}
        </button>
      </SheetModal>
    </>
  )
}
