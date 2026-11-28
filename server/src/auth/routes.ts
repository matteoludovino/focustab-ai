import type { FastifyInstance } from "fastify"
import { z } from "zod"
import type { Account, SessionCreated } from "../../../shared/api.ts"
import { accountOf, type AccountServices } from "../account.ts"
import type { Deps } from "../app.ts"
import type { RateLimiter } from "../http/rate-limiter.ts"
import { currentUser } from "./current-user.ts"
import { SignIn } from "./sign-in.ts"

const email = z.string().trim().toLowerCase().pipe(z.email().max(254))

export function authRoutes(
  app: FastifyInstance,
  deps: Deps,
  services: AccountServices,
  limiter: RateLimiter
) {
  const signIn = new SignIn(deps.db, deps.clock, deps.mailer, limiter)

  app.post("/api/auth/code", async (request, reply) => {
    const body = z.object({ email }).parse(request.body)
    await signIn.sendCode(body.email, request.ip)
    return reply.status(204).send()
  })

  app.post("/api/auth/session", async (request): Promise<SessionCreated> => {
    const body = z
      .object({
        email,
        code: z
          .string()
          .trim()
          .regex(/^\d{6}$/)
      })
      .parse(request.body)
    const { token, user } = await signIn.verify(body.email, body.code, request.ip)
    return { token, account: await accountOf(user, services) }
  })

  app.delete("/api/auth/session", async (request, reply) => {
    const { sessionId } = await currentUser(deps.db, deps.clock, request)
    await deps.db.session.deleteMany({ where: { id: sessionId } })
    return reply.status(204).send()
  })

  app.delete("/api/account", async (request, reply) => {
    const { user } = await currentUser(deps.db, deps.clock, request)
    await services.subscriptions.closeAccount(user)
    return reply.status(204).send()
  })

  app.get("/api/account", async (request): Promise<Account> => {
    const { user } = await currentUser(deps.db, deps.clock, request)
    return accountOf(user, services)
  })
}
