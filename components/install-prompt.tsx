"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { InstallSteps } from "@/components/install-steps"
import { LytliLogo } from "@/components/lytli-logo"
import { useLanguage } from "@/components/language-provider"
import {
  canPromptInstall,
  finishInvite,
  getInstallTarget,
  getInviteState,
  promptInstall,
  snoozeInvite,
  subscribeToInstall,
  type InstallTarget,
} from "@/lib/install"

const SHOW_DELAY_MS = 1200
// How long to wait for Android's own install offer before showing the manual steps.
const ANDROID_FALLBACK_MS = 6000

export function InstallPrompt() {
  const { t } = useLanguage()
  const [target, setTarget] = useState<InstallTarget | null>(null)
  const [showSteps, setShowSteps] = useState(false)

  useEffect(() => {
    const found = getInstallTarget()
    const invite = getInviteState()
    if (!found || invite === "quiet") return

    let timer: ReturnType<typeof setTimeout> | undefined
    const showIn = (ms: number) => {
      clearTimeout(timer)
      timer = setTimeout(() => setTarget(found), ms)
    }

    if (found !== "android" || canPromptInstall()) showIn(SHOW_DELAY_MS)
    // With no offer from the browser Lytli may already be installed, so ask only once.
    else if (invite === "new") showIn(ANDROID_FALLBACK_MS)

    const unsubscribe = subscribeToInstall(() => {
      if (canPromptInstall()) showIn(SHOW_DELAY_MS)
      else if (getInviteState() === "quiet") {
        clearTimeout(timer)
        setTarget(null)
      }
    })
    return () => {
      clearTimeout(timer)
      unsubscribe()
    }
  }, [])

  function dismiss() {
    snoozeInvite()
    setTarget(null)
  }

  function done() {
    // In-app browsers only got as far as "open this elsewhere", so ask again later.
    if (target === "ios" || target === "android") finishInvite()
    else snoozeInvite()
    setTarget(null)
  }

  async function install() {
    const outcome = await promptInstall()
    if (outcome === "unavailable") return setShowSteps(true)
    if (outcome === "accepted") finishInvite()
    else snoozeInvite()
    setTarget(null)
  }

  if (!target) return null

  return (
    <div className="fixed inset-x-0 bottom-20 z-40 mx-auto w-full max-w-[390px] px-4">
      <section
        role="dialog"
        aria-labelledby="install-title"
        aria-describedby="install-body"
        className="relative flex flex-col gap-4 rounded-2xl border border-mint-border bg-card p-4 shadow-lg animate-in fade-in slide-in-from-bottom-4 duration-300"
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("installNotNow")}
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3 pr-6">
          <LytliLogo size={48} className="shrink-0" />
          <div className="flex flex-col gap-0.5">
            <h2 id="install-title" className="text-[15px] font-semibold leading-snug text-foreground text-balance">
              {t("installTitle")}
            </h2>
            <p id="install-body" className="text-[13px] leading-relaxed text-body text-pretty">
              {t("installBody")}
            </p>
          </div>
        </div>

        {showSteps && <InstallSteps target={target} />}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={dismiss}
            className="flex-1 rounded-xl px-4 py-2.5 text-[14px] font-medium text-green-dark hover:bg-mint"
          >
            {t("installNotNow")}
          </button>
          {showSteps ? (
            <button
              type="button"
              onClick={done}
              className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-[14px] font-semibold text-primary-foreground hover:opacity-90"
            >
              {t("installGotIt")}
            </button>
          ) : (
            <button
              type="button"
              onClick={install}
              className="flex-1 rounded-xl bg-primary px-4 py-2.5 text-[14px] font-semibold text-primary-foreground hover:opacity-90"
            >
              {t("installButton")}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
