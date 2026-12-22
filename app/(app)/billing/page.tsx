import { getSubscription } from "@/app/actions/subscription"
import { getPlanPrices, getSubscribedPrice } from "@/app/actions/stripe"
import { BillingClient } from "@/components/billing-client"
import { hasAccess, isSubscribed, trialDaysLeft } from "@/lib/subscription"

export default async function BillingPage() {
  const [subscription, plans, price] = await Promise.all([
    getSubscription(),
    getPlanPrices(),
    getSubscribedPrice(),
  ])
  return (
    <BillingClient
      plans={plans}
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
