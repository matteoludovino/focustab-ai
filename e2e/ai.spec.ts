import { expect, launch, newProfile, SITE, test, type Extension } from "./fixtures"
import { GRANTED_BUILD } from "./paths"
import { account, endSession, signInExtension } from "./server"

test("signed out, the popup asks to sign in", async ({ extension }) => {
  const popup = await extension.open("popup.html")
  await expect(popup.getByRole("button", { name: "entre na sua conta" })).toBeVisible()
  await expect(popup.getByRole("button", { name: "Resumir" })).toHaveCount(0)
})

test("on the free plan, the popup points to Pro", async ({ extension }) => {
  await signInExtension(extension)
  const popup = await extension.open("popup.html")
  await expect(popup.getByRole("button", { name: "recurso Pro" })).toBeVisible()
  await expect(popup.getByRole("button", { name: "Resumir" })).toHaveCount(0)
})

test("a page extensions can't read gets a clear message, and uses nothing", async ({
  extension
}) => {
  const { token } = await signInExtension(extension, { pro: true })
  const popup = await extension.open("popup.html") // active tab: the extension's own page
  await popup.getByRole("button", { name: "Resumir" }).click()
  await expect(popup.getByRole("alert")).toHaveText(/não pode ser lida por extensões/)
  expect((await account(token)).ai.usedToday).toBe(0)
})

test.describe("with access to the page, as clicking the toolbar icon gives", () => {
  let extension: Extension
  test.beforeEach(async () => {
    extension = await launch(newProfile(), GRANTED_BUILD)
  })
  test.afterEach(() => extension.context.close())

  /** The popup open over `url`, which is then the active tab. */
  async function popupOver(url: string) {
    const popup = await extension.open("popup.html")
    const site = await extension.context.newPage()
    await site.goto(url)
    return popup
  }

  test("summarizes the page through the server, and turns it into tasks", async () => {
    const { token } = await signInExtension(extension, { pro: true })
    const popup = await popupOver(SITE)

    // The server's stand-in AI answers with what it was given.
    await popup.getByRole("button", { name: "Resumir" }).click()
    await expect(popup.getByRole("listitem")).toHaveText([
      "Resumo simulado de “Como manter o foco”",
      /^A página tem \d+ caracteres$/
    ])

    await popup.getByRole("button", { name: "Checklist" }).click()
    await expect(popup.getByRole("listitem")).toHaveText([
      /^Ler a página com calma/,
      /^Anotar as ideias principais/,
      /^Revisar amanhã/
    ])
    await popup.getByRole("button", { name: "+ tarefa" }).first().click()
    await expect
      .poll(() => extension.read<{ title: string }[]>("focustab:tasks"))
      .toMatchObject([{ title: "Ler a página com calma" }])
    expect((await account(token)).ai.usedToday).toBe(2)

    const tab = await extension.open("newtab.html")
    await tab.getByRole("button", { name: /IA$/ }).click()
    await expect(tab.getByText("Checklist de Como manter o foco")).toBeVisible()
  })

  test("sends at most the start of a long page, and says so", async () => {
    await signInExtension(extension, { pro: true })
    const long = "Parágrafo de um artigo muito longo. ".repeat(4000) // ~144K characters
    await extension.context.route(`${SITE}longo`, (route) =>
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<title>Artigo longo</title><p>${long}</p>`
      })
    )
    const popup = await popupOver(`${SITE}longo`)
    await popup.getByRole("button", { name: "Resumir" }).click()
    await expect(popup.getByText("A página tem 100000 caracteres")).toBeVisible()
    await expect(
      popup.getByText("Página longa: a IA leu só o começo dela.")
    ).toBeVisible()
  })

  test("a session the server ended signs the extension out, with a clear message", async () => {
    const { token } = await signInExtension(extension, { pro: true })
    const popup = await popupOver(SITE)
    await expect(popup.getByRole("button", { name: "Resumir" })).toBeVisible()
    await endSession(token) // signed out elsewhere, or expired, while the popup is open
    await popup.getByRole("button", { name: "Resumir" }).click()
    await expect(popup.getByRole("alert")).toHaveText(/Sua sessão terminou/)
    await expect.poll(() => extension.read("focustab:session")).toBeUndefined()
  })
})
