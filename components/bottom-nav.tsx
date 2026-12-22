"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { House, Pill, MessageCircle, Calendar, Users, type LucideIcon } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { cn } from "@/lib/utils"
import type { TKey } from "@/lib/i18n"

const items: { href: string; icon: LucideIcon; labelKey: TKey; badge?: boolean }[] = [
  { href: "/home", icon: House, labelKey: "navHome" },
  { href: "/medications", icon: Pill, labelKey: "navMeds", badge: true },
  { href: "/ask", icon: MessageCircle, labelKey: "navAsk" },
  { href: "/schedule", icon: Calendar, labelKey: "navSchedule" },
  { href: "/family", icon: Users, labelKey: "navFamily" },
]

export function BottomNav({ hasMissedDose }: { hasMissedDose: boolean }) {
  const pathname = usePathname()
  const { t } = useLanguage()

  return (
    <nav className="flex w-full shrink-0 border-t border-border bg-card px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
      {items.map((item) => {
        const active = pathname === item.href
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-1 text-[12px] transition-colors",
              active ? "font-bold text-primary" : "font-medium text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "relative flex h-[30px] w-[52px] items-center justify-center rounded-full transition-colors",
                active && "bg-secondary",
              )}
            >
              <Icon className="h-[22px] w-[22px]" strokeWidth={1.9} aria-hidden="true" />
              {item.badge && hasMissedDose && (
                <span className="absolute right-2.5 top-0.5 h-2 w-2 rounded-full bg-destructive" />
              )}
            </span>
            {t(item.labelKey)}
          </Link>
        )
      })}
    </nav>
  )
}
