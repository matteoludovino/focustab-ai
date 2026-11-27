/** A checklist answer as items: one per line, without bullets or numbering, blank lines dropped. */
export function checklistItems(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*•]|\[[ xX]?\]|\d+[.)])\s*/, "").trim())
    .filter(Boolean)
}
