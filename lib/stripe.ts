import "server-only"

import Stripe from "stripe"
import type { BillingInterval, PriceRegion } from "@/lib/pricing"

const stripe = new Stripe(process.env.STRIPE_ACCESS_TOKEN || "")

export default stripe
export { stripe }

export const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET

// Price IDs are public identifiers (not secrets); env vars override the defaults.
// A yearly plan is only offered in the regions whose yearly price ID is set.
const PRICE_IDS: Record<PriceRegion, Record<BillingInterval, string | undefined>> = {
  international: {
    month: process.env.STRIPE_PRICE_ID_USD || "price_1UIhs5AF2CmMVQpXhyai7oSq",
    year: process.env.STRIPE_PRICE_ID_USD_YEAR,
  },
  brasil: {
    month: process.env.STRIPE_PRICE_ID_BRL || "price_1UIiKTAF2CmMVQpXDHSZP32t",
    year: process.env.STRIPE_PRICE_ID_BRL_YEAR,
  },
  americas: {
    month: process.env.STRIPE_PRICE_ID_LATAM || "price_1UIiKTAF2CmMVQpX2nfI2OT6",
    year: process.env.STRIPE_PRICE_ID_LATAM_YEAR,
  },
}

export function getPriceId(region: PriceRegion, interval: BillingInterval) {
  return PRICE_IDS[region][interval]
}
