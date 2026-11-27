import { expect, test } from "./fixtures"

test("tasks added at the same moment from two views are all kept", async ({
  extension
}) => {
  const views = await Promise.all([
    extension.open("newtab.html"),
    extension.open("popup.html")
  ])
  await views[0].getByRole("button", { name: /Tarefas$/ }).click()
  const [tabInput, popupInput] = [
    views[0].getByPlaceholder("Adicionar tarefa..."),
    views[1].getByPlaceholder("Adicionar tarefa rápida...")
  ]
  const inputs = [tabInput, popupInput]

  for (let round = 0; round < 5; round++) {
    await tabInput.fill(`Nova aba ${round}`)
    await popupInput.fill(`Popup ${round}`)
    // Both press Enter together, as two open views can.
    await Promise.all(
      inputs.map((input) =>
        input.evaluate((element) =>
          element.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
          )
        )
      )
    )
    await expect(tabInput).toHaveValue("")
    await expect(popupInput).toHaveValue("")
  }
  await expect
    .poll(async () => ((await extension.read<unknown[]>("focustab:tasks")) ?? []).length)
    .toBe(10)
})
