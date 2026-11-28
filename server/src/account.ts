import type { Account } from "../../shared/api.ts"
import type { AiUsage } from "./ai/usage.ts"
import type { Subscriptions } from "./billing/subscriptions.ts"
import type { User } from "./generated/prisma/client.ts"

export interface AccountServices {
  subscriptions: Subscriptions
  usage: AiUsage
}

/** The account as the extension shows it. */
export async function accountOf(
  user: User,
  { subscriptions, usage }: AccountServices
): Promise<Account> {
  const [pro, subscription, usedToday] = await Promise.all([
    subscriptions.isPro(user.id),
    subscriptions.current(user.id),
    usage.usedToday(user.id)
  ])
  return {
    email: user.email,
    plan: pro ? "pro" : "free",
    subscription: subscription && {
      status: subscription.status,
      renewsAt: subscription.currentPeriodEnd?.toISOString() ?? null,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd
    },
    ai: { usedToday, dailyLimit: usage.dailyLimit }
  }
}
