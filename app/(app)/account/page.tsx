import { AccountClient } from "@/components/account-client"
import { getSession } from "@/lib/auth-helpers"
import { getSubscription } from "@/app/actions/subscription"
import { hasAccess, isSubscribed, trialDaysLeft } from "@/lib/subscription"
import { getFamilyUpdatesEnabled } from "@/app/actions/notification-prefs"

export default async function AccountPage() {
  const [session, sub, familyUpdates] = await Promise.all([
    getSession(),
    getSubscription(),
    getFamilyUpdatesEnabled(),
  ])

  const active = hasAccess(sub)

  return (
    <AccountClient
      name={session?.user?.name ?? ""}
      email={session?.user?.email ?? ""}
      plan={!active ? "ended" : sub.status === "trialing" ? "trial" : "subscribed"}
      trialDaysLeft={trialDaysLeft(sub)}
      cancelAtPeriodEnd={sub.cancelAtPeriodEnd}
      canCancel={isSubscribed(sub) && Boolean(sub.stripeSubscriptionId)}
      familyUpdates={familyUpdates}
    />
  )
}
