import { checklistItems } from "~lib/checklist"
import type { AIResult } from "~lib/types"

/**
 * A stored result as the current shape. Results saved before answers were structured kept the
 * model's text (`text`, one item per line); they are read into items.
 */
export function readAIResult(stored: unknown): AIResult | null {
  if (!stored || typeof stored !== "object") return null
  const result = stored as Partial<AIResult> & { text?: unknown }
  if (result.kind !== "summary" && result.kind !== "checklist") return null
  const items = Array.isArray(result.items)
    ? result.items.filter((item): item is string => typeof item === "string")
    : typeof result.text === "string"
      ? checklistItems(result.text)
      : []
  return {
    kind: result.kind,
    pageTitle: String(result.pageTitle ?? ""),
    pageUrl: String(result.pageUrl ?? ""),
    items,
    truncated: result.truncated === true,
    createdAt: Number(result.createdAt ?? 0)
  }
}
