import { expect, it } from "vitest"
import { checklistItems } from "~lib/checklist"

it("reads one item per line, without bullets, numbers or checkboxes", () => {
  expect(
    checklistItems(
      "- Ler o artigo\n\n2. Anotar ideias\n• Revisar\n* Enviar\n[ ] Arquivar\n3) Fim  \n"
    )
  ).toEqual(["Ler o artigo", "Anotar ideias", "Revisar", "Enviar", "Arquivar", "Fim"])
})
