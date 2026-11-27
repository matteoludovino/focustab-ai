import { useEffect, useState } from "react"
import "~style.css"
import { getStorage, setStorage } from "~lib/storage"
import { STORAGE_KEYS } from "~lib/constants"
import { Card } from "~components/ui/Card"
import { Input } from "~components/ui/Input"
import { Button } from "~components/ui/Button"
import { Badge } from "~components/ui/Badge"
import type { AISettings, PlanTier } from "~lib/types"

function OptionsPage() {
  const [apiKey, setApiKey] = useState("")
  const [plan, setPlan] = useState<PlanTier>("free")
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    getStorage<AISettings>(STORAGE_KEYS.AI_SETTINGS, { apiKey: "", enabled: false }).then(
      (s) => setApiKey(s.apiKey)
    )
    getStorage<PlanTier>(STORAGE_KEYS.PLAN, "free").then(setPlan)
  }, [])

  async function handleSave() {
    await setStorage<AISettings>(STORAGE_KEYS.AI_SETTINGS, {
      apiKey,
      enabled: Boolean(apiKey)
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  async function togglePlan() {
    const next: PlanTier = plan === "free" ? "pro" : "free"
    await setStorage(STORAGE_KEYS.PLAN, next)
    setPlan(next)
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 p-8">
      <h1 className="text-lg font-semibold">Configurações — FocusTab AI</h1>

      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Plano</h2>
          <Badge tone={plan === "pro" ? "pro" : "neutral"}>
            {plan === "pro" ? "Pro" : "Gratuito"}
          </Badge>
        </div>
        <p className="text-sm text-surface-900/60 dark:text-surface-100/60">
          Ambiente de demonstração local. Em produção, este estado deve vir da validação
          de licença/assinatura do backend.
        </p>
        <Button variant="secondary" onClick={togglePlan}>
          {plan === "pro" ? "Voltar para o gratuito" : "Simular upgrade para o Pro"}
        </Button>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Chave de API (Anthropic)</h2>
        <p className="text-sm text-surface-900/60 dark:text-surface-100/60">
          Necessária para os recursos de IA (resumo e checklist). Armazenada apenas
          localmente no seu navegador.
        </p>
        <Input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="sk-ant-..."
        />
        <Button onClick={handleSave}>{saved ? "Salvo ✓" : "Salvar"}</Button>
      </Card>
    </div>
  )
}

export default OptionsPage
