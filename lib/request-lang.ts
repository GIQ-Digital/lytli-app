import type { Lang } from "@/lib/i18n"

/** Picks the app language from the `lytli-lang` cookie, then Accept-Language, then English. */
export function resolveRequestLang(headers: Pick<Headers, "get"> | undefined): Lang {
  const cookie = headers?.get("cookie") ?? ""
  const match = cookie.match(/(?:^|;\s*)lytli-lang=(pt|en|es)(?:;|$)/)
  if (match) return match[1] as Lang

  const accept = (headers?.get("accept-language") ?? "").toLowerCase()
  const primary = accept.split(",")[0]?.trim().slice(0, 2)
  return primary === "pt" || primary === "es" ? primary : "en"
}
