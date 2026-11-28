import { useCallback, useState } from "react"
import { MAX_PAGE_CHARS, type PageAIAnswer, type PageAIRequest } from "~shared/api"
import { useLastAIResult } from "~hooks/useLastAIResult"
import { getAccount, getToken, refreshAccount, signOut } from "~lib/account"
import { api, ApiError } from "~lib/api"
import { STORAGE_KEYS } from "~lib/constants"
import { PageUnreadable, readActivePage } from "~lib/page"
import { setStorage } from "~lib/storage"
import type { AIResult } from "~lib/types"

/** What to tell the user for each failure the server reports. */
function messageFor(error: ApiError, dailyLimit: number): string {
  switch (error.code) {
    case "offline":
      return "Não consegui falar com o servidor do FocusTab. Confira sua conexão e tente de novo."
    case "unauthenticated":
      return "Sua sessão terminou. Entre de novo na tela de opções."
    case "pro_required":
      return "A IA de páginas é do plano Pro."
    case "ai_quota":
      return `Você já usou as ${dailyLimit} respostas de hoje. Amanhã tem mais.`
    case "rate_limited":
      return "Muitos pedidos seguidos. Espere um minuto e tente de novo."
    case "ai_refused":
      return "A IA não pôde responder sobre esta página."
    case "ai_unavailable":
      return "A IA está ocupada agora. Tente de novo em instantes."
    default:
      return "A IA não conseguiu responder agora. Tente de novo."
  }
}

/** Summarizes, or turns into a checklist, the page the user is on (through the server). */
export function usePageAI() {
  const result = useLastAIResult()
  const [loading, setLoading] = useState<AIResult["kind"] | null>(null)
  const [error, setError] = useState("")

  const run = useCallback(async (kind: AIResult["kind"]) => {
    setError("")
    const token = await getToken()
    if (!token) {
      setError("Entre na sua conta na tela de opções para usar a IA.")
      return
    }
    setLoading(kind)
    try {
      const page = await readActivePage()
      if (!page.text) {
        setError("Não encontrei texto nesta página.")
        return
      }
      const request: PageAIRequest = {
        task: kind,
        page: {
          title: page.title.slice(0, 500),
          url: page.url.slice(0, 2048),
          text: page.text.slice(0, MAX_PAGE_CHARS),
          cut: page.text.length > MAX_PAGE_CHARS
        }
      }
      const answer = await api<PageAIAnswer>("/api/ai/page", {
        method: "POST",
        body: request,
        token
      })
      await setStorage<AIResult>(STORAGE_KEYS.AI_LAST_RESULT, {
        kind,
        pageTitle: page.title,
        pageUrl: page.url,
        items: answer.items,
        truncated: answer.truncated,
        createdAt: Date.now()
      })
      void refreshAccount() // today's count
    } catch (e) {
      if (e instanceof PageUnreadable) {
        setError(
          "Esta página não pode ser lida por extensões. Abra um site e tente de novo."
        )
      } else if (e instanceof ApiError) {
        if (e.status === 401) await signOut()
        if (e.code === "pro_required") void refreshAccount()
        setError(messageFor(e, (await getAccount())?.ai.dailyLimit ?? 50))
      } else {
        console.error(e)
        setError(messageFor(new ApiError(0, "failed", String(e)), 50))
      }
    } finally {
      setLoading(null)
    }
  }, [])

  return { result, loading, error, run }
}
