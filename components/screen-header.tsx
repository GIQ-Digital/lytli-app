"use client"

import { Plus } from "lucide-react"

export function ScreenHeader({
  title,
  sub,
  action,
}: {
  title: string
  sub?: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <header className="mb-5 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[30px] font-extrabold leading-[1.1] tracking-tight text-foreground">{title}</h1>
        {sub && <p className="mt-1 text-[15px] text-muted-foreground first-letter:uppercase">{sub}</p>}
      </div>
      {action && (
        <button
          type="button"
          aria-label={action.label}
          onClick={action.onClick}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90 cursor-pointer"
        >
          <Plus className="h-6 w-6" aria-hidden="true" />
        </button>
      )}
    </header>
  )
}
