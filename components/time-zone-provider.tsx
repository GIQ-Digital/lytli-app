"use client"

import { createContext, useContext } from "react"
import { DEFAULT_TIME_ZONE } from "@/lib/timezone"

const TimeZoneContext = createContext(DEFAULT_TIME_ZONE)

/** Shares the user's saved time zone, so the server and the phone render the same dates and times. */
export function TimeZoneProvider({ timeZone, children }: { timeZone: string; children: React.ReactNode }) {
  return <TimeZoneContext.Provider value={timeZone}>{children}</TimeZoneContext.Provider>
}

export function useTimeZone() {
  return useContext(TimeZoneContext)
}
