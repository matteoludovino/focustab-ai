import { useState } from "react"
import { getStorage } from "~lib/storage"
import { STORAGE_KEYS } from "~lib/constants"
import { getPlan } from "~lib/plan"
import { summarizePage, generateChecklist } from "~lib/ai"
import { useTasks } from "~hooks/useTasks"
import { Button } from "~components/ui/Button"
import { Card } from "~components/ui/Card"
import { Badge } from "~components/ui/Badge"
import type { AISettings } from "~lib/types"

async function getActivePageText(): Promise<string> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id) return ""
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => document.body.innerText
  })
  return (result as string) ?? ""
}

export function AIPanel() {
  const { addTask } = useTasks()
  const [isPro, setIsPro] = useState(false)
  const [loading, setLoading] = useState<"summary" | "checklist" | null>(null)
  const [summary, setSummary] = useState("")
  const [checklist, setChecklist] = useState("")
  const [error, setError] = useState("")

  useState(() => {
    getPlan().then((plan) => setIsPro(plan === "pro"))
  })

  async function withApiKey(action: (apiKey: string) => Promise<void>) {
    setError("")
    const settings = await getStorage<AISettings>(STORAGE_KEYS.AI_SETTINGS, {
      apiKey: "",
      enabled: false
    })
    if (!settings.apiKey) {
      setError("Configure sua chave de API da Anthropic na tela de opções.")
      return
    }
    await action(settings.apiKey)
  }

  async function handleSummarize() {
    setLoading("summary")
    await withApiKey(async (apiKey) => {
      const text = await getActivePageText()
      const result = await summarizePage(apiKey, text)
      setSummary(result)
    }).catch((e) => setError(e.message))
    setLoading(null)
  }

  async function handleChecklist() {
    setLoading("checklist")
    await withApiKey(async (apiKey) => {
      const text = await getActivePageText()
      const result = await generateChecklist(apiKey, text)
      setChecklist(result)
    }).catch((e) => setError(e.message))
    setLoading(null)
  }

  if (!isPro) {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <Badge tone="pro">Recurso Pro</Badge>
        <h2 className="font-semibold">Resumo e checklist com IA</h2>
        <p className="max-w-sm text-sm text-surface-900/60 dark:text-surface-100/60">
          Resuma qualquer página e transforme conteúdo em tarefas automaticamente. Disponível no
          plano Pro.
        </p>
        <Button>Fazer upgrade para o Pro</Button>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-500">{error}</p>
      )}

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Resumir página atual</h2>
          <Button onClick={handleSummarize} disabled={loading === "summary"}>
            {loading === "summary" ? "Resumindo..." : "Resumir"}
          </Button>
        </div>
        {summary && <p className="whitespace-pre-line text-sm">{summary}</p>}
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Gerar checklist da página</h2>
          <Button onClick={handleChecklist} disabled={loading === "checklist"}>
            {loading === "checklist" ? "Gerando..." : "Gerar"}
          </Button>
        </div>
        {checklist && (
          <ul className="flex flex-col gap-1 text-sm">
            {checklist
              .split("\n")
              .filter(Boolean)
              .map((line, i) => (
                <li key={i} className="flex items-center justify-between gap-2">
                  <span>{line}</span>
                  <button
                    className="text-xs text-accent-500 underline"
                    onClick={() => addTask(line)}>
                    + tarefa
                  </button>
                </li>
              ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
