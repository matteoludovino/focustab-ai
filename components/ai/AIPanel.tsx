import { useEffect, useState } from "react"
import { getPlan } from "~lib/plan"
import { useLastAIResult } from "~hooks/useLastAIResult"
import { Button } from "~components/ui/Button"
import { Card } from "~components/ui/Card"
import { Badge } from "~components/ui/Badge"
import { AIResultView } from "~components/ai/AIResultView"

/**
 * The new tab's AI panel. A page is summarized from the toolbar popup, while the user is on it (the new
 * tab can't read other tabs); this panel explains that and shows the latest result.
 */
export function AIPanel() {
  const [isPro, setIsPro] = useState(false)
  const result = useLastAIResult()

  useEffect(() => {
    getPlan().then((plan) => setIsPro(plan === "pro"))
  }, [])

  if (!isPro) {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <Badge tone="pro">Recurso Pro</Badge>
        <h2 className="font-semibold">Resumo e checklist com IA</h2>
        <p className="max-w-sm text-sm text-surface-900/60 dark:text-surface-100/60">
          Resuma qualquer página e transforme conteúdo em tarefas automaticamente.
          Disponível no plano Pro.
        </p>
        <Button onClick={() => chrome.runtime.openOptionsPage()}>
          Fazer upgrade para o Pro
        </Button>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-2">
        <h2 className="font-semibold">Resumir ou gerar checklist de uma página</h2>
        <p className="text-sm text-surface-900/60 dark:text-surface-100/60">
          Abra a página e clique no ícone do FocusTab AI na barra do Chrome. O resultado
          aparece lá e fica salvo aqui.
        </p>
      </Card>
      {result && (
        <Card>
          <AIResultView result={result} />
        </Card>
      )}
    </div>
  )
}
