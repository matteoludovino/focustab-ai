import { useState } from "react"
import "~style.css"
import { usePomodoro } from "~hooks/usePomodoro"
import { useTasks } from "~hooks/useTasks"
import { Button } from "~components/ui/Button"
import { Input } from "~components/ui/Input"
import { PageAIActions } from "~components/ai/PageAIActions"

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

function IndexPopup() {
  const { state, secondsLeft, start, pause } = usePomodoro()
  const { addTask } = useTasks()
  const [draft, setDraft] = useState("")

  async function handleAdd() {
    if (!draft.trim()) return
    await addTask(draft.trim())
    setDraft("")
  }

  return (
    <div className="flex w-72 flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold">FocusTab AI</span>
        <button
          onClick={() => chrome.tabs.create({ url: "chrome://newtab" })}
          className="text-xs text-accent-500 underline"
        >
          abrir nova aba
        </button>
      </div>

      <div className="flex flex-col items-center gap-2 rounded-xl2 bg-surface-100 py-4 dark:bg-surface-800">
        <span role="timer" className="text-3xl font-semibold tabular-nums">
          {formatTime(secondsLeft)}
        </span>
        <Button
          variant={state.isRunning ? "secondary" : "primary"}
          onClick={state.isRunning ? pause : start}
        >
          {state.isRunning ? "Pausar" : "Iniciar foco"}
        </Button>
      </div>

      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder="Adicionar tarefa rápida..."
        />
        <Button variant="secondary" onClick={handleAdd}>
          +
        </Button>
      </div>

      <PageAIActions />
    </div>
  )
}

export default IndexPopup
