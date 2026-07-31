import { useState } from "react"
import { useFocusMode } from "~hooks/useFocusMode"
import { Button } from "~components/ui/Button"
import { Card } from "~components/ui/Card"
import { Input } from "~components/ui/Input"

export function FocusPanel() {
  const { focus, toggle, updateBlocklist } = useFocusMode()
  const [draft, setDraft] = useState("")

  function addDomain() {
    const domain = draft.trim().toLowerCase()
    if (!domain || focus.blocklist.includes(domain)) return
    updateBlocklist([...focus.blocklist, domain])
    setDraft("")
  }

  function removeDomain(domain: string) {
    updateBlocklist(focus.blocklist.filter((d) => d !== domain))
  }

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Modo Foco</h2>
        <button
          onClick={toggle}
          className={`relative h-6 w-11 rounded-full transition-colors ${
            focus.enabled ? "bg-accent-500" : "bg-surface-800/20 dark:bg-white/10"
          }`}>
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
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
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addDomain()}
          placeholder="exemplo.com"
        />
        <Button onClick={addDomain}>Adicionar</Button>
      </div>

      <ul className="flex flex-wrap gap-2">
        {focus.blocklist.map((domain) => (
          <li
            key={domain}
            className="flex items-center gap-1 rounded-full bg-surface-100 px-3 py-1 text-xs dark:bg-surface-800">
            {domain}
            <button onClick={() => removeDomain(domain)} className="text-red-500">×</button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
