import Stripe from "stripe"
import {
  billingEventOf,
  InvalidSignature,
  type BillingEvent,
  type BillingGateway,
  type CheckoutInput,
  type SubscriptionState
} from "./gateway.ts"

/** The API version this code reads, fixed; the Dashboard's webhook endpoint must use the same one. */
export const STRIPE_API_VERSION = "2026-10-28.endive" as const

/** Stripe, in test mode (the environment refuses live keys), through the official SDK. */
export class StripeGateway implements BillingGateway {
  readonly kind = "stripe" as const
  private readonly stripe: Stripe

  constructor(
    secretKey: string,
    private readonly priceId: string,
    private readonly webhookSecret: string | undefined
  ) {
    this.stripe = new Stripe(secretKey, {
      apiVersion: STRIPE_API_VERSION,
      maxNetworkRetries: 2,
      timeout: 15_000,
      appInfo: {
        name: "FocusTab AI",
        url: "https://github.com/matteoludovino/focustab-ai"
      }
    })
  }

  async createCustomer(input: {
    email: string
    userId: string
    env: string
  }): Promise<string> {
    const customer = await this.stripe.customers.create(
      { email: input.email, metadata: { userId: input.userId, env: input.env } },
      { idempotencyKey: `customer:${input.env}:${input.userId}` }
    )
    return customer.id
  }

  async createCheckout(input: CheckoutInput): Promise<string> {
    const session = await this.stripe.checkout.sessions.create({
      mode: "subscription",
      customer: input.customerId,
      client_reference_id: input.userId,
      line_items: [{ price: this.priceId, quantity: 1 }],
      subscription_data: { metadata: { userId: input.userId, env: input.env } },
      metadata: { userId: input.userId, env: input.env },
      locale: "pt-BR",
      success_url: input.successUrl,
      cancel_url: input.cancelUrl
    })
    if (!session.url) throw new Error(`checkout session ${session.id} has no URL`)
    return session.url
  }

  async createPortal(input: { customerId: string; returnUrl: string }): Promise<string> {
    const session = await this.stripe.billingPortal.sessions.create({
      customer: input.customerId,
      return_url: input.returnUrl,
      locale: "pt-BR"
    })
    return session.url
  }

  async checkoutSubscription(sessionId: string): Promise<string | null> {
    const session = await this.stripe.checkout.sessions.retrieve(sessionId)
    const subscription = session.subscription
    return typeof subscription === "string" ? subscription : (subscription?.id ?? null)
  }

  async retrieveSubscription(id: string): Promise<SubscriptionState | null> {
    let subscription: Stripe.Subscription
    try {
      subscription = await this.stripe.subscriptions.retrieve(id)
    } catch (error) {
      if (
        error instanceof Stripe.errors.StripeInvalidRequestError &&
        error.code === "resource_missing"
      ) {
        return null
      }
      throw error
    }
    const item = subscription.items.data[0]
    return {
      id: subscription.id,
      customerId:
        typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id,
      status: subscription.status,
      priceId: item?.price.id ?? null,
      // Since API 2025-03-31 the billing period is per item.
      currentPeriodEnd: item ? new Date(item.current_period_end * 1000) : null,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      metadata: subscription.metadata
    }
  }

  async cancelSubscription(id: string): Promise<void> {
    try {
      await this.stripe.subscriptions.cancel(id)
    } catch (error) {
      // Already cancelled, or gone: either way it no longer bills.
      if (
        error instanceof Stripe.errors.StripeInvalidRequestError &&
        (error.code === "resource_missing" || /canceled/.test(error.message))
      ) {
        return
      }
      throw error
    }
  }

  readEvent(rawBody: Buffer, signature: string | undefined): BillingEvent {
    if (!this.webhookSecret || !signature) throw new InvalidSignature("no signature")
    let event: Stripe.Event
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret)
    } catch (error) {
      throw new InvalidSignature(error instanceof Error ? error.message : String(error))
    }
    return billingEventOf(event as unknown as Parameters<typeof billingEventOf>[0])
  }
}
