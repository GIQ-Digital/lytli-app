import { cn } from "@/lib/utils"

export function LytliLogo({ size = 52, className }: { size?: number; className?: string }) {
  const radius = size * 0.22
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(className)}
      role="img"
      aria-label="Lytli"
    >
      <rect width="200" height="200" rx={radius * (200 / size)} ry={radius * (200 / size)} fill="#F08060" />
      <path
        d="M100 46 C75 46 54 67 54 91 C54 114 70 130 100 158 C130 130 146 114 146 91 C146 67 125 46 100 46 Z"
        fill="none"
        stroke="white"
        strokeWidth={11}
        strokeLinejoin="round"
      />
    </svg>
  )
}
