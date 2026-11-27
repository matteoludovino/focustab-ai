import { useCallback, useEffect, useState } from "react"
import { getStorage, setStorage, watchStorage } from "~lib/storage"
import { STORAGE_KEYS } from "~lib/constants"
import { getPlanLimits } from "~lib/plan"
import type { Task } from "~lib/types"

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [limitReached, setLimitReached] = useState(false)

  useEffect(() => {
    getStorage<Task[]>(STORAGE_KEYS.TASKS, []).then(setTasks)
    return watchStorage<Task[]>(STORAGE_KEYS.TASKS, setTasks)
  }, [])

  const addTask = useCallback(async (title: string) => {
    const limits = await getPlanLimits()
    const current = await getStorage<Task[]>(STORAGE_KEYS.TASKS, [])
    if (current.length >= limits.maxTasks) {
      setLimitReached(true)
      return
    }
    const next: Task[] = [
      ...current,
      { id: crypto.randomUUID(), title, done: false, createdAt: Date.now() }
    ]
    await setStorage(STORAGE_KEYS.TASKS, next)
  }, [])

  const toggleTask = useCallback(async (id: string) => {
    const current = await getStorage<Task[]>(STORAGE_KEYS.TASKS, [])
    const next = current.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    await setStorage(STORAGE_KEYS.TASKS, next)
  }, [])

  const removeTask = useCallback(async (id: string) => {
    const current = await getStorage<Task[]>(STORAGE_KEYS.TASKS, [])
    await setStorage(
      STORAGE_KEYS.TASKS,
      current.filter((t) => t.id !== id)
    )
  }, [])

  return { tasks, addTask, toggleTask, removeTask, limitReached, setLimitReached }
}
