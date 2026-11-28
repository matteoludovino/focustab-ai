import { useState } from "react"
import { useFocusMode } from "~hooks/useFocusMode"
import { FREE_LIMITS } from "~lib/constants"
import { Button } from "~components/ui/Button"
import { Card } from "~components/ui/Card"
import { Input } from "~components/ui/Input"

export function FocusPanel() {
  const { focus, toggle, addDomain, removeDomain } = useFocusMode()
  const [draft, setDraft] = useState("")
  const [invalid, setInvalid] = useState(false)
  const [limitReached, setLimitReached] = useState(false)

  async function handleAdd() {
    if (!draft.trim()) return
    const outcome = await addDomain(draft)
    setInvalid(outcome === "invalid")
    setLimitReached(outcome === "limit")
    if (outcome === "added") setDraft("")
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Modo Foco</h2>
        <button
          role="switch"
          aria-checked={focus.enabled}
          aria-label="Modo Foco"
          onClick={toggle}
          className={`relative h-6 w-11 rounded-full transition-colors ${
            focus.enabled ? "bg-accent-500" : "bg-surface-800/20 dark:bg-white/10"
          }`}
        >
          <span
            className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
              focus.enabled ? "translate-x-5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>

      <p className="text-sm text-surface-900/60 dark:text-surface-100/60">
        Bloqueia sites de distração enquanto o modo foco estiver ativo.
      </p>

      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setInvalid(false)
          }}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder="exemplo.com"
          aria-invalid={invalid}
        />
        <Button onClick={handleAdd}>Adicionar</Button>
      </div>
      {invalid && (
        <p className="-mt-2 text-xs text-red-500">
          Digite um domínio, como exemplo.com, ou cole o endereço do site.
        </p>
      )}

      {limitReached && (
        <div className="-mt-2 rounded-lg bg-accent-500/10 px-3 py-2 text-xs text-accent-500">
          No plano gratuito, até {FREE_LIMITS.maxBlocklistDomains} sites. Assine o Pro
          para bloquear mais.
          <button
            className="ml-2 underline"
            onClick={() => chrome.runtime.openOptionsPage()}
          >
            ver o Pro
          </button>
        </div>
      )}

      <ul className="flex flex-wrap gap-2">
        {focus.blocklist.map((domain) => (
          <li
            key={domain}
            className="flex items-center gap-1 rounded-full bg-surface-100 px-3 py-1 text-xs dark:bg-surface-800"
          >
            {domain}
            <button
              onClick={() => removeDomain(domain)}
              aria-label={`Remover ${domain}`}
              className="text-red-500"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
