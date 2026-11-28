import { useCallback, useEffect, useState } from "react"
import { getStorage, updateStorage, watchStorage } from "~lib/storage"
import { STORAGE_KEYS } from "~lib/constants"
import { getPlanLimits } from "~lib/account"
import type { Note } from "~lib/types"

const NO_NOTES: Note[] = []

export function useNotes() {
  const [notes, setNotes] = useState<Note[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [limitReached, setLimitReached] = useState(false)

  useEffect(() => {
    getStorage<Note[]>(STORAGE_KEYS.NOTES, NO_NOTES).then((value) => {
      setNotes(value)
      setActiveId(value[0]?.id ?? null)
    })
    return watchStorage<Note[]>(STORAGE_KEYS.NOTES, setNotes)
  }, [])

  const createNote = useCallback(async () => {
    const limits = await getPlanLimits()
    const note: Note = {
      id: crypto.randomUUID(),
      title: "Nova nota",
      content: "",
      updatedAt: Date.now()
    }
    let full = false
    await updateStorage(STORAGE_KEYS.NOTES, NO_NOTES, (current) => {
      full = current.length >= limits.maxNotes
      return full ? current : [...current, note]
    })
    if (full) setLimitReached(true)
    else setActiveId(note.id)
  }, [])

  const updateNote = useCallback(async (id: string, patch: Partial<Note>) => {
    await updateStorage(STORAGE_KEYS.NOTES, NO_NOTES, (current) =>
      current.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n))
    )
  }, [])

  const deleteNote = useCallback(async (id: string) => {
    const next = await updateStorage(STORAGE_KEYS.NOTES, NO_NOTES, (current) =>
      current.filter((n) => n.id !== id)
    )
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
