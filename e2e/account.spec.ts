import { expect, test } from "./fixtures"
import { account, emailedCode, newEmail, signInExtension } from "./server"

test("signs in from the options page with an emailed code, and out again", async ({
  extension
}) => {
  const email = newEmail("entrada")
  const options = await extension.open("options.html")
  await options.getByLabel("E-mail").fill(email)
  await options.getByRole("button", { name: "Enviar código" }).click()
  await expect(options.getByText(`Enviamos um código para ${email}`)).toBeVisible()

  // A wrong code first.
  const code = await emailedCode(email)
  await options.getByLabel("Código").fill(code === "000000" ? "111111" : "000000")
  await options.getByRole("button", { name: "Entrar" }).click()
  await expect(options.getByRole("alert")).toHaveText(/Código errado/)

  await options.getByLabel("Código").fill(code)
  await options.getByRole("button", { name: "Entrar" }).click()
  await expect(options.getByText(email)).toBeVisible()
  await expect(options.getByText("Gratuito")).toBeVisible()
  expect(await extension.read("focustab:session")).toMatch(/^[\w-]{43}$/)

  await options.getByRole("button", { name: "Sair" }).click()
  await expect(options.getByLabel("E-mail")).toBeVisible()
  expect(await extension.read("focustab:session")).toBeUndefined()
})

test("subscribes through checkout, and cancels in the portal", async ({ extension }) => {
  await signInExtension(extension)
  const options = await extension.open("options.html")
  await expect(options.getByText("Gratuito")).toBeVisible()

  // Checkout opens in a new tab (the server's simulated one, as no Stripe key is set).
  const checkoutTab = extension.context.waitForEvent("page")
  await options.getByRole("button", { name: "Assinar o Pro" }).click()
  const checkout = await checkoutTab
  await expect(
    checkout.getByRole("heading", { name: "Assinar o Pro (simulado)" })
  ).toBeVisible()
  await checkout.getByRole("button", { name: "Assinar" }).click()
  await expect(checkout.getByRole("heading", { name: "Pro ativado" })).toBeVisible()

  // Back on the options page, which reads the account again when it regains focus.
  await options.bringToFront()
  await options.evaluate(() => window.dispatchEvent(new Event("focus")))
  await expect(options.getByText("Pro", { exact: true })).toBeVisible()
  await expect(options.getByText(/^Renova em \d{2}\/\d{2}\/\d{4}\.$/)).toBeVisible()
  await expect(options.getByText("IA hoje: 0 de 50 respostas.")).toBeVisible()

  const portalTab = extension.context.waitForEvent("page")
  await options.getByRole("button", { name: "Gerenciar assinatura" }).click()
  const portal = await portalTab
  await portal.getByRole("button", { name: "Cancelar assinatura" }).click()
  await expect(portal.getByRole("heading", { name: "Pronto" })).toBeVisible()

  await options.bringToFront()
  await options.evaluate(() => window.dispatchEvent(new Event("focus")))
  await expect(options.getByText("Gratuito")).toBeVisible()
  await expect(
    options.getByRole("button", { name: "Assinar o Pro de novo" })
  ).toBeVisible()
})

test("deletes the account, cancelling the subscription", async ({ extension }) => {
  const { token } = await signInExtension(extension, { pro: true })
  const options = await extension.open("options.html")
  await expect(options.getByText("Pro", { exact: true })).toBeVisible()

  await options.getByRole("button", { name: "Excluir conta" }).click()
  await options.getByRole("button", { name: "Manter" }).click() // changed their mind
  await options.getByRole("button", { name: "Excluir conta" }).click()
  await options.getByRole("button", { name: "Excluir minha conta" }).click()
  await expect(options.getByLabel("E-mail")).toBeVisible()
  expect(await extension.read("focustab:session")).toBeUndefined()
  await expect(account(token)).rejects.toThrow(/401/)
})

test("links to the privacy policy", async ({ extension }) => {
  const options = await extension.open("options.html")
  const policy = extension.context.waitForEvent("page")
  await options.getByRole("link", { name: "Política de privacidade" }).click()
  await expect(
    (await policy).getByRole("heading", {
      name: "Política de privacidade do FocusTab AI"
    })
  ).toBeVisible()
})
