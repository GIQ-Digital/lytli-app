import "server-only"

import Stripe from "stripe"
import type { BillingInterval, PriceRegion } from "@/lib/pricing"

const stripe = new Stripe(process.env.STRIPE_ACCESS_TOKEN || "")

export default stripe
export { stripe }

export const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET

// Live prices of the "Lytli Pro" product. Price IDs are public identifiers, not secrets.
// A yearly plan is only offered in the regions that have a yearly price here.
const PRICE_IDS: Record<PriceRegion, Partial<Record<BillingInterval, string>>> = {
  international: { month: "price_1U2HioPN63tQbp4STZjX1RwQ" },
  brasil: { month: "price_1U2HioPN63tQbp4Sb6XWj5CG" },
  americas: { month: "price_1U2HioPN63tQbp4SywWvQ6TX" },
}

export function getPriceId(region: PriceRegion, interval: BillingInterval) {
  return PRICE_IDS[region][interval]
}
