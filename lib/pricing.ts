export type PriceRegion = "americas" | "brasil" | "international"
export type BillingInterval = "month" | "year"

export const TRIAL_DAYS = 7

const LATAM_COUNTRIES = new Set([
  "AR", "MX", "CO", "CL", "PE", "UY", "EC", "BO", "PY", "VE",
  "CU", "DO", "GT", "HN", "SV", "NI", "CR", "PA", "PR",
])

export function getRegionForCountry(country: string | null | undefined): PriceRegion {
  const code = country?.trim().toUpperCase()
  if (code === "BR") return "brasil"
  if (code && LATAM_COUNTRIES.has(code)) return "americas"
  return "international"
}

/**
 * Prices in cents. The yearly ones are charged exactly as written here. The monthly ones are
 * only displayed: the charge comes from the Stripe price in lib/stripe.ts, so keep both equal.
 */
export const REGION_PRICES: Record<PriceRegion, { currency: "usd" | "brl"; month: number; year: number }> = {
  americas: { currency: "usd", month: 499, year: 4990 },
  brasil: { currency: "brl", month: 1990, year: 19900 },
  international: { currency: "usd", month: 999, year: 9990 },
}

const LOCALES = { en: "en-US", pt: "pt-BR", es: "es-MX" } as const

export function formatPrice(cents: number, currency: string, lang: keyof typeof LOCALES) {
  const amount = (cents / 100).toLocaleString(LOCALES[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const code = currency.toLowerCase()
  if (code === "brl") return `R$ ${amount}`
  if (code === "usd") return lang === "en" ? `$${amount}` : `US$ ${amount}`
  return `${code.toUpperCase()} ${amount}`
}
