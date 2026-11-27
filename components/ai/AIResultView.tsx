import { useTasks } from "~hooks/useTasks"
import type { AIResult } from "~lib/types"

/** A summary as text, or a checklist whose items can become tasks. */
export function AIResultView({ result }: { result: AIResult }) {
  const { addTask } = useTasks()
  const items = result.text
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter(Boolean)

  return (
    <div className="flex flex-col gap-2">
      <p
        className="truncate text-xs text-surface-900/50 dark:text-surface-100/50"
        title={result.pageUrl}
      >
        {result.kind === "summary" ? "Resumo de" : "Checklist de"} {result.pageTitle}
      </p>
      {result.kind === "summary" ? (
        <p className="whitespace-pre-line text-sm">{result.text}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {items.map((item, i) => (
            <li key={i} className="flex items-center justify-between gap-2">
              <span>{item}</span>
              <button
                className="shrink-0 text-xs text-accent-500 underline"
                onClick={() => addTask(item)}
              >
                + tarefa
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
