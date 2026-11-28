import type { FastifyInstance } from "fastify"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import type { Deps } from "../src/app.ts"
import type { FakeBilling } from "../src/billing/fake-gateway.ts"
import { db, resetDb, signedIn, testApp } from "./support.ts"

let app: FastifyInstance & { deps: Deps }
let billing: FakeBilling

beforeEach(async () => {
  await resetDb()
  app = await testApp()
  billing = app.deps.billing as FakeBilling
})
afterEach(() => app.close())

const account = async (headers: object) =>
  (
    await app.inject({ url: "/api/account", headers: headers as Record<string, string> })
  ).json()

/** Starts a checkout and pays it, as the customer would; returns the subscription's id. */
async function subscribe(headers: object): Promise<string> {
  const started = await app.inject({
    method: "POST",
    url: "/api/billing/checkout",
    headers: headers as Record<string, string>
  })
  expect(started.statusCode, started.body).toBe(200)
  const checkoutUrl = new URL(started.json().url)
  // The fake checkout page's button…
  const paid = await app.inject({ method: "POST", url: checkoutUrl.pathname })
  expect(paid.statusCode).toBe(303)
  // …lands on the success page, which reads the subscription at once.
  const landing = new URL(paid.headers.location as string)
  const done = await app.inject({ url: `${landing.pathname}${landing.search}` })
  expect(done.body).toContain("Pro ativado")
  return [...billing.subscriptions.keys()].at(-1)!
}

/** A webhook as Stripe sends it (the fake signs with "fake"). */
const webhook = (event: object, signature = "fake") =>
  app.inject({
    method: "POST",
    url: "/api/billing/webhook",
    headers: { "content-type": "application/json", "stripe-signature": signature },
    payload: JSON.stringify(event)
  })

describe("subscribing to Pro", () => {
  it("turns the account Pro once checkout is paid, without waiting for the webhook", async () => {
    const { headers, userId } = await signedIn()
    expect((await account(headers)).plan).toBe("free")

    await subscribe(headers)
    expect(await account(headers)).toEqual({
      email: "ana@example.com",
      plan: "pro",
      subscription: {
        status: "active",
        renewsAt: "2026-12-28T12:00:00.000Z",
        cancelAtPeriodEnd: false
      },
      ai: { usedToday: 0, dailyLimit: 50 }
    })
    const user = await db.user.findUniqueOrThrow({ where: { id: userId } })
    expect(user.stripeCustomerId).toMatch(/^cus_/)
  })

  it("doesn't sell Pro twice", async () => {
    const { headers } = await signedIn()
    await subscribe(headers)
    const again = await app.inject({
      method: "POST",
      url: "/api/billing/checkout",
      headers
    })
    expect(again.statusCode).toBe(409)
    expect(again.json().error.code).toBe("already_pro")
  })

  it("keeps one Stripe customer per account, even with two checkouts at once", async () => {
    const { headers, userId } = await signedIn()
    const both = await Promise.all(
      [1, 2].map(() =>
        app.inject({ method: "POST", url: "/api/billing/checkout", headers })
      )
    )
    expect(both.map((r) => r.statusCode)).toEqual([200, 200])
    const user = await db.user.findUniqueOrThrow({ where: { id: userId } })
    expect(user.stripeCustomerId).toMatch(/^cus_/)
  })

  it("needs a signed-in user", async () => {
    const response = await app.inject({ method: "POST", url: "/api/billing/checkout" })
    expect(response.statusCode).toBe(401)
  })

  it("says so when the checkout can't be confirmed yet", async () => {
    const done = await app.inject({ url: "/billing/done?session_id=cs_unknown" })
    expect(done.statusCode).toBe(200)
    expect(done.body).toContain("assim que o Stripe confirmar")
  })
})

describe("webhooks", () => {
  it("follow the subscription as Stripe changes it", async () => {
    const { headers } = await signedIn()
    const id = await subscribe(headers)

    // A failed renewal: Stripe retries, the account stays Pro meanwhile.
    billing.update(id, { status: "past_due" })
    expect(
      (await webhook({ type: "customer.subscription.updated", data: { object: { id } } }))
        .statusCode
    ).toBe(200)
    expect((await account(headers)).plan).toBe("pro")

    // Cancelled at period end: still Pro until then.
    billing.update(id, { status: "active", cancelAtPeriodEnd: true })
    await webhook({ type: "customer.subscription.updated", data: { object: { id } } })
    expect(await account(headers)).toMatchObject({
      plan: "pro",
      subscription: { cancelAtPeriodEnd: true }
    })

    billing.update(id, { status: "canceled" })
    await webhook({ type: "customer.subscription.deleted", data: { object: { id } } })
    expect(await account(headers)).toMatchObject({
      plan: "free",
      subscription: { status: "canceled" }
    })
  })

  it("read the subscription from Stripe, whatever the event says", async () => {
    const { headers } = await signedIn()
    const id = await subscribe(headers)
    // An old event arriving late, claiming a status the subscription no longer has.
    await webhook({
      type: "customer.subscription.updated",
      data: { object: { id, status: "canceled" } }
    })
    expect((await account(headers)).plan).toBe("pro")
  })

  it("refuse a bad signature", async () => {
    const response = await webhook(
      { type: "customer.subscription.updated", data: { object: { id: "x" } } },
      "forged"
    )
    expect(response.statusCode).toBe(400)
    expect(response.json().error.code).toBe("invalid_signature")
  })

  it("ignore other events, unknown subscriptions and other deployments' subscriptions", async () => {
    const { headers } = await signedIn()
    const id = await subscribe(headers)
    expect(
      (await webhook({ type: "invoice.paid", data: { object: { id: "in_1" } } }))
        .statusCode
    ).toBe(200)
    expect(
      (
        await webhook({
          type: "customer.subscription.updated",
          data: { object: { id: "sub_nope" } }
        })
      ).statusCode
    ).toBe(200)

    billing.update(id, {
      status: "canceled",
      metadata: { userId: "x", env: "other-deployment" }
    })
    await webhook({ type: "customer.subscription.updated", data: { object: { id } } })
    expect((await account(headers)).plan).toBe("pro")
  })
})

describe("managing the subscription", () => {
  it("opens the portal for a subscriber, where cancelling ends Pro", async () => {
    const { headers } = await signedIn()
    await subscribe(headers)
    const portal = await app.inject({
      method: "POST",
      url: "/api/billing/portal",
      headers
    })
    const url = new URL(portal.json().url)
    const cancelled = await app.inject({
      method: "POST",
      url: `${url.pathname}${url.search}`
    })
    expect(cancelled.statusCode).toBe(303)
    expect((await account(headers)).plan).toBe("free")
  })

  it("has no portal for someone who never subscribed", async () => {
    const { headers } = await signedIn()
    const portal = await app.inject({
      method: "POST",
      url: "/api/billing/portal",
      headers
    })
    expect(portal.statusCode).toBe(409)
    expect(portal.json().error.code).toBe("no_subscription")
  })
})
