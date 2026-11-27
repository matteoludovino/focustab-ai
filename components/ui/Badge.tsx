import type { ReactNode } from "react"

export function Badge({
  children,
  tone = "neutral"
}: {
  children: ReactNode
  tone?: "neutral" | "pro"
}) {
  const styles =
    tone === "pro"
      ? "bg-accent-500/10 text-accent-500"
      : "bg-surface-100 text-surface-900/60 dark:bg-surface-800 dark:text-surface-100/60"
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide ${styles}`}
    >
      {children}
    </span>
  )
}
