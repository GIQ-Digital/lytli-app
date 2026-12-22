"use server"

import { headers } from "next/headers"
import { stripe, getPriceIdForRegion } from "@/lib/stripe"
import { getRegionForCountry, REGION_PRICES, type BillingInterval, type PriceRegion } from "@/lib/pricing"
import { db } from "@/lib/db"
import { subscriptions } from "@/lib/db/schema"
import { getSession, getUserId } from "@/lib/auth-helpers"
import { getSubscription } from "@/app/actions/subscription"
import { hasAccess, isSignupTrial, isSubscribed, subscriptionPeriodEnd, trialDaysLeft } from "@/lib/subscription"
import { revalidatePath } from "next/cache"

/** Region is derived server-side from Vercel's geo header so clients can't pick a cheaper price. */
export async function getRequestRegion() {
  const country = (await headers()).get("x-vercel-ip-country")
  return { country, region: getRegionForCountry(country) }
}

async function lineItem(region: PriceRegion, interval: BillingInterval) {
  const monthlyPriceId = getPriceIdForRegion(region)
  if (interval === "month") return { price: monthlyPriceId, quantity: 1 }

  // The yearly price is sent inline under the monthly price's product, so it needs no setup in Stripe.
  const monthly = await stripe.prices.retrieve(monthlyPriceId)
  return {
    price_data: {
      currency: REGION_PRICES[region].currency,
      product: typeof monthly.product === "string" ? monthly.product : monthly.product.id,
      unit_amount: REGION_PRICES[region].year,
      recurring: { interval: "year" as const },
    },
    quantity: 1,
  }
}

/** Start an embedded Checkout session for the monthly or yearly subscription. */
export async function startProCheckout(requestedInterval: BillingInterval) {
  const interval: BillingInterval = requestedInterval === "year" ? "year" : "month"
  const session = await getSession()
  if (!session?.user) throw new Error("Unauthorized")

  // A second checkout would leave the user paying for two subscriptions.
  const current = await getSubscription()
  if (isSubscribed(current)) throw new Error("Already subscribed")

  const { country, region } = await getRequestRegion()

  // Subscribing early keeps the days left in the trial; after it, the card is charged right away.
  const freeDays = isSignupTrial(current) && hasAccess(current) ? trialDaysLeft(current) : null

  const checkout = await stripe.checkout.sessions.create({
    ui_mode: "embedded_page",
    redirect_on_completion: "never",
    mode: "subscription",
    customer_email: session.user.email ?? undefined,
    client_reference_id: session.user.id,
    line_items: [await lineItem(region, interval)],
    subscription_data: {
      ...(freeDays ? { trial_period_days: freeDays } : {}),
      metadata: { userId: session.user.id, region },
    },
    metadata: { userId: session.user.id, region, country: country ?? "unknown" },
  })

  return { clientSecret: checkout.client_secret, sessionId: checkout.id }
}

/**
 * Verify a completed Checkout session server-side and activate the Pro plan.
 * Called from the client once the embedded checkout reports completion.
 */
export async function confirmProCheckout(sessionId: string) {
  const userId = await getUserId()
  const checkout = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["subscription"],
  })

  // Only trust a paid session that belongs to this user.
  if (checkout.client_reference_id !== userId) throw new Error("Session mismatch")
  // Trials complete with payment_status "no_payment_required", so status is the source of truth.
  if (checkout.status !== "complete") {
    return { ok: false as const }
  }

  const sub = typeof checkout.subscription === "object" ? checkout.subscription : null
  const periodEnd = sub ? subscriptionPeriodEnd(sub) : null
  const status = sub?.status ?? "active"

  await db
    .insert(subscriptions)
    .values({
      userId,
      plan: "pro",
      status,
      stripeCustomerId: typeof checkout.customer === "string" ? checkout.customer : (checkout.customer?.id ?? null),
      stripeSubscriptionId: sub?.id ?? (typeof checkout.subscription === "string" ? checkout.subscription : null),
      currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
      cancelAtPeriodEnd: false,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: subscriptions.userId,
      set: {
        plan: "pro",
        status,
        stripeCustomerId: typeof checkout.customer === "string" ? checkout.customer : (checkout.customer?.id ?? null),
        stripeSubscriptionId: sub?.id ?? (typeof checkout.subscription === "string" ? checkout.subscription : null),
        currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
        cancelAtPeriodEnd: false,
        updatedAt: new Date(),
      },
    })

  revalidatePath("/", "layout")
  return { ok: true as const }
}

/** What a subscriber actually pays, read from Stripe because the price can differ from the region they are in now. */
export async function getSubscribedPrice() {
  const sub = await getSubscription()
  if (!isSubscribed(sub) || !sub.stripeSubscriptionId) return null
  try {
    const stripeSub = await stripe.subscriptions.retrieve(sub.stripeSubscriptionId)
    const price = stripeSub.items.data[0]?.price
    if (!price?.unit_amount || !price.recurring) return null
    const interval: BillingInterval = price.recurring.interval === "year" ? "year" : "month"
    return { amount: price.unit_amount, currency: price.currency, interval }
  } catch (err) {
    console.log("[billing] Could not read the subscription price:", (err as Error).message)
    return null
  }
}
