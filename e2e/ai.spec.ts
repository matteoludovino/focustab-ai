import type { Route } from "@playwright/test"
import { expect, launch, newProfile, SITE, test, type Extension } from "./fixtures"
import { GRANTED_BUILD } from "./paths"

const PRO = {
  "focustab:plan": "pro",
  "focustab:ai-settings": { apiKey: "sk-ant-test", enabled: true }
}

/** Answers for the Anthropic API, recording what was asked. */
async function stubClaude(extension: Extension) {
  const prompts: string[] = []
  await extension.context.route("https://api.anthropic.com/**", (route: Route) => {
    const prompt = route.request().postDataJSON().messages[0].content as string
    prompts.push(prompt)
    const text = prompt.startsWith("Resuma")
      ? "- Desligue as notificações\n- Faça pausas"
      : "- Desligar notificações\n2. Agendar pausas\n• Revisar o dia"
    return route.fulfill({ json: { content: [{ type: "text", text }] } })
  })
  return prompts
}

test("on the free plan, the popup points to Pro", async ({ extension }) => {
  await extension.store({ "focustab:plan": "free" })
  const popup = await extension.open("popup.html")
  await expect(popup.getByRole("button", { name: "recurso Pro" })).toBeVisible()
  await expect(popup.getByRole("button", { name: "Resumir" })).toHaveCount(0)
})

test("a page extensions can't read gets a clear message, and nothing is sent", async ({
  extension
}) => {
  const prompts = await stubClaude(extension)
  await extension.store(PRO)
  const popup = await extension.open("popup.html") // active tab: the extension's own page
  await popup.getByRole("button", { name: "Resumir" }).click()
  await expect(popup.getByRole("alert")).toHaveText(/não pode ser lida por extensões/)
  expect(prompts).toEqual([])
})

test.describe("with access to the page, as clicking the toolbar icon gives", () => {
  let extension: Extension
  test.beforeEach(async () => {
    extension = await launch(newProfile(), GRANTED_BUILD)
  })
  test.afterEach(() => extension.context.close())

  test("summarizes the page the user is on and turns it into tasks", async () => {
    const prompts = await stubClaude(extension)
    await extension.store(PRO)
    const popup = await extension.open("popup.html")
    const site = await extension.context.newPage() // the active tab, as under an open popup
    await site.goto(SITE)

    await popup.getByRole("button", { name: "Resumir" }).click()
    await expect(popup.getByText("Faça pausas")).toBeVisible()
    expect(prompts[0]).toContain("Desligue as notificações.")

    await popup.getByRole("button", { name: "Checklist" }).click()
    await expect(popup.getByRole("listitem")).toHaveText([
      /^Desligar notificações/,
      /^Agendar pausas/,
      /^Revisar o dia/
    ])
    await popup.getByRole("button", { name: "+ tarefa" }).first().click()
    await expect
      .poll(() => extension.read<{ title: string }[]>("focustab:tasks"))
      .toMatchObject([{ title: "Desligar notificações" }])

    const tab = await extension.open("newtab.html")
    await tab.getByRole("button", { name: /IA$/ }).click()
    await expect(tab.getByText("Checklist de Como manter o foco")).toBeVisible()
    await expect(tab.getByText("Agendar pausas")).toBeVisible()
  })
})
