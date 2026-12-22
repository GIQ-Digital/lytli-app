import "server-only"

import Stripe from "stripe"
import type { BillingInterval, PriceRegion } from "@/lib/pricing"

const stripe = new Stripe(process.env.STRIPE_ACCESS_TOKEN || "")

export default stripe
export { stripe }

export const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET

// Live prices of the "Lytli Pro" product. Price IDs are public identifiers, not secrets.
const PRICE_IDS: Record<PriceRegion, Record<BillingInterval, string>> = {
  international: { month: "price_1U2HioPN63tQbp4STZjX1RwQ", year: "price_1Upb6uPN63tQbp4SFAdgtWax" },
  brasil: { month: "price_1U2HioPN63tQbp4Sb6XWj5CG", year: "price_1Upb6tPN63tQbp4SlzLKYZEL" },
  americas: { month: "price_1U2HioPN63tQbp4SywWvQ6TX", year: "price_1Upb6uPN63tQbp4S3R4VY1eu" },
}

export function getPriceId(region: PriceRegion, interval: BillingInterval) {
  return PRICE_IDS[region][interval]
}
