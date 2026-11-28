import type { Account } from "../../shared/api.ts"
import type { Subscriptions } from "./billing/subscriptions.ts"
import type { User } from "./generated/prisma/client.ts"

/** The account as the extension shows it. */
export async function accountOf(
  user: User,
  subscriptions: Subscriptions
): Promise<Account> {
  const [pro, subscription] = await Promise.all([
    subscriptions.isPro(user.id),
    subscriptions.current(user.id)
  ])
  return {
    email: user.email,
    plan: pro ? "pro" : "free",
    subscription: subscription && {
      status: subscription.status,
      renewsAt: subscription.currentPeriodEnd?.toISOString() ?? null,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd
    }
  }
}
