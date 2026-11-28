/** Billing as the server needs it, whoever provides it: Stripe, or a fake for development and tests. */

export interface SubscriptionState {
  id: string
  customerId: string
  status: string
  priceId: string | null
  currentPeriodEnd: Date | null
  cancelAtPeriodEnd: boolean
  /** Written at checkout: which user and which deployment it belongs to. */
  metadata: Record<string, string>
}

/** What a webhook event means here: a subscription to read again, or nothing. */
export type BillingEvent =
  { kind: "subscription"; subscriptionId: string } | { kind: "ignored" }

export class InvalidSignature extends Error {}

export interface CheckoutInput {
  customerId: string
  userId: string
  env: string
  /** May contain {CHECKOUT_SESSION_ID}, replaced with the session's id. */
  successUrl: string
  cancelUrl: string
}

export interface BillingGateway {
  readonly kind: "stripe" | "fake"
  createCustomer(input: { email: string; userId: string; env: string }): Promise<string>
  /** A hosted payment page for the Pro plan; resolves to its URL. */
  createCheckout(input: CheckoutInput): Promise<string>
  /** A hosted page where the customer manages or cancels; resolves to its URL. */
  createPortal(input: { customerId: string; returnUrl: string }): Promise<string>
  /** The subscription a finished checkout created, if any. */
  checkoutSubscription(sessionId: string): Promise<string | null>
  /** Null if it doesn't exist. */
  retrieveSubscription(id: string): Promise<SubscriptionState | null>
  /** Ends a subscription now (no refund); one already ended or gone is fine. */
  cancelSubscription(id: string): Promise<void>
  /** Checks a webhook's signature (throws InvalidSignature) and says what it's about. */
  readEvent(rawBody: Buffer, signature: string | undefined): BillingEvent
}

/** Pro while the subscription is paid up, in trial, or while Stripe retries a failed payment. */
export const PRO_STATUSES = new Set(["active", "trialing", "past_due"])

/** The events that can change a subscription, in Stripe's shape (the fake sends the same shape). */
export function billingEventOf(event: {
  type: string
  livemode?: boolean
  data: { object: { id?: string; subscription?: unknown } }
}): BillingEvent {
  if (event.livemode) return { kind: "ignored" }
  const object = event.data.object
  if (event.type === "checkout.session.completed") {
    return typeof object.subscription === "string"
      ? { kind: "subscription", subscriptionId: object.subscription }
      : { kind: "ignored" }
  }
  if (event.type.startsWith("customer.subscription.") && typeof object.id === "string") {
    return { kind: "subscription", subscriptionId: object.id }
  }
  return { kind: "ignored" }
}
