import { useNotes } from "~hooks/useNotes"
import { Button } from "~components/ui/Button"
import { Card } from "~components/ui/Card"

export function NotesPanel() {
  const {
    notes,
    activeId,
    setActiveId,
    createNote,
    updateNote,
    deleteNote,
    limitReached,
    setLimitReached
  } = useNotes()

  const activeNote = notes.find((n) => n.id === activeId)

  return (
    <div className="flex gap-4">
      <Card className="w-56 shrink-0">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Notas</h2>
          <Button variant="ghost" onClick={createNote}>
            + Nova
          </Button>
        </div>
        {limitReached && (
          <p className="mb-2 rounded-lg bg-accent-500/10 px-2 py-1.5 text-xs text-accent-500">
            Limite do plano gratuito atingido.
            <button className="ml-1 underline" onClick={() => setLimitReached(false)}>
              fechar
            </button>
          </p>
        )}
        <ul className="flex flex-col gap-1">
          {notes.map((note) => (
            <li key={note.id}>
              <button
                onClick={() => setActiveId(note.id)}
                className={`w-full truncate rounded-lg px-2 py-1.5 text-left text-sm ${
                  note.id === activeId
                    ? "bg-accent-500/10 text-accent-500"
                    : "hover:bg-surface-100 dark:hover:bg-surface-800/50"
                }`}
              >
                {note.title || "Sem título"}
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="flex-1">
        {activeNote ? (
          <div className="flex h-full flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <input
                value={activeNote.title}
                onChange={(e) => updateNote(activeNote.id, { title: e.target.value })}
                className="w-full bg-transparent text-lg font-semibold outline-none"
                placeholder="Título"
              />
              <Button variant="danger" onClick={() => deleteNote(activeNote.id)}>
                Excluir
              </Button>
            </div>
            <textarea
              value={activeNote.content}
              onChange={(e) => updateNote(activeNote.id, { content: e.target.value })}
              placeholder="Escreva algo..."
              className="min-h-[280px] flex-1 resize-none bg-transparent text-sm outline-none"
            />
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-surface-900/40 dark:text-surface-100/40">
            Crie uma nota para começar.
          </p>
        )}
      </Card>
    </div>
  )
}
