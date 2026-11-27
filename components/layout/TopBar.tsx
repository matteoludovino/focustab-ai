import { useTheme } from "~hooks/useTheme"

export function TopBar() {
  const { theme, changeTheme } = useTheme()

  const nextTheme = theme === "light" ? "dark" : theme === "dark" ? "system" : "light"
  const icon = theme === "light" ? "☀" : theme === "dark" ? "☾" : "◐"

  return (
    <header className="flex items-center justify-between border-b border-surface-800/5 px-6 py-3 dark:border-white/5">
      <span className="text-sm text-surface-900/50 dark:text-surface-100/50">
        {new Date().toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "2-digit",
          month: "long"
        })}
      </span>
      <button
        onClick={() => changeTheme(nextTheme)}
        title={`Tema: ${theme}`}
        className="rounded-lg px-2.5 py-1.5 text-sm hover:bg-surface-100 dark:hover:bg-surface-800/60"
      >
        {icon}
      </button>
    </header>
  )
}
