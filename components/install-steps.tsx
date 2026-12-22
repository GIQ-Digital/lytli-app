"use client"

import { Compass, EllipsisVertical, Share, SquarePlus, type LucideIcon } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import type { TKey } from "@/lib/i18n"
import type { InstallTarget } from "@/lib/install"

const STEPS: Record<InstallTarget, { icon: LucideIcon; text: TKey }[]> = {
  ios: [
    { icon: Share, text: "installIosStep1" },
    { icon: SquarePlus, text: "installIosStep2" },
  ],
  "ios-in-app": [{ icon: Compass, text: "installOpenSafari" }],
  android: [
    { icon: EllipsisVertical, text: "installAndroidStep1" },
    { icon: SquarePlus, text: "installAndroidStep2" },
  ],
  "android-in-app": [{ icon: Compass, text: "installOpenChrome" }],
}

export function InstallSteps({ target }: { target: InstallTarget }) {
  const { t } = useLanguage()
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-mint p-3 text-[16px] leading-snug text-green-darker">
      <ol className="flex flex-col gap-2.5">
        {STEPS[target].map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2.5">
            <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span>{t(text)}</span>
          </li>
        ))}
      </ol>
      {target === "ios" && <p className="text-[13px]">{t("installIosSignIn")}</p>}
    </div>
  )
}
