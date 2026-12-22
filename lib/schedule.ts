export type DayPart = "morning" | "afternoon" | "evening"

/** Turns "8h", "8:00", "20h30" or "8:00 PM" into "HH:mm". Returns null when it isn't a time of day. */
export function normalizeTime(value: string): string | null {
  const match = value
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})(?:\s*(?::|h|\.)\s*(\d{2})?)?\s*(?:min|m|hs?)?\s*(a\.?m\.?|p\.?m\.?)?$/)
  if (!match) return null
  let hour = Number(match[1])
  const minute = Number(match[2] ?? "0")
  const suffix = match[3]?.[0]
  if (suffix) {
    if (hour < 1 || hour > 12) return null
    hour = (hour % 12) + (suffix === "p" ? 12 : 0)
  }
  if (hour > 23 || minute > 59) return null
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
}

function splitTimes(times: string) {
  return times
    .split(/[,;\n]|\s+(?:e|y|and)\s+/i)
    .map((t) => t.trim())
    .filter(Boolean)
}

/** Sorted, unique "HH:mm" times. Entries that aren't a time of day are ignored. */
export function parseTimes(times: string | null | undefined): string[] {
  if (!times) return []
  const valid = splitTimes(times)
    .map(normalizeTime)
    .filter((t): t is string => t !== null)
  return [...new Set(valid)].sort()
}

export function hasInvalidTimes(times: string) {
  return splitTimes(times).some((t) => normalizeTime(t) === null)
}

export function dayPartFor(time: string): DayPart {
  const hour = Number.parseInt(time.split(":")[0] ?? "0", 10)
  if (hour < 12) return "morning"
  if (hour < 18) return "afternoon"
  return "evening"
}

/** Format "HH:mm" (24h) into a 12h label like "8:00 AM". */
export function formatTime(time: string): string {
  const [hStr, mStr] = time.split(":")
  let hour = Number.parseInt(hStr ?? "0", 10)
  const min = mStr ?? "00"
  const suffix = hour >= 12 ? "PM" : "AM"
  hour = hour % 12
  if (hour === 0) hour = 12
  return `${hour}:${min} ${suffix}`
}
