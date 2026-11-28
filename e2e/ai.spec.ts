import type { Route } from "@playwright/test"
import { expect, launch, newProfile, SITE, test, type Extension } from "./fixtures"
import { GRANTED_BUILD } from "./paths"

const PRO = {
  "focustab:plan": "pro",
  "focustab:ai-settings": { apiKey: "sk-ant-test", enabled: true }
}

interface Sent {
  prompt: string
  headers: Record<string, string>
}

/** A Messages API answer with structured output, as the model gives it (thinking first). */
function answer(items: string[]) {
  return {
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-haiku-5-5",
    content: [
      { type: "thinking", thinking: "", signature: "sig" },
      { type: "text", text: JSON.stringify({ items }) }
    ],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 120, output_tokens: 30 }
  }
}

/** Stands in for the Anthropic API (or fails with `status`), recording what was sent. */
async function stubClaude(extension: Extension, status = 200) {
  const sent: Sent[] = []
  await extension.context.route("https://api.anthropic.com/**", (route: Route) => {
    const prompt = route.request().postDataJSON().messages[0].content as string
    sent.push({ prompt, headers: route.request().headers() })
    if (status !== 200) {
      return route.fulfill({
        status,
        json: {
          type: "error",
          error: { type: "authentication_error", message: "invalid key" }
        }
      })
    }
    const items = prompt.includes("Resuma a página")
      ? ["Desligue as notificações", "Faça pausas"]
      : ["Desligar notificações", "Agendar pausas", "Revisar o dia"]
    return route.fulfill({ json: answer(items) })
  })
  return sent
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
  const sent = await stubClaude(extension)
  await extension.store(PRO)
  const popup = await extension.open("popup.html") // active tab: the extension's own page
  await popup.getByRole("button", { name: "Resumir" }).click()
  await expect(popup.getByRole("alert")).toHaveText(/não pode ser lida por extensões/)
  expect(sent).toEqual([])
})

test.describe("with access to the page, as clicking the toolbar icon gives", () => {
  let extension: Extension
  test.beforeEach(async () => {
    extension = await launch(newProfile(), GRANTED_BUILD)
  })
  test.afterEach(() => extension.context.close())

  /** The popup open over `url`, which is then the active tab. */
  async function popupOver(url: string) {
    await extension.store(PRO)
    const popup = await extension.open("popup.html")
    const site = await extension.context.newPage()
    await site.goto(url)
    return popup
  }

  test("summarizes the page the user is on and turns it into tasks", async () => {
    const sent = await stubClaude(extension)
    const popup = await popupOver(SITE)

    await popup.getByRole("button", { name: "Resumir" }).click()
    await expect(popup.getByRole("listitem")).toHaveText([
      "Desligue as notificações",
      "Faça pausas"
    ])
    expect(sent[0]?.prompt).toContain("Desligue as notificações.")
    expect(sent[0]?.prompt).toContain(`Endereço: ${SITE}`)
    expect(sent[0]?.headers["anthropic-dangerous-direct-browser-access"]).toBe("true")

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

  test("a refused key gets a clear message", async () => {
    await stubClaude(extension, 401)
    const popup = await popupOver(SITE)
    await popup.getByRole("button", { name: "Resumir" }).click()
    await expect(popup.getByRole("alert")).toHaveText(/chave de API foi recusada/)
  })

  test("a long page is cut, and the answer says so", async () => {
    const sent = await stubClaude(extension)
    const long = "Parágrafo de um artigo muito longo. ".repeat(4000) // ~144K characters
    await extension.context.route(`${SITE}longo`, (route) =>
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<title>Artigo longo</title><p>${long}</p>`
      })
    )
    const popup = await popupOver(`${SITE}longo`)
    await popup.getByRole("button", { name: "Resumir" }).click()
    await expect(
      popup.getByText("Página longa: a IA leu só o começo dela.")
    ).toBeVisible()
    expect(sent[0]?.prompt.length).toBeLessThan(long.length)
  })
})
