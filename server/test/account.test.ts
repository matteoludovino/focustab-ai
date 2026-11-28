import type { FastifyInstance } from "fastify"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { Deps } from "../src/app.ts"
import type { FakeBilling } from "../src/billing/fake-gateway.ts"
import { db, resetDb, signedIn, testApp } from "./support.ts"

let app: FastifyInstance & { deps: Deps }
let billing: FakeBilling

beforeEach(async () => {
  await resetDb()
  app = await testApp({}, { CONTACT_EMAIL: "privacidade@example.com" })
  billing = app.deps.billing as FakeBilling
})
afterEach(() => app.close())

/** A Pro user, subscribed through the (fake) checkout, with a use of page AI today. */
async function proUser() {
  const user = await signedIn()
  const { url } = (
    await app.inject({
      method: "POST",
      url: "/api/billing/checkout",
      headers: user.headers
    })
  ).json()
  const paid = await app.inject({ method: "POST", url: new URL(url).pathname })
  const landing = new URL(paid.headers.location as string)
  await app.inject({ url: `${landing.pathname}${landing.search}` })
  await app.inject({
    method: "POST",
    url: "/api/ai/page",
    headers: user.headers,
    payload: {
      task: "summary",
      page: { title: "A", url: "https://a.com", text: "Texto", cut: false }
    }
  })
  return user
}

describe("deleting the account", () => {
  it("cancels the subscription at Stripe, then deletes everything about the account", async () => {
    const { headers, userId } = await proUser()
    expect(await db.aiUsage.count({ where: { userId } })).toBe(1)
    const subscriptionId = (await db.subscription.findFirstOrThrow({ where: { userId } }))
      .id

    const deleted = await app.inject({ method: "DELETE", url: "/api/account", headers })
    expect(deleted.statusCode).toBe(204)
    expect(billing.subscriptions.get(subscriptionId)?.status).toBe("canceled")
    expect(await db.user.count()).toBe(0)
    expect(await db.session.count()).toBe(0)
    expect(await db.subscription.count()).toBe(0)
    expect(await db.aiUsage.count()).toBe(0)
    expect((await app.inject({ url: "/api/account", headers })).statusCode).toBe(401)
  })

  it("deletes nothing if the subscription can't be cancelled", async () => {
    const { headers } = await proUser()
    billing.failNextCancel = true
    const attempt = await app.inject({ method: "DELETE", url: "/api/account", headers })
    expect(attempt.statusCode).toBe(503)
    expect(attempt.json().error.code).toBe("billing_unavailable")
    expect(await db.user.count()).toBe(1)
    expect((await app.inject({ url: "/api/account", headers })).json().plan).toBe("pro")
  })

  it("forgets the sign-in codes sent to the address", async () => {
    await app.inject({
      method: "POST",
      url: "/api/auth/code",
      payload: { email: "ana@example.com" }
    })
    const { headers } = await signedIn("ana@example.com")
    await app.inject({ method: "DELETE", url: "/api/account", headers })
    expect(await db.loginCode.count()).toBe(0)
  })
})

describe("the privacy policy", () => {
  it("is a public page, with the contact address", async () => {
    const response = await app.inject({ url: "/privacy" })
    expect(response.statusCode).toBe(200)
    expect(response.headers["content-type"]).toMatch(/text\/html/)
    expect(response.body).toContain("Política de privacidade do FocusTab AI")
    expect(response.body).toContain('href="mailto:privacidade@example.com"')
    expect(response.body).toContain("Excluir conta")
  })
})
