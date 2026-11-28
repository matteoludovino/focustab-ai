import { useEffect, useState } from "react"
import { readAIResult } from "~lib/ai-result"
import { STORAGE_KEYS } from "~lib/constants"
import { getStorage, watchStorage } from "~lib/storage"
import type { AIResult } from "~lib/types"

/**
 * The latest summary or checklist, kept so the new tab can show it after the popup closes. Separate
 * from usePageAI so the new tab doesn't bundle the API client.
 */
export function useLastAIResult() {
  const [result, setResult] = useState<AIResult | null>(null)
  useEffect(() => {
    getStorage<unknown>(STORAGE_KEYS.AI_LAST_RESULT, null).then((stored) =>
      setResult(readAIResult(stored))
    )
    return watchStorage<unknown>(STORAGE_KEYS.AI_LAST_RESULT, (stored) =>
      setResult(readAIResult(stored))
    )
  }, [])
  return result
}
