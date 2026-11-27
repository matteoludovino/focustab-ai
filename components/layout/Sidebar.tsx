export type PanelKey = "tasks" | "notes" | "pomodoro" | "focus" | "ai"

const ITEMS: { key: PanelKey; label: string; icon: string }[] = [
  { key: "pomodoro", label: "Pomodoro", icon: "◷" },
  { key: "tasks", label: "Tarefas", icon: "☑" },
  { key: "notes", label: "Notas", icon: "▤" },
  { key: "focus", label: "Foco", icon: "◈" },
  { key: "ai", label: "IA", icon: "✦" }
]

export function Sidebar({
  active,
  onChange
}: {
  active: PanelKey
  onChange: (key: PanelKey) => void
}) {
  return (
    <aside className="flex w-56 flex-col gap-1 border-r border-surface-800/5 p-4 dark:border-white/5">
      <div className="mb-4 px-2 text-lg font-semibold tracking-tight">FocusTab AI</div>
      {ITEMS.map((item) => (
        <button
          key={item.key}
          onClick={() => onChange(item.key)}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
            active === item.key
              ? "bg-accent-500/10 text-accent-500 font-medium"
              : "text-surface-900/70 hover:bg-surface-100 dark:text-surface-100/70 dark:hover:bg-surface-800/60"
          }`}
        >
          <span className="w-4 text-center">{item.icon}</span>
          {item.label}
        </button>
      ))}
    </aside>
  )
}
