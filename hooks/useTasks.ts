import { useCallback, useEffect, useState } from "react"
import { getStorage, updateStorage, watchStorage } from "~lib/storage"
import { STORAGE_KEYS } from "~lib/constants"
import { getPlanLimits } from "~lib/account"
import type { Task } from "~lib/types"

const NO_TASKS: Task[] = []

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [limitReached, setLimitReached] = useState(false)

  useEffect(() => {
    getStorage<Task[]>(STORAGE_KEYS.TASKS, NO_TASKS).then(setTasks)
    return watchStorage<Task[]>(STORAGE_KEYS.TASKS, setTasks)
  }, [])

  const addTask = useCallback(async (title: string) => {
    const limits = await getPlanLimits()
    let full = false
    await updateStorage(STORAGE_KEYS.TASKS, NO_TASKS, (current) => {
      full = current.length >= limits.maxTasks
      if (full) return current
      return [
        ...current,
        { id: crypto.randomUUID(), title, done: false, createdAt: Date.now() }
      ]
    })
    if (full) setLimitReached(true)
  }, [])

  const toggleTask = useCallback(
    (id: string) =>
      updateStorage(STORAGE_KEYS.TASKS, NO_TASKS, (current) =>
        current.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
      ),
    []
  )

  const removeTask = useCallback(
    (id: string) =>
      updateStorage(STORAGE_KEYS.TASKS, NO_TASKS, (current) =>
        current.filter((t) => t.id !== id)
      ),
    []
  )

  return { tasks, addTask, toggleTask, removeTask, limitReached, setLimitReached }
}
