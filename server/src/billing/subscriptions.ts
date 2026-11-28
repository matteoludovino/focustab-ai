import type { Clock } from "../clock.ts"
import type { Db } from "../db.ts"
import type { User } from "../generated/prisma/client.ts"
import { ApiError } from "../http/errors.ts"
import { PRO_STATUSES, type BillingGateway } from "./gateway.ts"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Pro subscriptions. What Stripe says wins: every webhook, and the page a finished checkout lands on,
 * only trigger `sync`, which reads the subscription back from Stripe. So events arriving late, twice
 * or out of order (or not at all, while a free-tier server sleeps) change nothing.
 */
export class Subscriptions {
  constructor(
    private readonly db: Db,
    private readonly clock: Clock,
    private readonly gateway: BillingGateway,
    private readonly env: string
  ) {}

  async isPro(userId: string): Promise<boolean> {
    const count = await this.db.subscription.count({
      where: { userId, status: { in: [...PRO_STATUSES] } }
    })
    return count > 0
  }

  /** The subscription that decides the plan: a paid-up one first, then the latest. */
  current(userId: string) {
    return this.db.subscription
      .findMany({ where: { userId }, orderBy: { updatedAt: "desc" } })
      .then(
        (all) =>
          all.find((subscription) => PRO_STATUSES.has(subscription.status)) ??
          all[0] ??
          null
      )
  }

  /** Reads one subscription from Stripe and stores it, if it's this deployment's. */
  async sync(subscriptionId: string): Promise<void> {
    const state = await this.gateway.retrieveSubscription(subscriptionId)
    if (!state || state.metadata["env"] !== this.env) return
    const userId = state.metadata["userId"]
    const user = await this.db.user.findFirst({
      where: {
        OR: [
          ...(userId && UUID.test(userId) ? [{ id: userId }] : []),
          { stripeCustomerId: state.customerId }
        ]
      }
    })
    if (!user) return
    const now = this.clock.now()
    const fields = {
      status: state.status,
      priceId: state.priceId,
      currentPeriodEnd: state.currentPeriodEnd,
      cancelAtPeriodEnd: state.cancelAtPeriodEnd,
      updatedAt: now
    }
    await this.db.subscription.upsert({
      where: { id: state.id },
      create: { id: state.id, userId: user.id, createdAt: now, ...fields },
      update: fields
    })
  }

  /**
   * Closes an account: its subscriptions are cancelled at Stripe first (if that fails, nothing is
   * deleted, so no one keeps paying for an account that's gone), then the account and everything
   * about it is deleted. Stripe keeps its own payment records.
   */
  async closeAccount(user: User): Promise<void> {
    const open = await this.db.subscription.findMany({
      where: { userId: user.id, status: { notIn: ["canceled", "incomplete_expired"] } }
    })
    try {
      for (const subscription of open)
        await this.gateway.cancelSubscription(subscription.id)
    } catch (error) {
      throw new ApiError(
        503,
        "billing_unavailable",
        "The subscription couldn't be cancelled right now. Try again shortly.",
        {},
        error
      )
    }
    await this.db.$transaction([
      this.db.loginCode.deleteMany({ where: { email: user.email } }),
      this.db.user.delete({ where: { id: user.id } })
    ])
  }

  /** A checkout page for the Pro plan. */
  async checkout(
    user: User,
    urls: { successUrl: string; cancelUrl: string }
  ): Promise<string> {
    if (await this.isPro(user.id)) {
      throw new ApiError(409, "already_pro", "This account already has Pro.")
    }
    const customerId = await this.customerOf(user)
    return this.gateway.createCheckout({
      customerId,
      userId: user.id,
      env: this.env,
      ...urls
    })
  }

  /** The page where a subscriber manages or cancels. */
  async portal(user: User, returnUrl: string): Promise<string> {
    if (!user.stripeCustomerId) {
      throw new ApiError(409, "no_subscription", "This account has never subscribed.")
    }
    return this.gateway.createPortal({ customerId: user.stripeCustomerId, returnUrl })
  }

  /** The user's Stripe customer, created once (two checkouts at once still end with one). */
  private async customerOf(user: User): Promise<string> {
    if (user.stripeCustomerId) return user.stripeCustomerId
    const created = await this.gateway.createCustomer({
      email: user.email,
      userId: user.id,
      env: this.env
    })
    await this.db.user.updateMany({
      where: { id: user.id, stripeCustomerId: null },
      data: { stripeCustomerId: created }
    })
    const stored = await this.db.user.findUniqueOrThrow({ where: { id: user.id } })
    return stored.stripeCustomerId!
  }
}
