import { expect, it } from "vitest"
import { readAIResult } from "~lib/ai-result"

const base = { pageTitle: "Página", pageUrl: "https://example.com/", createdAt: 1 }

it("reads a stored result", () => {
  const stored = { ...base, kind: "summary", items: ["Um", "Dois"], truncated: true }
  expect(readAIResult(stored)).toEqual(stored)
})

it("reads a result saved before answers were structured", () => {
  expect(
    readAIResult({ ...base, kind: "checklist", text: "- Ler\n2. Anotar\n" })
  ).toEqual({
    ...base,
    kind: "checklist",
    items: ["Ler", "Anotar"],
    truncated: false
  })
})

it("ignores anything else", () => {
  expect(readAIResult(null)).toBeNull()
  expect(readAIResult("texto")).toBeNull()
  expect(readAIResult({ ...base, kind: "poem", items: [] })).toBeNull()
})
