import { useCallback, useEffect, useState } from "react"
import { generateChecklist, summarizePage } from "~lib/ai"
import { STORAGE_KEYS } from "~lib/constants"
import { PageUnreadable, readActivePage } from "~lib/page"
import { getStorage, setStorage, watchStorage } from "~lib/storage"
import type { AIResult, AISettings } from "~lib/types"

/** The latest result, kept so the new tab can show it after the popup closes. */
export function useLastAIResult() {
  const [result, setResult] = useState<AIResult | null>(null)
  useEffect(() => {
    getStorage<AIResult | null>(STORAGE_KEYS.AI_LAST_RESULT, null).then(setResult)
    return watchStorage<AIResult | null>(STORAGE_KEYS.AI_LAST_RESULT, setResult)
  }, [])
  return result
}

/** Summarizes, or turns into a checklist, the page the user is on. */
export function usePageAI() {
  const result = useLastAIResult()
  const [loading, setLoading] = useState<AIResult["kind"] | null>(null)
  const [error, setError] = useState("")

  const run = useCallback(async (kind: AIResult["kind"]) => {
    setError("")
    const settings = await getStorage<AISettings>(STORAGE_KEYS.AI_SETTINGS, {
      apiKey: "",
      enabled: false
    })
    if (!settings.apiKey) {
      setError("Configure sua chave de API da Anthropic na tela de opções.")
      return
    }
    setLoading(kind)
    try {
      const page = await readActivePage()
      if (!page.text) {
        setError("Não encontrei texto nesta página.")
        return
      }
      const text =
        kind === "summary"
          ? await summarizePage(settings.apiKey, page.text)
          : await generateChecklist(settings.apiKey, page.text)
      await setStorage<AIResult>(STORAGE_KEYS.AI_LAST_RESULT, {
        kind,
        pageTitle: page.title,
        pageUrl: page.url,
        text,
        createdAt: Date.now()
      })
    } catch (e) {
      setError(
        e instanceof PageUnreadable
          ? "Esta página não pode ser lida por extensões. Abra um site e tente de novo."
          : e instanceof Error
            ? e.message
            : String(e)
      )
    } finally {
      setLoading(null)
    }
  }, [])

  return { result, loading, error, run }
}
