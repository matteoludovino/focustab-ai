import Fastify, { type FastifyInstance } from "fastify"
import type { Clock } from "./clock.ts"
import type { Db } from "./db.ts"
import type { Env } from "./env.ts"
import { errorHandler } from "./http/errors.ts"

/** What the server runs on; tests pass fakes for what lies outside it. */
export interface Deps {
  env: Env
  db: Db
  clock: Clock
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

  return app
}
