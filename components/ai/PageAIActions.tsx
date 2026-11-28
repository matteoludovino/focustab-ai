import { useAccount } from "~hooks/useAccount"
import { usePageAI } from "~hooks/usePageAI"
import { Button } from "~components/ui/Button"
import { AIResultView } from "~components/ai/AIResultView"

/** The popup's AI actions, on the page the user is on. */
export function PageAIActions() {
  const account = useAccount()
  const { result, loading, error, run } = usePageAI()

  if (account === undefined) return null
  const alert = error && (
    <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-500">
      {error}
    </p>
  )

  if (account?.plan !== "pro") {
    // Also reached when a request finds the session ended: its message stays visible.
    return (
      <div className="flex flex-col gap-2">
        {alert}
        <p className="text-xs text-surface-900/60 dark:text-surface-100/60">
          Resumo e checklist desta página com IA:{" "}
          <button
            className="text-accent-500 underline"
            onClick={() => chrome.runtime.openOptionsPage()}
          >
            {account ? "recurso Pro" : "entre na sua conta"}
          </button>
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="text-xs font-semibold uppercase tracking-wide text-surface-900/50 dark:text-surface-100/50">
        IA nesta página
      </span>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          onClick={() => run("summary")}
          disabled={loading !== null}
        >
          {loading === "summary" ? "Resumindo..." : "Resumir"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => run("checklist")}
          disabled={loading !== null}
        >
          {loading === "checklist" ? "Gerando..." : "Checklist"}
        </Button>
      </div>
      {alert}
      {result && !loading && (
        <div className="max-h-64 overflow-y-auto">
          <AIResultView result={result} />
        </div>
      )}
    </div>
  )
}
