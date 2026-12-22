export const DEFAULT_TIME_ZONE = "America/Sao_Paulo"

export function resolveTimeZone(timeZone: string | null | undefined) {
  if (!timeZone) return DEFAULT_TIME_ZONE
  try {
    new Intl.DateTimeFormat("en-US", { timeZone })
    return timeZone
  } catch {
    return DEFAULT_TIME_ZONE
  }
}

/** The wall-clock date and time of an instant in a time zone, as zero-padded strings. */
export function zonedParts(instant: Date, timeZone: string) {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  )
}

/** YYYY-MM-DD of an instant in a time zone. */
export function localDateKey(instant: Date, timeZone: string) {
  const p = zonedParts(instant, timeZone)
  return `${p.year}-${p.month}-${p.day}`
}

function offsetMs(instant: Date, timeZone: string) {
  const p = zonedParts(instant, timeZone)
  const wallClockAsUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  return wallClockAsUtc - Math.floor(instant.getTime() / 1000) * 1000
}

/** Converts a wall-clock date and time in a time zone to the matching UTC instant. */
export function zonedTimeToUtc(date: string, time: string, timeZone: string) {
  const [y, m, d] = date.split("-").map(Number)
  const [h, min] = time.split(":").map(Number)
  const wallClock = Date.UTC(y, m - 1, d, h ?? 0, min ?? 0)
  const first = wallClock - offsetMs(new Date(wallClock), timeZone)
  // Second pass corrects the offset when a DST change falls between the two instants.
  return new Date(wallClock - offsetMs(new Date(first), timeZone))
}
