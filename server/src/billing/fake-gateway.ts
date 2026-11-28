import { randomUUID } from "node:crypto"
import type { Clock } from "../clock.ts"
import {
  billingEventOf,
  InvalidSignature,
  type BillingEvent,
  type BillingGateway,
  type CheckoutInput,
  type SubscriptionState
} from "./gateway.ts"

const DAY = 24 * 3600_000

/**
 * Stands in for Stripe when no key is set (development, tests, end-to-end runs). Its checkout and
 * portal are pages of this server, with a button that subscribes or cancels; nothing is charged. Its
 * webhooks are Stripe-shaped JSON signed with the word "fake".
 */
export class FakeBilling implements BillingGateway {
  readonly kind = "fake" as const
  private readonly checkouts = new Map<
    string,
    CheckoutInput & { subscriptionId?: string }
  >()
  readonly subscriptions = new Map<string, SubscriptionState>()

  constructor(
    private readonly publicUrl: string,
    private readonly clock: Clock
  ) {}

  async createCustomer(): Promise<string> {
    return this.id("cus")
  }

  async createCheckout(input: CheckoutInput): Promise<string> {
    const id = this.id("cs")
    this.checkouts.set(id, input)
    return `${this.publicUrl}/billing/fake/checkout/${id}`
  }

  async createPortal(input: { customerId: string; returnUrl: string }): Promise<string> {
    const returnTo = encodeURIComponent(input.returnUrl)
    return `${this.publicUrl}/billing/fake/portal/${input.customerId}?return=${returnTo}`
  }

  async checkoutSubscription(sessionId: string): Promise<string | null> {
    return this.checkouts.get(sessionId)?.subscriptionId ?? null
  }

  async retrieveSubscription(id: string): Promise<SubscriptionState | null> {
    return this.subscriptions.get(id) ?? null
  }

  /** Set to make the next cancellation fail, as Stripe being unreachable would. */
  failNextCancel = false

  async cancelSubscription(id: string): Promise<void> {
    if (this.failNextCancel) {
      this.failNextCancel = false
      throw new Error("Stripe unreachable")
    }
    const subscription = this.subscriptions.get(id)
    if (subscription) this.subscriptions.set(id, { ...subscription, status: "canceled" })
  }

  readEvent(rawBody: Buffer, signature: string | undefined): BillingEvent {
    if (signature !== "fake") throw new InvalidSignature("not signed")
    return billingEventOf(JSON.parse(rawBody.toString("utf8")))
  }

  /** Pays a checkout (its page's button); resolves to where the customer goes next. */
  completeCheckout(sessionId: string): string | null {
    const checkout = this.checkouts.get(sessionId)
    if (!checkout) return null
    if (!checkout.subscriptionId) {
      const id = this.id("sub")
      this.subscriptions.set(id, {
        id,
        customerId: checkout.customerId,
        status: "active",
        priceId: "price_fake_pro",
        currentPeriodEnd: new Date(this.clock.now().getTime() + 30 * DAY),
        cancelAtPeriodEnd: false,
        metadata: { userId: checkout.userId, env: checkout.env }
      })
      checkout.subscriptionId = id
    }
    return checkout.successUrl.replace("{CHECKOUT_SESSION_ID}", sessionId)
  }

  /** Changes a subscription as Stripe would (a cancellation, a failed payment…). */
  update(id: string, change: Partial<SubscriptionState>): SubscriptionState {
    const current = this.subscriptions.get(id)
    if (!current) throw new Error(`no fake subscription ${id}`)
    const next = { ...current, ...change }
    this.subscriptions.set(id, next)
    return next
  }

  /** The customer's subscriptions (its portal lists and cancels them). */
  subscriptionsOf(customerId: string): SubscriptionState[] {
    return [...this.subscriptions.values()].filter((s) => s.customerId === customerId)
  }

  /** Unique across restarts too: the database outlives this process's memory. */
  private id(prefix: string): string {
    return `${prefix}_fake_${randomUUID().replaceAll("-", "")}`
  }
}
