import Fastify, { type FastifyInstance } from "fastify"
import { authRoutes } from "./auth/routes.ts"
import type { Clock } from "./clock.ts"
import type { Db } from "./db.ts"
import type { Env } from "./env.ts"
import { errorHandler } from "./http/errors.ts"
import { RateLimiter } from "./http/rate-limiter.ts"
import type { Mailer } from "./mail/mailer.ts"

/** What the server runs on; tests pass fakes for what lies outside it. */
export interface Deps {
  env: Env
  db: Db
  clock: Clock
  mailer: Mailer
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

  const limiter = new RateLimiter(deps.clock)
  authRoutes(app, deps, limiter)

  return app
}
