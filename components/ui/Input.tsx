import type { InputHTMLAttributes } from "react"

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-lg border border-surface-800/10 bg-white px-3 py-2 text-sm outline-none focus:border-accent-500 dark:border-white/10 dark:bg-surface-800 dark:text-surface-100 ${props.className ?? ""}`}
    />
  )
}
