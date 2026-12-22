"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useLanguage } from "@/components/language-provider"
import { useTimeZone } from "@/components/time-zone-provider"
import { syncNotificationContext } from "@/app/actions/notification-prefs"

/** Keeps the user's language and time zone on the server so reminders arrive in the right language and at the right local time. */
export function NotificationContextSync() {
  const { lang } = useLanguage()
  const savedTimeZone = useTimeZone()
  const router = useRouter()

  useEffect(() => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    // The time zone is saved first so today's reminders are queued at the right local times.
    syncNotificationContext({ language: lang, timeZone })
      .then(() => {
        // The page was rendered with another time zone (first visit or travel), so render it again.
        if (timeZone && timeZone !== savedTimeZone) router.refresh()
        return fetch("/api/notifications/schedule-today", { method: "POST" })
      })
      .catch(() => {})
    // savedTimeZone is left out: it changes as a result of this sync and must not trigger another one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, router])

  return null
}
