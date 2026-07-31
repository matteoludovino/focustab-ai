import { useState } from "react"
import "~style.css"
import { Sidebar, type PanelKey } from "~components/layout/Sidebar"
import { TopBar } from "~components/layout/TopBar"
import { PomodoroWidget } from "~components/pomodoro/PomodoroWidget"
import { TaskList } from "~components/tasks/TaskList"
import { NotesPanel } from "~components/notes/NotesPanel"
import { FocusPanel } from "~components/focus/FocusPanel"
import { AIPanel } from "~components/ai/AIPanel"

const PANELS: Record<PanelKey, JSX.Element> = {
  pomodoro: <PomodoroWidget />,
  tasks: <TaskList />,
  notes: <NotesPanel />,
  focus: <FocusPanel />,
  ai: <AIPanel />
}

function NewTab() {
  const [active, setActive] = useState<PanelKey>("pomodoro")

  return (
    <div className="flex h-screen w-screen">
      <Sidebar active={active} onChange={setActive} />
      <div className="flex flex-1 flex-col">
        <TopBar />
        <main className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-8">
          {PANELS[active]}
        </main>
      </div>
    </div>
  )
}

export default NewTab
