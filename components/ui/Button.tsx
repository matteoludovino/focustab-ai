import type { ButtonHTMLAttributes, ReactNode } from "react"

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger"
  children: ReactNode
}

const VARIANTS: Record<string, string> = {
  primary: "bg-accent-500 text-white hover:bg-accent-600",
  secondary:
    "bg-surface-100 text-surface-900 hover:bg-surface-100/70 dark:bg-surface-800 dark:text-surface-100",
  ghost: "bg-transparent hover:bg-surface-100 dark:hover:bg-surface-800/60",
  danger: "bg-red-500/10 text-red-500 hover:bg-red-500/20"
}

export function Button({
  variant = "primary",
  className = "",
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
