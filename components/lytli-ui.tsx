import { cn } from "@/lib/utils"

/** Heading of a group inside a screen. */
export function SectionLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h2 className={cn("mb-2.5 mt-6 text-lg font-bold tracking-tight text-foreground", className)}>{children}</h2>
}

export const primaryButtonClass =
  "flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-coral px-5 text-[17px] font-bold text-coral-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"

export const outlineButtonClass =
  "flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-full border-[1.5px] border-input bg-card px-5 text-[16px] font-bold text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
