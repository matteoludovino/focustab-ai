import { useState } from "react"
import { useTasks } from "~hooks/useTasks"
import { Button } from "~components/ui/Button"
import { Card } from "~components/ui/Card"
import { Input } from "~components/ui/Input"
import { Badge } from "~components/ui/Badge"

export function TaskList() {
  const { tasks, addTask, toggleTask, removeTask, limitReached, setLimitReached } =
    useTasks()
  const [draft, setDraft] = useState("")

  async function handleAdd() {
    if (!draft.trim()) return
    await addTask(draft.trim())
    setDraft("")
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Tarefas</h2>
        <Badge>{tasks.filter((t) => !t.done).length} pendentes</Badge>
      </div>

      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder="Adicionar tarefa..."
        />
        <Button onClick={handleAdd}>Adicionar</Button>
      </div>

      {limitReached && (
        <div className="rounded-lg bg-accent-500/10 px-3 py-2 text-xs text-accent-500">
          Limite do plano gratuito atingido. Faça upgrade para o Pro para tarefas
          ilimitadas.
          <button className="ml-2 underline" onClick={() => setLimitReached(false)}>
            fechar
          </button>
        </div>
      )}

      <ul className="flex flex-col gap-1">
        {tasks.map((task) => (
          <li
            key={task.id}
            className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-100 dark:hover:bg-surface-800/50"
          >
            <input
              type="checkbox"
              checked={task.done}
              onChange={() => toggleTask(task.id)}
              className="accent-accent-500"
            />
            <span
              className={`flex-1 text-sm ${task.done ? "text-surface-900/30 line-through dark:text-surface-100/30" : ""}`}
            >
              {task.title}
            </span>
            <button
              onClick={() => removeTask(task.id)}
              className="hidden text-xs text-red-500 group-hover:block"
            >
              remover
            </button>
          </li>
        ))}
        {tasks.length === 0 && (
          <p className="py-4 text-center text-sm text-surface-900/40 dark:text-surface-100/40">
            Nenhuma tarefa por aqui ainda.
          </p>
        )}
      </ul>
    </Card>
  )
}
