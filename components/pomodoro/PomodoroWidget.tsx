import { usePomodoro } from "~hooks/usePomodoro"
import { Button } from "~components/ui/Button"
import { Card } from "~components/ui/Card"

const PHASE_LABEL: Record<string, string> = {
  focus: "Foco",
  shortBreak: "Pausa curta",
  longBreak: "Pausa longa"
}

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

export function PomodoroWidget() {
  const { state, secondsLeft, start, pause, reset } = usePomodoro()

  return (
    <Card className="flex flex-col items-center gap-6 py-10">
      <span className="text-sm font-medium uppercase tracking-widest text-surface-900/50 dark:text-surface-100/50">
        {PHASE_LABEL[state.phase]}
      </span>
      <span role="timer" className="text-6xl font-semibold tabular-nums">
        {formatTime(secondsLeft)}
      </span>
      <div className="flex gap-2">
        {state.isRunning ? (
          <Button variant="secondary" onClick={pause}>
            Pausar
          </Button>
        ) : (
          <Button onClick={start}>Iniciar</Button>
        )}
        <Button variant="ghost" onClick={reset}>
          Reiniciar
        </Button>
      </div>
      <span className="text-xs text-surface-900/40 dark:text-surface-100/40">
        {state.cyclesCompleted} ciclos concluídos hoje
      </span>
    </Card>
  )
}
