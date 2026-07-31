import { useCallback, useEffect, useState } from "react"
import { getStorage, setStorage, watchStorage } from "~lib/storage"
import { STORAGE_KEYS } from "~lib/constants"
import { getPlanLimits } from "~lib/plan"
import type { Note } from "~lib/types"

export function useNotes() {
  const [notes, setNotes] = useState<Note[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [limitReached, setLimitReached] = useState(false)

  useEffect(() => {
    getStorage<Note[]>(STORAGE_KEYS.NOTES, []).then((value) => {
      setNotes(value)
      setActiveId(value[0]?.id ?? null)
    })
    return watchStorage<Note[]>(STORAGE_KEYS.NOTES, setNotes)
  }, [])

  const createNote = useCallback(async () => {
    const limits = await getPlanLimits()
    const current = await getStorage<Note[]>(STORAGE_KEYS.NOTES, [])
    if (current.length >= limits.maxNotes) {
      setLimitReached(true)
      return
    }
    const note: Note = {
      id: crypto.randomUUID(),
      title: "Nova nota",
      content: "",
      updatedAt: Date.now()
    }
    await setStorage(STORAGE_KEYS.NOTES, [...current, note])
    setActiveId(note.id)
  }, [])

  const updateNote = useCallback(async (id: string, patch: Partial<Note>) => {
    const current = await getStorage<Note[]>(STORAGE_KEYS.NOTES, [])
    const next = current.map((n) =>
      n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n
    )
    await setStorage(STORAGE_KEYS.NOTES, next)
  }, [])

  const deleteNote = useCallback(async (id: string) => {
    const current = await getStorage<Note[]>(STORAGE_KEYS.NOTES, [])
    const next = current.filter((n) => n.id !== id)
    await setStorage(STORAGE_KEYS.NOTES, next)
    setActiveId(next[0]?.id ?? null)
  }, [])

  return {
    notes,
    activeId,
    setActiveId,
    createNote,
    updateNote,
    deleteNote,
    limitReached,
    setLimitReached
  }
}
