import Fastify, { type FastifyInstance } from "fastify"
import type { PageAI } from "./ai/page-ai.ts"
import { aiRoutes } from "./ai/routes.ts"
import { AiUsage } from "./ai/usage.ts"
import { authRoutes } from "./auth/routes.ts"
import type { BillingGateway } from "./billing/gateway.ts"
import { billingRoutes } from "./billing/routes.ts"
import { Subscriptions } from "./billing/subscriptions.ts"
import type { Clock } from "./clock.ts"
import type { Db } from "./db.ts"
import type { Env } from "./env.ts"
import { errorHandler } from "./http/errors.ts"
import { privacyPolicy } from "./legal/privacy.ts"
import { RateLimiter } from "./http/rate-limiter.ts"
import type { Mailer } from "./mail/mailer.ts"

/** What the server runs on; tests pass fakes for what lies outside it. */
export interface Deps {
  env: Env
  db: Db
  clock: Clock
  mailer: Mailer
  billing: BillingGateway
  ai: PageAI
}

export async function buildApp(deps: Deps): Promise<FastifyInstance> {
  const app = Fastify({
    logger: deps.env.LOG_LEVEL === "silent" ? false : { level: deps.env.LOG_LEVEL },
    trustProxy: deps.env.TRUST_PROXY,
    bodyLimit: 512 * 1024
  })
  app.setErrorHandler(errorHandler)

  app.get("/health", async () => {
    await deps.db.$queryRaw`SELECT 1`
    return { ok: true }
  })

  app.get("/privacy", async (_request, reply) =>
    reply.type("text/html").send(privacyPolicy(deps.env.CONTACT_EMAIL))
  )

  const limiter = new RateLimiter(deps.clock)
  const subscriptions = new Subscriptions(
    deps.db,
    deps.clock,
    deps.billing,
    deps.env.PAYMENTS_ENV
  )
  const usage = new AiUsage(deps.db, deps.clock, deps.env.AI_DAILY_LIMIT)
  authRoutes(app, deps, { subscriptions, usage }, limiter)
  billingRoutes(app, deps, subscriptions, limiter)
  aiRoutes(app, deps, subscriptions, usage, limiter)

  return app
}
