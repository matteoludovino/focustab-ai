import { useCallback, useState } from "react"
import { useLastAIResult } from "~hooks/useLastAIResult"
import { AIError, askAboutPage, type AIErrorCode } from "~lib/ai"
import { STORAGE_KEYS } from "~lib/constants"
import { PageUnreadable, readActivePage } from "~lib/page"
import { getStorage, setStorage } from "~lib/storage"
import type { AIResult, AISettings } from "~lib/types"

const AI_ERRORS: Record<AIErrorCode, string> = {
  invalid_key: "A chave de API foi recusada. Confira a chave na tela de opções.",
  rate_limited:
    "Muitos pedidos seguidos para a sua chave. Espere um pouco e tente de novo.",
  overloaded: "O serviço da Anthropic está ocupado agora. Tente de novo em instantes.",
  offline: "Não consegui falar com a Anthropic. Confira sua conexão e tente de novo.",
  refused: "A IA não pôde responder sobre esta página.",
  failed: "A IA não conseguiu responder agora. Tente de novo."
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
      const answer = await askAboutPage(kind, settings.apiKey, page)
      await setStorage<AIResult>(STORAGE_KEYS.AI_LAST_RESULT, {
        kind,
        pageTitle: page.title,
        pageUrl: page.url,
        items: answer.items,
        truncated: answer.truncated,
        createdAt: Date.now()
      })
    } catch (e) {
      if (!(e instanceof PageUnreadable) && !(e instanceof AIError)) console.error(e)
      setError(
        e instanceof PageUnreadable
          ? "Esta página não pode ser lida por extensões. Abra um site e tente de novo."
          : e instanceof AIError
            ? AI_ERRORS[e.code]
            : AI_ERRORS.failed
      )
    } finally {
      setLoading(null)
    }
  }, [])

  return { result, loading, error, run }
}
