import { expect, launch, test, visit } from "./fixtures"
import { signInExtension } from "./server"

test.describe("focus mode", () => {
  test("blocks the listed sites and their subdomains, and only those", async ({
    extension
  }) => {
    const tab = await extension.open("newtab.html")
    await tab.getByRole("button", { name: /Foco$/ }).click()
    const toggle = tab.getByRole("switch", { name: "Modo Foco" })
    await expect(toggle).toHaveAttribute("aria-checked", "false")
    expect(await visit(extension.context, "https://instagram.com/")).toBe("loaded")

    await toggle.click()
    await expect(toggle).toHaveAttribute("aria-checked", "true")
    await expect
      .poll(() => visit(extension.context, "https://instagram.com/"))
      .toBe("blocked")
    expect(await visit(extension.context, "https://www.instagram.com/explore")).toBe(
      "blocked"
    )
    expect(await visit(extension.context, "https://example.com/")).toBe("loaded")
    expect(await visit(extension.context, "https://notinstagram.com/")).toBe("loaded")

    await toggle.click()
    await expect
      .poll(() => visit(extension.context, "https://instagram.com/"))
      .toBe("loaded")
  })

  test("takes a pasted URL as its domain and refuses what isn't a domain", async ({
    extension
  }) => {
    const tab = await extension.open("newtab.html")
    await tab.getByRole("button", { name: /Foco$/ }).click()
    await tab.getByRole("switch", { name: "Modo Foco" }).click()
    const input = tab.getByPlaceholder("exemplo.com")
    // The free plan blocks up to 6 sites, and the default list has 6: make room first.
    await tab.getByRole("button", { name: "Remover tiktok.com" }).click()

    await input.fill("https://www.Reddit.com/r/programming?sort=new")
    await input.press("Enter")
    await expect(
      tab.getByRole("listitem").filter({ hasText: /^reddit\.com/ })
    ).toBeVisible()
    await expect(input).toHaveValue("")
    await expect
      .poll(() => visit(extension.context, "https://old.reddit.com/"))
      .toBe("blocked")

    await input.fill("isso não é um site")
    await input.press("Enter")
    await expect(tab.getByText("Digite um domínio")).toBeVisible()
    await expect(tab.getByRole("listitem")).toHaveCount(6)

    await tab.getByRole("button", { name: "Remover reddit.com" }).click()
    await expect
      .poll(() => visit(extension.context, "https://old.reddit.com/"))
      .toBe("loaded")
  })

  test("blocks up to 6 sites on the free plan, and more on Pro", async ({
    extension
  }) => {
    const tab = await extension.open("newtab.html")
    await tab.getByRole("button", { name: /Foco$/ }).click()
    const input = tab.getByPlaceholder("exemplo.com")
    await input.fill("reddit.com")
    await input.press("Enter")
    await expect(tab.getByText("No plano gratuito, até 6 sites")).toBeVisible()
    await expect(tab.getByRole("listitem")).toHaveCount(6)
    await expect(input).toHaveValue("reddit.com")

    await signInExtension(extension, { pro: true })
    await input.press("Enter")
    await expect(tab.getByRole("listitem")).toHaveCount(7)
    await expect(tab.getByText("No plano gratuito, até 6 sites")).toBeHidden()
  })

  test("keeps blocking after the browser restarts", async ({ profile }) => {
    const first = await launch(profile)
    await first.store({
      "focustab:focus-mode": { enabled: true, blocklist: ["instagram.com"] }
    })
    await expect
      .poll(() => visit(first.context, "https://instagram.com/"))
      .toBe("blocked")
    await first.context.close()

    const again = await launch(profile)
    try {
      expect(await visit(again.context, "https://instagram.com/")).toBe("blocked")
    } finally {
      await again.context.close()
    }
  })
})
