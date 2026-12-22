import { redirect } from "next/navigation"
import { getCurrentUser, getPrimaryRecipient } from "@/lib/auth-helpers"
import { hasAccess, isSignupTrial, trialDaysLeft } from "@/lib/subscription"
import { ensureSubscription } from "@/lib/subscription-store"
import { getUserTimeZone } from "@/lib/user-time-zone"
import { getTodaySchedule } from "@/app/actions/medications"
import { MedicalDisclaimerNote } from "@/components/medical-disclaimer"
import { BottomNav } from "@/components/bottom-nav"
import { NotificationContextSync } from "@/components/notification-context-sync"
import { TrialBanner } from "@/components/trial-banner"
import { TimeZoneProvider } from "@/components/time-zone-provider"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  if (!user) redirect("/login")
  const recipient = await getPrimaryRecipient(user.id)
  if (!recipient) redirect("/onboarding")
  // Without access only /billing and /account open: the data behind every other page is gated by getActiveUserId.
  const sub = await ensureSubscription(user.id)
  const active = hasAccess(sub)
  const [timeZone, doses] = await Promise.all([getUserTimeZone(user.id), active ? getTodaySchedule() : []])
  const daysLeft = active && isSignupTrial(sub) ? trialDaysLeft(sub) : null

  // Only the content area scrolls. The page itself never does, so the bottom bar can't
  // move when the phone's browser shows or hides its own toolbar.
  return (
    <TimeZoneProvider timeZone={timeZone}>
      <div className="flex h-dvh flex-col overflow-hidden bg-background">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain">
          {daysLeft !== null && <TrialBanner daysLeft={daysLeft} />}
          <main className="flex flex-1 flex-col px-5 pb-5 pt-6">{children}</main>
          <MedicalDisclaimerNote />
        </div>
        <BottomNav hasMissedDose={doses.some((d) => d.status === "missed")} />
      </div>
      <NotificationContextSync />
    </TimeZoneProvider>
  )
}
