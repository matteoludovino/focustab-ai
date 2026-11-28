import { useTasks } from "~hooks/useTasks"
import type { AIResult } from "~lib/types"

/** A summary's points, or a checklist whose items can become tasks. */
export function AIResultView({ result }: { result: AIResult }) {
  const { addTask } = useTasks()
  const checklist = result.kind === "checklist"

  return (
    <div className="flex flex-col gap-2">
      <p
        className="truncate text-xs text-surface-900/50 dark:text-surface-100/50"
        title={result.pageUrl}
      >
        {checklist ? "Checklist de" : "Resumo de"} {result.pageTitle}
      </p>
      {result.truncated && (
        <p className="text-xs text-surface-900/50 dark:text-surface-100/50">
          Página longa: a IA leu só o começo dela.
        </p>
      )}
      {result.items.length === 0 ? (
        <p className="text-sm text-surface-900/60 dark:text-surface-100/60">
          {checklist
            ? "Esta página não sugere tarefas."
            : "Não há o que resumir nesta página."}
        </p>
      ) : (
        <ul
          className={`flex flex-col gap-1 text-sm ${checklist ? "" : "list-disc pl-4"}`}
        >
          {result.items.map((item, i) => (
            <li
              key={i}
              className={
                checklist ? "flex items-center justify-between gap-2" : undefined
              }
            >
              <span>{item}</span>
              {checklist && (
                <button
                  className="shrink-0 text-xs text-accent-500 underline"
                  onClick={() => addTask(item)}
                >
                  + tarefa
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
