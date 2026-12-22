import { getSubscription } from "@/app/actions/subscription"
import { getRequestRegion, getSubscribedPrice } from "@/app/actions/stripe"
import { BillingClient } from "@/components/billing-client"
import { hasAccess, isSubscribed, trialDaysLeft } from "@/lib/subscription"

export default async function BillingPage() {
  const [subscription, { region }, price] = await Promise.all([
    getSubscription(),
    getRequestRegion(),
    getSubscribedPrice(),
  ])
  return (
    <BillingClient
      region={region}
      subscribed={isSubscribed(subscription)}
      price={price}
      // Null once the trial is over, which locks the app.
      trialDaysLeft={hasAccess(subscription) ? trialDaysLeft(subscription) : null}
      status={subscription.status}
      cancelAtPeriodEnd={subscription.cancelAtPeriodEnd}
      currentPeriodEnd={subscription.currentPeriodEnd ? subscription.currentPeriodEnd.toISOString() : null}
    />
  )
}
