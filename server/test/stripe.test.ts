import Stripe from "stripe"
import { describe, expect, it } from "vitest"
import { InvalidSignature } from "../src/billing/gateway.ts"
import { StripeGateway } from "../src/billing/stripe-gateway.ts"

const SECRET = "whsec_test_secret"

function signed(event: object, secret = SECRET) {
  const payload = JSON.stringify(event)
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret })
  return { body: Buffer.from(payload), signature }
}

describe("Stripe webhooks", () => {
  const gateway = new StripeGateway("sk_test_unused", "price_unused", SECRET)
  const subscriptionEvent = {
    id: "evt_1",
    object: "event",
    type: "customer.subscription.updated",
    livemode: false,
    data: { object: { id: "sub_123", object: "subscription" } }
  }

  it("reads a signed event", () => {
    const { body, signature } = signed(subscriptionEvent)
    expect(gateway.readEvent(body, signature)).toEqual({
      kind: "subscription",
      subscriptionId: "sub_123"
    })
  })

  it("takes the subscription of a completed checkout", () => {
    const { body, signature } = signed({
      ...subscriptionEvent,
      type: "checkout.session.completed",
      data: {
        object: { id: "cs_1", object: "checkout.session", subscription: "sub_456" }
      }
    })
    expect(gateway.readEvent(body, signature)).toEqual({
      kind: "subscription",
      subscriptionId: "sub_456"
    })
  })

  it("refuses a wrong or missing signature, or a changed body", () => {
    const { body, signature } = signed(subscriptionEvent, "whsec_someone_else")
    expect(() => gateway.readEvent(body, signature)).toThrow(InvalidSignature)
    expect(() => gateway.readEvent(body, undefined)).toThrow(InvalidSignature)
    const good = signed(subscriptionEvent)
    const changed = Buffer.from(good.body.toString().replace("sub_123", "sub_999"))
    expect(() => gateway.readEvent(changed, good.signature)).toThrow(InvalidSignature)
  })

  it("ignores live-mode events and the rest", () => {
    const live = signed({ ...subscriptionEvent, livemode: true })
    expect(gateway.readEvent(live.body, live.signature)).toEqual({ kind: "ignored" })
    const other = signed({
      ...subscriptionEvent,
      type: "invoice.paid",
      data: { object: { id: "in_1" } }
    })
    expect(gateway.readEvent(other.body, other.signature)).toEqual({ kind: "ignored" })
  })
})

// Against Stripe's test mode, with a sandbox's key and a recurring price: skipped without them.
const key = process.env["STRIPE_SECRET_KEY"]
const price = process.env["STRIPE_PRICE_ID"]
describe.skipIf(!key || !price)("Stripe contract", () => {
  const gateway = new StripeGateway(
    key || "sk_test_placeholder",
    price || "price_placeholder",
    undefined
  )

  it("creates a customer and a checkout, and reads a subscription back", async () => {
    const env = "contract-test"
    const userId = crypto.randomUUID()
    const customerId = await gateway.createCustomer({
      email: "contract@example.com",
      userId,
      env
    })
    expect(customerId).toMatch(/^cus_/)

    const url = await gateway.createCheckout({
      customerId,
      userId,
      env,
      successUrl: "https://example.com/done?session_id={CHECKOUT_SESSION_ID}",
      cancelUrl: "https://example.com/canceled"
    })
    expect(url).toMatch(/^https:\/\/checkout\.stripe\.com\//)

    // A subscription paid with a test card, made directly (a checkout needs a browser).
    const stripe = new Stripe(key!)
    const method = await stripe.paymentMethods.attach("pm_card_visa", {
      customer: customerId
    })
    const created = await stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: price! }],
      default_payment_method: method.id,
      metadata: { userId, env }
    })
    const state = await gateway.retrieveSubscription(created.id)
    expect(state).toMatchObject({
      id: created.id,
      customerId,
      status: "active",
      priceId: price,
      cancelAtPeriodEnd: false,
      metadata: { userId, env }
    })
    expect(state!.currentPeriodEnd!.getTime()).toBeGreaterThan(Date.now())
    await gateway.cancelSubscription(created.id)
    expect((await gateway.retrieveSubscription(created.id))?.status).toBe("canceled")
    await gateway.cancelSubscription(created.id) // again: already cancelled is fine
    await gateway.cancelSubscription("sub_does_not_exist")
    expect(await gateway.retrieveSubscription("sub_does_not_exist")).toBeNull()
  }, 30_000)
})
