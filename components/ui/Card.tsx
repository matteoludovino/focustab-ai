import type { ReactNode } from "react"

export function Card({
  children,
  className = ""
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={`rounded-xl2 border border-surface-800/5 bg-white/70 p-5 shadow-sm backdrop-blur-sm dark:border-white/5 dark:bg-surface-900/60 ${className}`}
    >
      {children}
    </div>
  )
}
